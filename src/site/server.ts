// Louisiana River Watch website. Bun HTTP server; reads the collector's Postgres (DATABASE_URL), read-only.
// Env: PORT, DATABASE_URL, SITE_URL, INDEXING=on|topics (only after Max approves public indexing; default noindex), INDEXNOW_KEY.
import { sql } from "bun";
import * as db from "./db.ts";
import { page, feedList, filtersForm, notableToggle, pager, triPage, echoPage, nrcPage, recordPath, INDEXING, INDEX_TOPICS, TOPIC_PATHS, indexable, SITE, SOURCE_LABEL } from "./render.ts";
import * as bp from "./bigpicture.ts";
import { dowPage, regionPage, DOW_PATH, REGION_PATH } from "./topics.ts";
import { esc, PARISH_LABEL, parishSlug, slugParish, fmtNum, fmtMoney, fmtDate, softCase, isoDate } from "./format.ts";

const BASE = (Bun.env.SITE_URL || "https://louisianariverwatch.com").replace(/\/$/, "");
let parishCache: { at: number; list: string[]; bodies: { name: string; n: number }[] } | null = null;
async function lookups() {
  if (!parishCache || Date.now() - parishCache.at > 3600_000) parishCache = { at: Date.now(), list: await db.scopeParishes(), bodies: await db.waterbodies() };
  return parishCache;
}

function readFilters(u: URL, parishes: string[]): db.Filters {
  const g = (k: string) => (u.searchParams.get(k) || "").trim();
  const source = ["tri", "echo", "nrc"].includes(g("source")) ? g("source") : undefined;
  const ps = g("parish") ? slugParish(g("parish")) : "";
  const year = /^\d{4}$/.test(g("year")) ? Number(g("year")) : undefined;
  const page = Math.min(10_000, Math.max(1, parseInt(g("page")) || 1));
  return { source, parish: parishes.includes(ps) ? ps : undefined, year, q: g("q").slice(0, 80) || undefined, water: g("water").slice(0, 120) || undefined, notable: g("notable") === "1", page };
}

// x-robots-tag is added per response in fetch() below, from the request path.
const headers = (type = "text/html; charset=utf-8", extra: Record<string, string> = {}) => ({
  "content-type": type, "cache-control": "public, max-age=300", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", ...extra,
});
const html = (s: string, status = 200) => new Response(s, { status, headers: headers() });
const INDEXNOW_KEY = (Bun.env.INDEXNOW_KEY || "").replace(/[^A-Za-z0-9-]/g, "");
const notFound = () => html(page({ title: "Not found", path: "/404", body: `<h1>Record not found</h1><p>This record is not in the database. <a href="/">Back to all records</a>.</p>` }), 404);

async function feedFor(u: URL, basePath = "/records", fixedParish?: string) {
  const { list, bodies } = await lookups();
  const f = readFilters(u, list); if (fixedParish) f.parish = fixedParish;
  const { rows, total } = await db.feed(f);
  return { f, rows, total, form: filtersForm(f, list, bodies, basePath), list };
}

async function route(req: Request): Promise<Response> {
  const u = new URL(req.url); const path = decodeURIComponent(u.pathname);
  const host = (req.headers.get("host") || "").toLowerCase();
  if (host.startsWith("www.") && path !== "/healthz") return Response.redirect(BASE + u.pathname + u.search, 301); // one canonical host
  if (path === "/healthz") { await sql`SELECT 1`; return new Response("ok"); }
  if (INDEXNOW_KEY && path === `/${INDEXNOW_KEY}.txt`) return new Response(INDEXNOW_KEY, { headers: headers("text/plain") });
  if (path === "/robots.txt") {
    const body = INDEXING ? `User-agent: *\nAllow: /\nSitemap: ${BASE}/sitemap.xml\n`
      : INDEX_TOPICS ? `User-agent: *\n${TOPIC_PATHS.map(p => `Allow: ${p}$`).join("\n")}\nAllow: /records/tri/1324222834780\nAllow: /sitemap.xml$\nDisallow: /\nSitemap: ${BASE}/sitemap.xml\n`
      : "User-agent: *\nDisallow: /\n";
    return new Response(body, { headers: headers("text/plain") });
  }
  if (path === "/sitemap.xml" && INDEX_TOPICS && !INDEXING) {
    const [r] = await sql`SELECT doc_ctrl_num, facility_name FROM tri_releases WHERE doc_ctrl_num='1324222834780'`;
    const urls = [...TOPIC_PATHS, ...(r ? [recordPath("tri", r.doc_ctrl_num, [softCase(r.facility_name), "1,4-Dioxane", "2024"])] : [])];
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(x => `<url><loc>${esc(BASE + x)}</loc><lastmod>2026-12-08</lastmod></url>`).join("")}</urlset>`, { headers: headers("application/xml") });
  }
  if (path === DOW_PATH) return html(dowPage(await db.facilityActions("110018861793")));
  if (path === REGION_PATH) { const [rows, years] = await Promise.all([db.dioxaneByFacilityYear(), db.triYears()]); return html(regionPage(rows, years)); }
  if (path === "/sitemap.xml") {
    if (!INDEXING) return new Response("", { status: 404 });
    const ids = await db.sitemapIds();
    const urls = ["/", ...TOPIC_PATHS, "/records", "/facilities", "/parishes", "/about", ...(await db.facilityIdsForSitemap()).map((r: any) => bp.facilityPath(r.trifd, r.n)), ...(await db.scopeParishes()).map(p => `/parishes/${parishSlug(p)}`),
      ...ids.map((r: any) => r.kind === "tri" ? recordPath("tri", r.rid, [softCase(r.s), r.a, r.e]) : r.kind === "echo" ? recordPath("echo", r.rid, [softCase(r.s), r.a, r.e]) : recordPath("nrc", r.rid, [r.a, r.s]))];
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.slice(0, 50000).map(x => `<url><loc>${esc(BASE + x)}</loc></url>`).join("")}</urlset>`, { headers: headers("application/xml") });
  }

  if (path === "/") {
    if (u.search) return Response.redirect(new URL("/records" + u.search, u).toString(), 301); // old feed links
    return html(await bp.home());
  }
  if (path === "/records") {
    const { f, rows, total, form } = await feedFor(u);
    const title = f.parish ? `All records: ${PARISH_LABEL(f.parish)}` : "All records";
    return html(page({ title, path: "/records", description: "Every EPA and National Response Center record on this site for the Louisiana river parishes, newest first, each linked to its source.",
      body: `<h1>All records</h1><p class="lead">Every record on the site, newest first. "Notable" keeps only large reported increases, penalties of $10,000 or more, and spill reports of 100+ gallons reaching water (<a href="/about#notable">rule</a>).</p>${notableToggle(f, "/records")}${form}<section class="panel">${feedList(rows)}${pager(f, total, "/records")}</section>` }));
  }
  if (path === "/facilities") return html(await bp.facilities(u));
  let fm = /^\/facilities\/([0-9A-Z]+)(?:-[a-z0-9-]*)?$/.exec(path);
  if (fm) { const r = await bp.facilityPage(fm[1], path); if (!r) return notFound(); return r.redirect ? Response.redirect(new URL(r.redirect, u).toString(), 301) : html(r.html!); }

  if (path === "/parishes") {
    const list = (await lookups()).list;
    return html(page({ title: "River parishes", path, description: "Records by parish along the lower Mississippi River in Louisiana.",
      body: `<h1>River parishes</h1><p>Records for each parish along the Mississippi River from East Baton Rouge to Plaquemines.</p><div class="grid">${list.map(p => `<a href="/parishes/${parishSlug(p)}">${esc(PARISH_LABEL(p))}</a>`).join("")}</div>` }));
  }
  let m = /^\/parishes\/([a-z-]+)$/.exec(path);
  if (m) {
    const parish = slugParish(m[1]); if (!(await lookups()).list.includes(parish)) return notFound();
    const base = `/parishes/${m[1]}`;
    const [{ f, rows, total, form }, overview] = await Promise.all([feedFor(u, base, parish), bp.parishOverview(parish)]);
    return html(page({ title: `${PARISH_LABEL(parish)}: environmental records`, path: base, description: `Reported toxic releases, spill reports and enforcement actions for ${PARISH_LABEL(parish)}, Louisiana, by year, from EPA and National Response Center records.`,
      body: `<div class="crumb"><a href="/parishes">Parishes</a></div><h1>${esc(PARISH_LABEL(parish))}</h1><p class="lead">Toxic releases, spill reports and enforcement actions recorded for ${esc(PARISH_LABEL(parish))}.</p>${overview}<section class="panel"><div class="kicker">Records</div><h2>Every record for this parish</h2>${notableToggle(f, base)}${form}${feedList(rows)}${pager(f, total, base)}</section>` }));
  }

  m = /^\/records\/(tri|echo|nrc)\/([0-9a-f]+)(?:-[a-z0-9-]*)?$/.exec(path);
  if (m) {
    const [, kind, id] = m;
    const d: any = kind === "tri" ? await db.triRecord(id) : kind === "echo" ? await db.echoRecord(id) : await db.nrcRecord(id);
    if (!d) return notFound();
    const r = d.r;
    const canon = kind === "tri" ? recordPath("tri", id, [softCase(r.facility_name), r.chemical, String(r.year)])
      : kind === "echo" ? recordPath("echo", id, [softCase(r.name), r.action_type, isoDate(r.action_date)])
      : recordPath("nrc", id, [r.incident_type, r.nearest_city, isoDate(r.incident_at)]);
    if (decodeURIComponent(canon) !== path) return Response.redirect(new URL(canon, u).toString(), 301);
    return html(kind === "tri" ? triPage(d, canon) : kind === "echo" ? echoPage(d, canon) : nrcPage(d, canon));
  }

  if (path === "/about") {
    const runs = await db.lastRuns();
    const fresh = runs.map((r: any) => `<li>${esc(r.source.toUpperCase())}: last loaded ${esc(fmtDate(r.finished_at))}</li>`).join("");
    return html(page({ title: "About the data", path, description: "Where River Watch records come from and how they are shown.", body: `<h1>About the data</h1>
<p>${SITE} publishes government records about pollution, permits, enforcement and spills along the Mississippi River in Louisiana, from East Baton Rouge Parish to Plaquemines Parish. The goal is to make these public records easy to find and read. The site reports what the records say and links to each one. It does not add opinion.</p>
<h2>Sources</h2><ul>
<li><strong>EPA Toxics Release Inventory (TRI).</strong> Annual reports that facilities file with EPA on releases of listed chemicals. The figures are estimated and certified by the company, not measured by EPA. Loaded from EPA's TRI Basic Data Files for Louisiana, 2020 onward.</li>
<li><strong>EPA Enforcement and Compliance History Online (ECHO).</strong> Notices and formal enforcement actions by EPA and the Louisiana Department of Environmental Quality, with dates, statutes and penalties. ECHO does not include the documents themselves.</li>
<li><strong>National Response Center (NRC).</strong> Reports of oil and chemical spills and releases, as first phoned or filed in by callers. They are not verified. The caller's free-text description is not shown here because it can include personal information.</li>
</ul>
<h2>How records are shown</h2><ul>
<li>Every figure is shown as the source lists it, with the source named and linked. Legal status uses the record's own words.</li>
<li>Names are shown with capitalization softened for reading; spelling is as the record has it.</li>
<li>Comparisons, such as a facility's reports across years, are computed from the records and shown with the method.</li>
<li>A record appearing here is not a finding by this site.</li>
<li>Corrections are made promptly and noted on the page with the date.</li></ul>
<h2 id="notable">What "notable" means</h2><p>To separate large events from routine paperwork, the site marks a record as notable when it meets one of these rules, computed from the record itself:</p><ul>
<li><strong>TRI:</strong> a facility's reported releases of a chemical rose from the year before by at least 1,000 pounds to water or 10,000 pounds to air, and at least doubled (or there was no release reported the year before).</li>
<li><strong>ECHO:</strong> a formal enforcement action with a listed penalty of $10,000 or more.</li>
<li><strong>NRC:</strong> the caller reported that at least 100 gallons (or 3 barrels, or 1,000 pounds) of material reached water.</li></ul>
<p>"Notable" describes size only. It is not a finding about harm or about anyone's conduct.</p>
<h2>Coverage</h2><p>East Baton Rouge, West Baton Rouge, Iberville, Ascension, St. James, St. John the Baptist, St. Charles, Jefferson, Orleans, St. Bernard and Plaquemines parishes. Records go back about five years and are refreshed daily from the sources.</p>
${fresh ? `<ul>${fresh}</ul>` : ""}` }));
  }
  return notFound();
}

const server = Bun.serve({
  port: Number(Bun.env.PORT) || 3000,
  async fetch(req) {
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    try {
      const res = await route(req);
      const p = decodeURIComponent(new URL(req.url).pathname);
      const ok = res.status === 200 && (indexable(p) || p === "/robots.txt" || p === "/sitemap.xml" || (INDEXNOW_KEY && p === `/${INDEXNOW_KEY}.txt`));
      if (!ok) res.headers.set("x-robots-tag", "noindex, nofollow");
      return res;
    }
    catch (e) { console.error(new Date().toISOString(), req.url, e); return new Response("Something went wrong loading this page.", { status: 500, headers: { "content-type": "text/plain" } }); }
  },
});
console.log(`River Watch site on :${server.port} (indexing ${INDEXING ? "on" : INDEX_TOPICS ? "topic pages only" : "off"})`);
