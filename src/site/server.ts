// Louisiana River Watch website. Bun HTTP server. Pages read a local SQLite data file (db.ts) that the site copies
// from the collector's Postgres (DATABASE_URL) at startup and whenever the collector says it finished (POST /internal/refresh).
// Between copies Postgres is not touched, so it can sleep (Railway Serverless); only the contact form writes to it.
// Env: PORT, DATABASE_URL, SITE_URL, INDEXING=on|topics (only after Max approves public indexing; default noindex), INDEXNOW_KEY,
// REFRESH_TOKEN (shared with the collector), DATA_PATH (where the data file is kept; default /tmp/site-data.sqlite).
import { BASELINE_YEAR, ECHO_YEARS } from "../baseline.ts";
import { existsSync, statSync } from "fs";
import * as db from "./db.ts";
import { buildSnapshot } from "./snapshot.ts";
import { contactBody, handleContact, turnstileOn } from "./contact.ts";
import { page, feedList, filtersForm, notableToggle, pager, triPage, triChemPage, echoPage, nrcPage, recordPath, INDEXING, INDEX_TOPICS, INDEX_RECORDS, TOPIC_PATHS, indexable, robotsFor, SITE, SOURCE_LABEL, CF_BEACON, BEACON } from "./render.ts";
import * as bp from "./bigpicture.ts";
import { dowPage, regionPage, reportsPage, DOW_PATH, REGION_PATH, REPORTS_PATH } from "./topics.ts";
import { chemicalsIndexPage, chemicalPage, chemicalSlugs, chemLinkMap } from "./chemicals.ts";
import { filtersGuidePage, dioxaneFilterPage, FILTERS_PATH, DIOXANE_FILTER_PATH } from "./filters.ts";
import { glossaryBody } from "./explain.ts";
import { nearPage } from "./near.ts";
import { SCOPE_PARISHES, PLACES, IN_LA, COVERED, STATEWIDE, listAnd } from "../scope.ts";
import { esc, PARISH_LABEL, parishSlug, slugParish, fmtNum, fmtMoney, fmtDate, softCase, isoDate, sitePath, facilityChemPath } from "./format.ts";

const BASE = (Bun.env.SITE_URL || "https://louisianariverwatch.com").replace(/\/$/, "");
// ---------- the data file ----------
const DATA_PATH = Bun.env.DATA_PATH || "/tmp/site-data.sqlite";
const REFRESH_TOKEN = Bun.env.REFRESH_TOKEN || "";
const MAX_AGE_MS = 26 * 3600_000; // copy again if the collector's notice never came
const SITEMAP_CHUNK = 25_000; // URLs per record sitemap file (the protocol allows 50,000)
let building: Promise<void> | null = null;
function refresh(reason: string) {
  return building ??= (async () => {
    const t = Date.now();
    try {
      const counts = await buildSnapshot(Bun.env.DATABASE_URL!, DATA_PATH);
      db.open(DATA_PATH); loadedCache = null; parishCache = null;
      console.log(new Date().toISOString(), `data file built (${reason}) in ${Date.now() - t} ms`, JSON.stringify(counts));
    } catch (e) { console.error(new Date().toISOString(), `data file build failed (${reason})`, e); }
    finally { building = null; }
  })();
}
// A data file left from an earlier run (if DATA_PATH is on a volume) is served at once; a stale or missing one is rebuilt.
if (existsSync(DATA_PATH)) { db.open(DATA_PATH); if (Date.now() - statSync(DATA_PATH).mtimeMs > MAX_AGE_MS) refresh("stale at startup"); }
else refresh("startup");
setInterval(() => { const at = db.dataLoadedAt(); const age = existsSync(DATA_PATH) ? Date.now() - statSync(DATA_PATH).mtimeMs : Infinity;
  if (!building && (!at || age > MAX_AGE_MS)) refresh("scheduled check"); }, 3600_000);

let loadedCache: { at: number; v: Record<string, Date> } | null = null;
async function loaded() { // last successful collector load per source, for "last loaded on this site"
  if (!loadedCache || Date.now() - loadedCache.at > 600_000) loadedCache = { at: Date.now(), v: Object.fromEntries((await db.lastRuns()).map((r: any) => [r.source, r.finished_at])) };
  return loadedCache.v;
}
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

// Link-preview fetchers (they build share cards, not search results) may read every page and the preview image.
const PREVIEW_BOTS = "User-agent: facebookexternalhit\nUser-agent: Facebot\nUser-agent: Twitterbot\nUser-agent: LinkedInBot\nAllow: /\n\n";
// x-robots-tag is added per response in fetch() below, from the request path.
const headers = (type = "text/html; charset=utf-8", extra: Record<string, string> = {}) => ({
  "content-type": type, "cache-control": "public, max-age=300", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", ...extra,
});
const FONTS = new Set(["et-book-roman-line-figures.woff", "et-book-display-italic-old-style-figures.woff", "et-book-bold-line-figures.woff"]);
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
  if (path === "/healthz") return db.isOpen() ? new Response("ok") : new Response("loading data", { status: 503 });
  if (INDEXNOW_KEY && path === `/${INDEXNOW_KEY}.txt`) return new Response(INDEXNOW_KEY, { headers: headers("text/plain") });
  // ET Book (MIT licence, public/fonts/LICENSE-et-book.txt), served from the site itself: no outside font service.
  const font = /^\/fonts\/(et-book-[a-z-]+\.woff)$/.exec(path);
  if (font && FONTS.has(font[1])) return new Response(Bun.file(new URL(`../../public/fonts/${font[1]}`, import.meta.url)), { headers: headers("font/woff", { "cache-control": "public, max-age=31536000, immutable" }) });
  if (path === "/og-home.png") return new Response(Bun.file(new URL("../../public/og-home.png", import.meta.url)), { headers: headers("image/png", { "cache-control": "public, max-age=86400" }) });
  if (path === "/robots.txt") {
    const body = INDEXING ? `User-agent: *\nAllow: /\nSitemap: ${BASE}/sitemap.xml\n`
      : INDEX_TOPICS ? `User-agent: *\n${TOPIC_PATHS.map(p => `Allow: ${p}$`).join("\n")}\nAllow: /records/tri/1324222834780\nAllow: /sitemap.xml$\nDisallow: /\nSitemap: ${BASE}/sitemap.xml\n`
      : "User-agent: *\nDisallow: /\n";
    return new Response(PREVIEW_BOTS + body, { headers: headers("text/plain") });
  }
  if (path === "/sitemap.xml" && INDEX_TOPICS && !INDEXING) {
    const r = (await db.triRecord("1324222834780"))?.r;
    const urls = [...TOPIC_PATHS, ...(r ? [recordPath("tri", r.doc_ctrl_num, [softCase(r.facility_name), "1,4-Dioxane", "2024"])] : [])];
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(x => `<url><loc>${esc(BASE + x)}</loc><lastmod>2026-12-08</lastmod></url>`).join("")}</urlset>`, { headers: headers("application/xml") });
  }
  if (path === DOW_PATH) return html(dowPage(await db.facilityActions("110018861793"), await db.triRecord("1324222834780")));
  if (path === REPORTS_PATH) return html(reportsPage());
  if (path === REGION_PATH) { const [rows, years] = await Promise.all([db.dioxaneByFacilityYear(), db.triYears()]); return html(regionPage(rows, years)); }
  // Sitemaps: /sitemap.xml is an index of smaller files (a single sitemap may hold at most 50,000 URLs, and the
  // statewide site has more). /sitemap-pages.xml holds hub pages (home, topics, facilities, parishes, chemicals);
  // /sitemap-<tri|echo|nrc>-<n>.xml hold record pages, SITEMAP_CHUNK per file.
  if (path === "/sitemap.xml" || /^\/sitemap-(pages|tri|echo|nrc)(-\d+)?\.xml$/.test(path)) {
    if (!INDEXING) return new Response("", { status: 404 });
    const xml = (body: string) => new Response(`<?xml version="1.0" encoding="UTF-8"?>${body}`, { headers: headers("application/xml") });
    const urlset = (urls: string[]) => xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(x => `<url><loc>${esc(BASE + x)}</loc></url>`).join("")}</urlset>`);
    const ids = await db.sitemapIds();
    const kinds = INDEX_RECORDS ? ["tri", "echo", "nrc"] as const : [] as const; // record pages are noindex unless INDEX_RECORDS=on
    const triChems = await db.triChemsForSitemap();
    const byKind = (k: string): any[] => k === "tri" ? triChems : ids.filter((r: any) => r.kind === k);
    if (path === "/sitemap.xml") {
      const files = ["/sitemap-pages.xml", ...kinds.flatMap(k => Array.from({ length: Math.ceil(byKind(k).length / SITEMAP_CHUNK) }, (_, i) => `/sitemap-${k}-${i + 1}.xml`))];
      return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${files.map(f => `<sitemap><loc>${esc(BASE + f)}</loc></sitemap>`).join("")}</sitemapindex>`);
    }
    if (path === "/sitemap-pages.xml") return urlset(["/", ...TOPIC_PATHS, REPORTS_PATH, "/records", "/numbers", "/facilities", "/parishes", "/chemicals", FILTERS_PATH, DIOXANE_FILTER_PATH, "/glossary", "/near", "/about", "/contact", ...(await chemicalSlugs()), ...(await db.facilityIdsForSitemap()).map((r: any) => bp.facilityPath(r.trifd, r.n)), ...(await db.scopeParishes()).map(p => `/parishes/${parishSlug(p)}`), ...(await db.siteIdsForSitemap()).map((r: any) => sitePath(r.registry_id, r.name))]);
    const [, k, n] = path.match(/^\/sitemap-(tri|echo|nrc)-(\d+)\.xml$/) || [];
    const chunk = k && INDEX_RECORDS ? byKind(k).slice((+n - 1) * SITEMAP_CHUNK, +n * SITEMAP_CHUNK) : [];
    if (!chunk.length) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
    return urlset(chunk.map((r: any) => k === "tri" ? facilityChemPath(r.trifd, r.n, r.chemical) : r.kind === "nrc" ? recordPath("nrc", r.rid, [r.a, r.s, r.e]) : recordPath(r.kind, r.rid, [softCase(r.s), r.a, r.e])));
  }


  if (path === "/") {
    // Old feed links used filter params on "/": send those to /records. Anything else (fbclid, utm_*, etc. added by
    // Facebook, Reddit and other sharers) is ignored so a shared home page link lands on the home page.
    const FEED_PARAMS = ["source", "parish", "year", "q", "water", "notable", "page"];
    if (FEED_PARAMS.some(k => u.searchParams.has(k))) return Response.redirect(BASE + "/records" + u.search, 301); // absolute https URL, one hop
    return html(await bp.home());
  }
  if (path === "/records") {
    const { f, rows, total, form } = await feedFor(u);
    const title = f.parish ? `All records: ${PARISH_LABEL(f.parish)}` : "All records";
    return html(page({ title, path: "/records", description: `Every EPA and National Response Center record on this site for ${COVERED}, newest first, each linked to its source.`,
      body: `<h1>All records</h1><p class="lead">Every record on the site, newest first. "Above size thresholds" keeps only reported TRI increases of 1,000+ lb to water or 10,000+ lb to air, listed penalties of $10,000 or more, and NRC reports where the caller said 100+ gallons reached water (<a href="/about#size">how this works</a>). Size is not a measure of harm or of anyone's conduct.</p>${notableToggle(f, "/records")}${form}<section class="panel">${feedList(rows)}${pager(f, total, "/records")}</section>` }));
  }
  if (path === "/numbers") return html(await bp.numbersPage());
  if (path === "/facilities") return html(await bp.facilities(u));
  if (path === "/chemicals") return html(await chemicalsIndexPage());
  if (path === FILTERS_PATH) return html(filtersGuidePage(await chemLinkMap()));
  if (path === DIOXANE_FILTER_PATH) return html(dioxaneFilterPage(DOW_PATH, REGION_PATH));
  if (path === "/near") return html(await nearPage(u));
  const cm = /^\/chemicals\/([a-z0-9-]+)$/.exec(path);
  if (cm) { const h = await chemicalPage(cm[1]); return h ? html(h) : notFound(); }
  if (path === "/glossary") return html(page({ title: "Glossary: terms in TRI, ECHO and NRC records", path, body: glossaryBody(), description: "Plain-language definitions of the terms used in EPA Toxics Release Inventory, EPA ECHO enforcement and National Response Center records, with agency sources." }));
  const fc = /^\/facilities\/([0-9A-Z]+)(?:-[a-z0-9-]*)?\/([a-z0-9-]+)$/.exec(path);
  if (fc) {
    const d: any = await db.triChem(fc[1], fc[2]); if (!d) return notFound();
    const canon = facilityChemPath(fc[1], d.facName, d.chem);
    if (canon !== path) return Response.redirect(BASE + canon, 301);
    d.loaded = await loaded(); return html(triChemPage(d, canon));
  }
  const sm = /^\/sites\/([0-9A-Za-z]+)(?:-[a-z0-9-]*)?$/.exec(path);
  if (sm) { const r = await bp.sitePage(sm[1], path, await loaded()); if (!r) return notFound(); return r.redirect ? Response.redirect(BASE + r.redirect, 301) : html(r.html!); }
  let fm = /^\/facilities\/([0-9A-Z]+)(?:-[a-z0-9-]*)?$/.exec(path);
  if (fm) { const r = await bp.facilityPage(fm[1], path, await loaded()); if (!r) return notFound(); return r.redirect ? Response.redirect(BASE + r.redirect, 301) : html(r.html!); }

  if (path === "/parishes") {
    const list = (await lookups()).list;
    return html(page({ title: "Louisiana parishes: chemical plants and pollution records", shortTitle: "Parishes: chemical plants and pollution records", fullTitle: true, path,
      description: `Chemical plants, reported chemical releases, incident reports and enforcement listings for each of ${COVERED}, from government records.`,
      body: `<h1>Parishes: chemical plants and pollution records</h1><p>Pick a parish to see the plants there that file chemical release reports with EPA, what they reported, calls to the National Response Center and enforcement listings. This site covers ${list.length} Louisiana parishes so far.</p><div class="grid">${list.map(p => `<a href="/parishes/${parishSlug(p)}">${esc(PARISH_LABEL(p))}</a>`).join("")}</div>` }));
  }
  let m = /^\/parishes\/([a-z-]+)$/.exec(path);
  if (m) {
    const parish = slugParish(m[1]); if (!(await lookups()).list.includes(parish)) return notFound();
    const base = `/parishes/${m[1]}`;
    const [{ f, rows, total, form }, pp] = await Promise.all([feedFor(u, base, parish), bp.parishPage(parish)]);
    return html(page({ title: pp.title, shortTitle: pp.short, fullTitle: true, path: base, description: pp.desc, jsonld: pp.jsonld,
      body: `<div class="crumb"><a href="/parishes">Parishes</a> › ${esc(PARISH_LABEL(parish))}</div><h1>${pp.h1}</h1>${pp.lead}${pp.overview}<section class="panel"><h2>Every record for this parish</h2><p class="sub">Newest first. Search or filter, and open any record for a plain summary and a link to the source.</p>${notableToggle(f, base)}${form}${feedList(rows)}${pager(f, total, base)}</section>` }));
  }

  m = /^\/records\/(tri|echo|nrc)\/([0-9a-f]+)(?:-[a-z0-9-]*)?$/.exec(path);
  if (m) {
    const [, kind, id] = m;
    if (kind === "tri") { const to = recordPath("tri", id, []); return to.startsWith("/facilities/") ? Response.redirect(BASE + to, 301) : notFound(); } // one page per facility and chemical now
    const d: any = kind === "tri" ? await db.triRecord(id) : kind === "echo" ? await db.echoRecord(id) : await db.nrcRecord(id);
    if (!d) return notFound();
    d.loaded = await loaded();
    const r = d.r;
    const canon = kind === "tri" ? recordPath("tri", id, [softCase(r.facility_name), r.chemical, String(r.year)])
      : kind === "echo" ? recordPath("echo", id, [softCase(r.name), r.action_type, isoDate(r.action_date)])
      : recordPath("nrc", id, [r.incident_type, r.nearest_city, isoDate(r.incident_at)]);
    if (decodeURIComponent(canon) !== path) return Response.redirect(BASE + canon, 301); // BASE, not the request URL: behind the proxy the request is plain http
    return html(kind === "tri" ? triPage(d, canon) : kind === "echo" ? echoPage(d, canon) : nrcPage(d, canon));
  }

  if (path === "/contact") return html(page({ title: "Contact and corrections", path, description: "Report an error or ask about the data on Louisiana River Watch.", body: contactBody("form", "", ((pg) => pg.startsWith("/") && !pg.startsWith("//") ? { page_url: BASE + pg.slice(0, 300) } : {})(u.searchParams.get("page") || "")) }));
  if (path === "/about") {
    const runs = await db.lastRuns();
    const fresh = runs.filter((r: any) => ["tri", "echo", "nrc"].includes(r.source)).map((r: any) => `<li>${esc(SOURCE_LABEL[r.source])}: last successful load ${esc(fmtDate(r.finished_at))}</li>`).join("");
    return html(page({ title: "About the data", path, description: "Where Louisiana River Watch records come from, how to interpret them, and the corrections policy.", body: `<h1>About the data</h1>
<p>${SITE} publishes public government records about reported chemical releases, incident reports and enforcement ${esc(IN_LA)}. The goal is to make these public records easy to find and read. The site reports what the records say and links to each one. It does not add opinion.</p>
<p>Louisiana River Watch organizes and presents information from publicly available government databases. The underlying records are created and maintained by the relevant government agencies and, in some programs, are submitted by regulated facilities or members of the public. Louisiana River Watch is an independent, privately operated resource and is not affiliated with or endorsed by the U.S. Environmental Protection Agency, the U.S. Coast Guard, the Louisiana Department of Environmental Quality, or any other government agency.</p>
<h2 id="interpret">How to interpret this information</h2>
<p>Louisiana River Watch republishes, organizes, and summarizes information from public government sources. The information should be read in the context of the source program's definitions, reporting requirements, limitations, and update schedule.</p>
<p><strong>A record appearing on this site does not, by itself, establish that a facility violated a law, caused environmental harm, created an exposure, or caused an adverse health effect.</strong></p>
<p>Some information is reported by facilities or members of the public rather than independently measured or verified by a government agency. We identify the source and reporting status of information where available. Readers should consult the original record and the responsible agency for authoritative details and updates.</p>
<h2>Sources</h2><ul>
<li><strong>EPA Toxics Release Inventory (TRI).</strong> Facilities subject to TRI reporting requirements submit annual reports on releases of listed chemicals; EPA compiles and publishes them. Depending on the field, the figures may be based on monitoring data, calculations or estimates; they are certified by the facility and are not measurements taken by EPA. TRI covers specified chemicals and sectors, not every release. Quantities are shown in the unit reported (most are pounds; dioxin and dioxin-like compounds are reported in grams). Loaded from <a href="https://www.epa.gov/toxics-release-inventory-tri-program/tri-basic-data-files-calendar-years-1987-present" rel="nofollow">EPA's TRI Basic Data Files</a> for Louisiana, ${BASELINE_YEAR} onward. See <a href="https://www.epa.gov/toxics-release-inventory-tri-program/what-toxics-release-inventory" rel="nofollow">What is the Toxics Release Inventory?</a></li>
<li><strong>EPA Enforcement and Compliance History Online (ECHO).</strong> Notices and formal enforcement actions by EPA and the Louisiana Department of Environmental Quality, with dates, statutes and penalties as ECHO lists them. ECHO does not include the documents themselves. ECHO integrates compliance and enforcement information from multiple EPA and state systems, and the underlying data can have limitations, gaps and different statuses (<a href="https://echo.epa.gov/resources/echo-data/about-the-data" rel="nofollow">ECHO: About the data</a>). A listing records an agency enforcement step; it is not by itself a finding that a law was violated. The ECHO data loaded here does not include case status, and ECHO does not represent a facility's entire compliance history.</li>
<li><strong>National Response Center (NRC).</strong> The NRC is operated by the U.S. Coast Guard. It receives initial reports of oil and chemical incidents and forwards them to the appropriate authorities. Its published spreadsheets contain initial information that has not necessarily been validated or investigated, and some reports describe incidents with no release. Louisiana River Watch does not independently verify them. The caller's free-text description is not shown here because it can include personal information.</li>
</ul>
<h2>How records are shown</h2><ul>
<li>Every figure is shown as the source lists it, with the source named and linked. Legal status uses the record's own words.</li>
<li>Names are shown with capitalization softened for reading; spelling is as the record has it.</li>
<li>Comparisons, such as a facility's reports across years, are computed from the records and shown with the method.</li>
<li>A record appearing here is not a finding by this site.</li>
<li>This site does not rank facilities by overall environmental performance or public-health risk. Reported quantities alone do not establish relative toxicity, exposure, environmental impact, regulatory compliance, or health outcomes.</li></ul>
<h2>Enforcement terms</h2><p>Enforcement and compliance records can describe different stages and types of agency activity, including inspections, alleged violations, notices, complaints, proposed orders, final orders, settlements, and penalties. These categories are not interchangeable. The status shown here reflects the source record available to Louisiana River Watch and should not be read as a final legal determination unless the underlying record establishes one. A $0 penalty listing is shown as "none listed", not as a fine.</p>
<h2 id="corrections">Corrections and data updates</h2>
<p>Louisiana River Watch aims to present public records accurately and in context. Government databases may be updated, corrected, or supplemented after information first appears. We may also identify errors in our own data processing, facility matching, calculations, or summaries.</p>
<p>To report a possible error, <a href="/contact">contact us</a> with the page URL, the relevant record or data field, and (if available) a link to the original agency source. We review specific, verifiable claims and make corrections when warranted. Material corrections may be noted on the affected page with the date and a brief description of the change.</p>
<h2 id="size">Size thresholds</h2><span id="notable"></span><p>To separate large amounts from routine paperwork, the "Above size thresholds" view keeps records that meet one of these rules, computed from the record itself:</p><ul>
<li><strong>TRI:</strong> a facility's reported releases of a chemical rose from the year before by at least 1,000 pounds to water or 10,000 pounds to air, and at least doubled (or there was no release reported the year before).</li>
<li><strong>ECHO:</strong> a formal enforcement action with a listed penalty of $10,000 or more.</li>
<li><strong>NRC:</strong> the caller reported that at least 100 gallons (or 3 barrels, or 1,000 pounds) of material reached water.</li></ul>
<p>These thresholds describe reported size only. They are not a finding about harm, risk, compliance or anyone's conduct.</p>
<h2>Coverage</h2><p>${STATEWIDE ? "All 64 Louisiana parishes." : `${SCOPE_PARISHES.length} Louisiana parishes: ${esc(listAnd([...SCOPE_PARISHES].sort().map(p => PARISH_LABEL(p).replace(" Parish", ""))))}. Parishes not listed are not covered yet; they are shaded on the maps.`}</p><p>Records go back to ${BASELINE_YEAR} (TRI, NRC, inspections, water-permit reports and LDEQ document listings). EPA ECHO enforcement listings cover about the last ${ECHO_YEARS} years, the period ECHO's facility reports include. The site tries to refresh them daily from the sources; the dates below are the last successful load of each source, and data may be older than that date if a source has not updated.</p>
${fresh ? `<ul>${fresh}</ul>` : ""}
<h2 id="disclaimer">Accuracy and limits</h2><ul>
<li>Information on this site is taken from public government sources and provided as is, without warranty. It may contain errors from the source or from processing here, and sources revise their data. Check the linked source record before relying on any figure.</li>
<li>TRI figures are submitted by the facilities and compiled by EPA. Changes between years can reflect changes in production, estimation method or reporting, not only in releases.</li>
<li>NRC entries are initial reports, not independently verified.</li>
<li>ECHO listings are agency actions as recorded in ECHO, not court findings.</li>
<li>Appearing on this site, in a list or above a size threshold does not mean that any company or person did anything wrong or caused harm.</li>
<li>Nothing on this site is legal, medical or health advice.</li></ul>
<h2 id="privacy">Privacy</h2><ul>
${CF_BEACON ? `<li>This site uses no advertising and sets no cookies of its own. To count visits, it uses Cloudflare Web Analytics, which does not use cookies, does not track you across sites, and reports only aggregate figures such as page views, referring sites and country. It is not used to identify individual visitors. See <a href="https://www.cloudflare.com/web-analytics/">Cloudflare Web Analytics</a>.</li>` : `<li>This site uses no advertising and no analytics trackers, and sets no cookies of its own.</li>`}
<li>If you use the <a href="/contact">contact form</a> or email us, we keep what you send, plus the connection address and browser type for spam control, only to review and answer your message. It is not published or sold. It passes through the service providers that run this site (web hosting, email delivery and the domain's network service) only so the message can reach us.</li>
${turnstileOn() ? `<li>To block automated spam, the contact page (and only that page) loads Cloudflare Turnstile, a check that runs in your browser. Cloudflare processes signals such as your connection address and browser type to tell people from bots, and states that it uses them only to detect bots, not to identify, profile or target anyone. See Cloudflare's <a href="https://www.cloudflare.com/turnstile-privacy-policy/">Turnstile Privacy Addendum</a>.</li>
` : ""}<li>To ask that we delete a message you sent, use the <a href="/contact">contact form</a> or email <a href="mailto:contact@louisianariverwatch.com">contact@louisianariverwatch.com</a>.</li>
<li>The <a href="/near">Near a ZIP code</a> page uses the ZIP code you enter only to compute distances, with a table of ZIP code locations kept on this site. The site does not store it or send it to any outside service; like any page address, it can appear in the hosting provider's standard server logs.</li>
<li>The hosting provider keeps standard server logs.</li>
<li>This site is not directed to children under 13.</li></ul>
<h2 id="independence">Independence</h2><p>Louisiana River Watch is an independent informational project. It is not a government agency and is not affiliated with, sponsored by, or endorsed by the U.S. EPA, U.S. Coast Guard, Louisiana Department of Environmental Quality, or any other government entity. Agency names are used only to identify sources.</p>` }));
  }
  return notFound();
}

// Owner IPs (e.g. Max's home connection) get pages without the analytics beacon. ANALYTICS_EXCLUDE_IPS is a
// comma-separated list; an entry ending in "." or ":" is a prefix (e.g. an IPv6 /64 like "2600:1700:aaaa:bbbb:").
const EXCLUDE_IPS = (Bun.env.ANALYTICS_EXCLUDE_IPS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const excludedIp = (req: Request) => {
  const ip = (req.headers.get("cf-connecting-ip") || "").trim().toLowerCase();
  return !!ip && EXCLUDE_IPS.some((e) => /[.:]$/.test(e) ? ip.startsWith(e) : ip === e);
};
async function dropBeacon(res: Response) {
  if (!BEACON || !(res.headers.get("content-type") || "").startsWith("text/html")) return res;
  const h = new Headers(res.headers); h.set("cache-control", "private, no-store");
  return new Response((await res.text()).replace(BEACON, ""), { status: res.status, headers: h });
}

const server = Bun.serve({
  port: Number(Bun.env.PORT) || 3000,
  hostname: Bun.env.HOST || "::", // IPv6 and IPv4, so the collector can reach /internal/refresh over Railway's private network
  async fetch(req) {
    const pth = new URL(req.url).pathname;
    if (req.method === "POST" && pth === "/contact") {
      try { const r = await handleContact(req);
        return new Response(page({ title: "Contact and corrections", path: "/contact", description: "Report an error on Louisiana River Watch.", body: contactBody(r.state, r.msg, r.prefill) }), { status: r.state === "sent" ? 200 : 400, headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex, nofollow" } }); }
      catch (e) { console.error(new Date().toISOString(), "contact", e); return new Response("Your message could not be saved. Please try again later.", { status: 500, headers: { "content-type": "text/plain" } }); }
    }
    if (req.method === "POST" && pth === "/internal/refresh") { // the collector's "new data" notice, over Railway's private network
      if (!REFRESH_TOKEN || req.headers.get("authorization") !== `Bearer ${REFRESH_TOKEN}`) return new Response("Not found", { status: 404 });
      refresh("collector finished"); return new Response("refreshing", { status: 202 });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    if (!db.isOpen() && pth !== "/healthz") return new Response("The site is loading its data. Please try again in a minute.", { status: 503, headers: { "content-type": "text/plain", "retry-after": "60" } });
    try {
      const res = await route(req);
      const p = decodeURIComponent(new URL(req.url).pathname);
      const ok = res.status === 200 && (indexable(p) || p === "/robots.txt" || /^\/sitemap(-[a-z]+(-\d+)?)?\.xml$/.test(p) || (INDEXNOW_KEY && p === `/${INDEXNOW_KEY}.txt`));
      if (!ok) res.headers.set("x-robots-tag", res.status === 200 && robotsFor(p) === "noindex,follow" ? "noindex, follow" : "noindex, nofollow");
      return EXCLUDE_IPS.length && excludedIp(req) ? await dropBeacon(res) : res;
    }
    catch (e) { console.error(new Date().toISOString(), req.url, e); return new Response("Something went wrong loading this page.", { status: 500, headers: { "content-type": "text/plain" } }); }
  },
});
console.log(`River Watch site on :${server.port} (indexing ${INDEXING ? "on" : INDEX_TOPICS ? "topic pages only" : "off"})`);
