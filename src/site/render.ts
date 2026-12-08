// HTML for the River Watch site. Every sentence on a record page is built from the record's own fields,
// attributed to its source. No adjectives of judgment, no characterizing intent (see project editorial standards).
import { esc, softCase, PARISH_LABEL, parishSlug, slugify, fmtDate, isoDate, fmtNum, fmtMoney, unitWord, statuteName } from "./format.ts";
import type { FeedRow, Filters } from "./db.ts";
import { CHART_CSS, CHART_JS } from "./charts.ts";
import { PAGE_SIZE } from "./db.ts";

export const SITE = "Louisiana River Watch";
const BASE = (Bun.env.SITE_URL || "https://louisianariverwatch.com").replace(/\/$/, "");
// INDEXING=on: whole site indexable. INDEXING=topics: only the topic pages (TOPIC_PATHS) and the record pages they feature.
// Anything else (default): noindex everywhere. Turn on only with Max's approval.
export const INDEXING = Bun.env.INDEXING === "on";
const GSV = Bun.env.GOOGLE_SITE_VERIFICATION || ""; // Search Console HTML-tag verification token
export const INDEX_TOPICS = INDEXING || Bun.env.INDEXING === "topics";
export const TOPIC_PATHS = ["/dow-hahnville-1-4-dioxane", "/1-4-dioxane-louisiana-river-parishes"];
export const TOPIC_RECORD_PREFIXES = ["/records/tri/1324222834780"]; // Union Carbide St. Charles, 1,4-dioxane, TRI 2024
export const indexable = (path: string) => INDEXING || (INDEX_TOPICS && (TOPIC_PATHS.includes(path) || TOPIC_RECORD_PREFIXES.some(x => path.startsWith(x))));

export const SOURCE_LABEL: Record<string, string> = { tri: "EPA TRI", echo: "EPA ECHO", nrc: "NRC" };
const RECORD_TYPE: Record<string, string> = {
  tri: "Annual release report (company-reported)",
  echo: "Enforcement record",
  nrc: "Spill/release report (initial caller report, unverified)",
};

// ---------- URLs and headlines ----------
export function recordPath(kind: string, rid: string, parts: (string | null | undefined)[]) {
  const s = slugify(parts.filter(Boolean).join(" "));
  return `/records/${kind}/${encodeURIComponent(rid)}${s ? "-" + s : ""}`;
}
export function feedPath(r: FeedRow) {
  if (r.kind === "tri") return recordPath("tri", r.rid, [softCase(r.subject), r.a, r.e]);
  if (r.kind === "echo") return recordPath("echo", r.rid, [softCase(r.subject), r.a, isoDate(r.d)]);
  return recordPath("nrc", r.rid, [r.a, r.subject, isoDate(r.d)]);
}
const echoKindWord = (k: string | null) => (k === "formal" ? "formal enforcement action" : "notice");

export function headline(r: FeedRow): string {
  if (r.kind === "tri") {
    const n = r.b === null ? null : Number(r.b);
    return n === null
      ? `${softCase(r.subject)} filed a ${r.e} TRI report for ${r.a}`
      : `${softCase(r.subject)} reported ${fmtNum(n)} ${unitWord(r.c, n)} of ${r.a} released on site in ${r.e}`;
  }
  if (r.kind === "echo") return `ECHO lists ${r.a ? softCase(r.a) : "an " + echoKindWord(r.c)}${r.b ? ` (${r.b})` : ""} for ${softCase(r.subject)}, ${fmtDate(r.d)}`;
  const mat = r.b ? softCase(r.b.split("; ")[0]) + (r.b.includes("; ") ? " and other materials" : "") : null;
  const near = softCase(r.subject) || PARISH_LABEL(r.parish);
  if (mat) return `Report to the NRC involving ${mat} near ${near}, ${fmtDate(r.d)}`;
  const t = (r.a || "").toLowerCase();
  return `Report to the NRC of ${t ? (/^[aeiou]/.test(t) ? "an " : "a ") + t + " incident" : "an incident"} near ${near}, ${fmtDate(r.d)}`;
}

// ---------- layout ----------
const CSS = `
:root{--ink:#1d2327;--muted:#5b6670;--line:#d9dee2;--bg:#fff;--soft:#f4f6f7;--link:#0b5394;--tri:#335c81;--echo:#6b4e16;--nrc:#2f6b4f}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--bg)}
a{color:var(--link)}header.top{border-bottom:1px solid var(--line);background:var(--soft)}
.wrap{max-width:980px;margin:0 auto;padding:0 18px}header.top .wrap{display:flex;gap:18px;align-items:baseline;flex-wrap:wrap;padding-top:12px;padding-bottom:12px}
.brand{font-weight:700;font-size:1.15rem;color:var(--ink);text-decoration:none}nav a{margin-right:14px;font-size:.95rem}
.tag{color:var(--muted);font-size:.9rem}main{padding:22px 0 40px}h1{font-size:1.55rem;line-height:1.3;margin:.2em 0 .5em}h2{font-size:1.15rem;margin:1.8em 0 .5em}
.badges{display:flex;gap:6px;flex-wrap:wrap;margin:.2em 0}.badge{font-size:.78rem;padding:1px 8px;border-radius:10px;border:1px solid var(--line);background:var(--soft);color:var(--muted);white-space:nowrap}
.badge.tri{color:#fff;background:var(--tri);border-color:var(--tri)}.badge.echo{color:#fff;background:var(--echo);border-color:var(--echo)}.badge.nrc{color:#fff;background:var(--nrc);border-color:var(--nrc)}
form.filters{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;padding:12px;background:var(--soft);border:1px solid var(--line);border-radius:6px}
form.filters label{display:flex;flex-direction:column;font-size:.8rem;color:var(--muted)}form.filters select,form.filters input{font:inherit;padding:5px 6px;border:1px solid #b8c0c6;border-radius:4px;min-width:130px;background:#fff}
form.filters button{font:inherit;padding:6px 14px;border:0;border-radius:4px;background:var(--link);color:#fff;cursor:pointer}
ul.feed{list-style:none;padding:0;margin:14px 0}ul.feed li{padding:11px 0;border-bottom:1px solid var(--line)}ul.feed .meta{font-size:.85rem;color:var(--muted)}
ul.feed a.h{font-weight:600;text-decoration:none}ul.feed a.h:hover{text-decoration:underline}
.count{color:var(--muted);font-size:.9rem;margin-top:12px}.pager{display:flex;gap:14px;margin-top:16px}
dl.facts{display:grid;grid-template-columns:max-content 1fr;gap:6px 18px;margin:0}dl.facts dt{color:var(--muted)}dl.facts dd{margin:0}
table{border-collapse:collapse;width:100%;font-size:.92rem;margin:.4em 0}th,td{text-align:left;padding:5px 8px;border-bottom:1px solid var(--line)}th{color:var(--muted);font-weight:600}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.note{font-size:.9rem;color:var(--muted)}.box{border-left:3px solid var(--line);padding:2px 0 2px 12px;margin:10px 0}
.summary{font-size:1.05rem}footer{border-top:1px solid var(--line);color:var(--muted);font-size:.85rem;padding:18px 0 30px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}.grid a{display:block;padding:10px 12px;border:1px solid var(--line);border-radius:6px;text-decoration:none}
.lead{font-size:1.15rem;color:#33404a;max-width:720px}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin:18px 0}
.tile{border:1px solid var(--line);border-radius:8px;padding:14px 16px;text-decoration:none;color:var(--ink);display:block}.tile:hover{border-color:#9fb3c8}
.tile .lbl{font-size:.9rem;color:var(--muted)}.tile .big{font-size:2rem;font-weight:650;line-height:1.2;margin:4px 0}.tile .sub{font-size:.85rem;color:var(--muted)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:14px}.card{border:1px solid var(--line);border-radius:8px;padding:14px 16px}
.card h3{font-size:1rem;margin:0 0 2px}.card .who{font-size:.9rem;color:var(--muted);margin-bottom:6px}.card .big{font-size:1.5rem;font-weight:650}
.section{margin-top:34px}.more{font-weight:600}.rank td{vertical-align:middle}.toggle{display:inline-flex;gap:6px;margin:8px 0}.toggle a{padding:4px 12px;border:1px solid var(--line);border-radius:16px;text-decoration:none;font-size:.9rem}.toggle a.on{background:var(--link);color:#fff;border-color:var(--link)}
@media (max-width:600px){dl.facts{grid-template-columns:1fr}dl.facts dt{margin-top:6px}}
`;

export function page(o: { title: string; description?: string; path: string; body: string; jsonld?: object | object[]; fullTitle?: boolean }) {
  const robots = indexable(o.path) ? "index,follow,max-snippet:-1" : "noindex,nofollow";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(o.title)}${o.path === "/" || o.fullTitle ? "" : " | " + SITE}</title>
<meta name="robots" content="${robots}">${o.description ? `<meta name="description" content="${esc(o.description)}">` : ""}
<link rel="canonical" href="${esc(BASE + o.path)}">${GSV ? `<meta name="google-site-verification" content="${esc(GSV)}">` : ""}
<meta property="og:title" content="${esc(o.title)}"><meta property="og:site_name" content="${SITE}">${o.description ? `<meta property="og:description" content="${esc(o.description)}">` : ""}
${(Array.isArray(o.jsonld) ? o.jsonld : o.jsonld ? [o.jsonld] : []).map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("")}
<style>${CSS}${CHART_CSS}nav a{white-space:nowrap}</style></head><body>
<header class="top"><div class="wrap"><a class="brand" href="/">${SITE}</a>
<nav><a href="/">Big picture</a><a href="/dow-hahnville-1-4-dioxane">Dow 1,4-dioxane</a><a href="/facilities">Companies</a><a href="/parishes">Parishes</a><a href="/records">All records</a><a href="/about">About</a></nav></div></header>
<main><div class="wrap">${o.body}</div></main>
<footer><div class="wrap">Every record on this site comes from a government database and links to it. Figures are shown as the source lists them.
TRI figures are reported by the companies. NRC reports are initial caller reports and are not verified. <a href="/about">How this site works</a>.</div></footer>${CHART_JS}
</body></html>`;
}

const badges = (kind: string, parish: string | null, extra: string[] = []) =>
  `<div class="badges"><span class="badge ${kind}">${SOURCE_LABEL[kind]}</span><span class="badge">${esc(RECORD_TYPE[kind])}</span>${parish ? `<a class="badge" href="/parishes/${parishSlug(parish)}">${esc(PARISH_LABEL(parish))}</a>` : ""}${extra.map(e => `<span class="badge">${esc(e)}</span>`).join("")}</div>`;

// ---------- feed ----------
export function feedList(rows: FeedRow[]) {
  if (!rows.length) return `<p>No records match these filters.</p>`;
  return `<ul class="feed">${rows.map(r => `<li><a class="h" href="${esc(feedPath(r))}">${esc(headline(r))}</a>
    <div class="meta"><span class="badge ${r.kind}">${SOURCE_LABEL[r.kind]}</span> ${r.kind === "tri" ? `Reporting year ${esc(r.e)}` : fmtDate(r.d)} · ${esc(PARISH_LABEL(r.parish))}${r.kind === "tri" ? " · company-reported" : r.kind === "nrc" ? " · unverified caller report" : ""}${r.kind === "echo" && r.c === "formal" && r.e ? ` · Penalty listed: ${fmtMoney(r.e)}` : ""}</div></li>`).join("")}</ul>`;
}

export function notableToggle(f: Filters, basePath: string) {
  const u = new URLSearchParams(); if (f.source) u.set("source", f.source); if (f.parish && basePath === "/records") u.set("parish", parishSlug(f.parish));
  if (f.year) u.set("year", String(f.year)); if (f.water) u.set("water", f.water); if (f.q) u.set("q", f.q);
  const all = u.toString(); u.set("notable", "1"); const nb = u.toString();
  return `<div class="toggle"><a href="${esc(basePath + "?" + nb)}" class="${f.notable ? "on" : ""}">Notable only</a><a href="${esc(basePath + (all ? "?" + all : ""))}" class="${f.notable ? "" : "on"}">Everything</a></div>`;
}
export function filtersForm(f: Filters, parishes: string[], bodies: { name: string; n: number }[], action = "/records") {
  const opt = (v: string, label: string, cur: string | undefined) => `<option value="${esc(v)}"${cur === v ? " selected" : ""}>${esc(label)}</option>`;
  const yearNow = new Date().getUTCFullYear();
  const years = Array.from({ length: yearNow - 2019 }, (_, i) => String(yearNow - i));
  return `<form class="filters" method="get" action="${esc(action)}">
  <label>Source<select name="source">${opt("", "All sources", f.source || "")}${opt("tri", "EPA TRI (annual releases)", f.source)}${opt("echo", "EPA ECHO (enforcement)", f.source)}${opt("nrc", "NRC (spill reports)", f.source)}</select></label>
  ${action === "/records" ? `<label>Parish<select name="parish">${opt("", "All river parishes", f.parish || "")}${parishes.map(p => opt(parishSlug(p), PARISH_LABEL(p), f.parish ? parishSlug(f.parish) : "")).join("")}</select></label>` : ""}
  <label>Year<select name="year">${opt("", "All years", f.year ? "" : "")}${years.map(y => opt(y, y, f.year ? String(f.year) : "")).join("")}</select></label>
  <label>Water<select name="water">${opt("", "All records", f.water || "")}${opt("any", "Released to / reached water", f.water)}${bodies.map(b => opt(b.name, softCase(b.name) + " (NRC)", f.water)).join("")}</select></label>
  <label>Facility, chemical or place<input type="search" name="q" value="${esc(f.q || "")}" placeholder="e.g. Union Carbide, benzene"></label>
  ${f.notable ? `<input type="hidden" name="notable" value="1">` : ""}<button type="submit">Show records</button></form>
  <p class="note">"Released to / reached water" shows TRI forms with a reported water release and NRC reports where the caller said material reached water. Named bodies of water come from NRC reports only.</p>`;
}

export function pager(f: Filters, total: number, basePath: string) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (pg: number) => {
    const u = new URLSearchParams();
    if (f.source) u.set("source", f.source); if (f.parish && basePath === "/records") u.set("parish", parishSlug(f.parish)); if (f.year) u.set("year", String(f.year));
    if (f.water) u.set("water", f.water); if (f.notable) u.set("notable", "1"); if (f.q) u.set("q", f.q); if (pg > 1) u.set("page", String(pg));
    const s = u.toString(); return basePath + (s ? "?" + s : "");
  };
  return `<p class="count">${total.toLocaleString("en-US")} records · page ${f.page} of ${pages}</p><div class="pager">
    ${f.page > 1 ? `<a href="${esc(qs(f.page - 1))}">← Newer</a>` : ""}${f.page < pages ? `<a href="${esc(qs(f.page + 1))}">Older →</a>` : ""}</div>`;
}

// ---------- record pages ----------
const qty = (n: any, u: string | null) => (n === null || n === undefined ? "not reported" : `${fmtNum(n)} ${unitWord(u, Number(n))}`);
const facts = (rows: [string, string][]) => `<dl class="facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
const sources = (items: { href: string; label: string; note?: string }[]) =>
  `<ul>${items.map(i => `<li><a href="${esc(i.href)}" rel="nofollow">${esc(i.label)}</a>${i.note ? ` <span class="note">${esc(i.note)}</span>` : ""}</li>`).join("")}</ul>`;
const ld = (headline: string, date: string, desc: string, url: string) => ({ "@context": "https://schema.org", "@type": "Dataset", name: headline, description: desc, datePublished: date || undefined, url: BASE + url, isAccessibleForFree: true, creator: { "@type": "Organization", name: SITE } });

export function triPage(d: any, path: string) {
  const r = d.r; const u = r.unit; const fac = softCase(r.facility_name);
  const air = r.fugitive_air === null && r.stack_air === null ? null : (Number(r.fugitive_air) || 0) + (Number(r.stack_air) || 0);
  const h = headline({ kind: "tri", rid: r.doc_ctrl_num, d: null, parish: r.parish, subject: r.facility_name, a: r.chemical, b: r.onsite_total === null ? null : String(r.onsite_total), c: u, e: String(r.year), waterbody: null });
  const where = [softCase(r.city), r.parish ? PARISH_LABEL(r.parish) : null].filter(Boolean).join(", ");
  const summary = `${esc(fac)}${where ? ` (${esc(where)})` : ""} reported to the EPA Toxics Release Inventory that it released ${fmtNum(r.onsite_total)} ${unitWord(u, Number(r.onsite_total))} of ${esc(r.chemical)} on site in ${r.year}. `
    + `Of that, the company reported ${fmtNum(air)} ${unitWord(u, air)} to air and ${fmtNum(r.water)} ${unitWord(u, Number(r.water))} to water. `
    + `TRI figures are filed and certified by the company, not measured by EPA.`;
  const flags = [r.carcinogen ? "TRI carcinogen flag: yes" : null, r.pbt ? "TRI PBT flag: yes" : null, r.pfas ? "TRI PFAS flag: yes" : null].filter(Boolean) as string[];
  const hist = d.history as any[]; const lo = Number(d.range?.lo), hi = Number(d.range?.hi);
  const byYear = new Map(hist.map(x => [Number(x.year), x]));
  const histRows = [] as string[];
  for (let y = hi; y >= lo; y--) { const x = byYear.get(y);
    histRows.push(x ? `<tr><td>${y}${y === r.year ? " (this report)" : ""}</td><td class="n">${fmtNum((Number(x.fugitive_air) || 0) + (Number(x.stack_air) || 0))}</td><td class="n">${fmtNum(x.water)}</td><td class="n">${fmtNum(x.onsite_total)}</td><td>${esc(x.docs)}</td></tr>`
      : `<tr><td>${y}</td><td colspan="4" class="note">No form for this chemical from this facility in the TRI data files loaded here</td></tr>`); }
  const body = `${badges("tri", r.parish, flags)}<h1>${esc(h)}</h1><p class="summary">${summary}</p>
  <h2>Key facts</h2>${facts([
    ["Facility", esc(fac) + (r.parent_co ? ` <span class="note">(parent company listed: ${esc(softCase(r.parent_co))})</span>` : "")],
    ["Location", esc(where || "not listed")], ["Chemical", `${esc(r.chemical)}${r.cas ? ` <span class="note">CAS ${esc(r.cas)}</span>` : ""}`], ["Reporting year", String(r.year)],
    ["Fugitive air", qty(r.fugitive_air, u)], ["Stack air", qty(r.stack_air, u)], ["Water", qty(r.water, u)],
    ["Underground injection", qty(r.underground, u)], ["Total on-site release", qty(r.onsite_total, u)], ["Off-site transfers", qty(r.offsite_total, u)],
    ["Industry sector", esc(r.industry_sector || "not listed")], ["Form type", esc(r.form_type || "not listed")], ["TRI document control number", esc(r.doc_ctrl_num)], ["TRI facility ID", esc(r.trifd)],
  ])}
  ${flags.length ? `<p class="note">Flags are EPA's TRI data fields. The carcinogen flag marks chemicals that TRI lists as OSHA carcinogens; PBT marks persistent, bioaccumulative and toxic chemicals. See <a href="https://www.epa.gov/toxics-release-inventory-tri-program/tri-basic-data-files-guide" rel="nofollow">EPA's TRI Basic Data Files guide</a>.</p>` : ""}
  <h2>This facility's reports for ${esc(r.chemical)}, by year</h2>
  <table><thead><tr><th>Year</th><th class="n">Air (${unitWord(u)})</th><th class="n">Water</th><th class="n">Total on-site</th><th>Document control no.</th></tr></thead><tbody>${histRows.join("")}</tbody></table>
  <p class="note">Method: figures from each TRI form this facility filed for this chemical, as published in EPA's TRI Basic Data Files for Louisiana (${lo}–${hi}). Air is fugitive plus stack air. Company-reported.</p>
  <h2>Source documents</h2>${sources([
    { href: `https://data.epa.gov/efservice/tri_reporting_form/doc_ctrl_num/${encodeURIComponent(r.doc_ctrl_num)}/JSON`, label: `EPA Envirofacts: TRI reporting form ${r.doc_ctrl_num}`, note: `(reporting year ${r.year})` },
    { href: `https://data.epa.gov/efservice/tri_release_qty/doc_ctrl_num/${encodeURIComponent(r.doc_ctrl_num)}/JSON`, label: `EPA Envirofacts: release quantities for form ${r.doc_ctrl_num}` },
    { href: `https://data.epa.gov/efservice/downloads/tri/mv_tri_basic_download/${r.year}_LA/csv`, label: `EPA TRI Basic Data File, Louisiana, ${r.year} (CSV)` },
    ...(r.frs_id ? [{ href: `https://echo.epa.gov/detailed-facility-report?fid=${encodeURIComponent(r.frs_id)}`, label: `EPA ECHO Detailed Facility Report (FRS ID ${r.frs_id})` }] : []),
  ])}
  ${d.echo.length ? `<h2>Enforcement records for this facility in EPA ECHO</h2><ul>${d.echo.map((a: any) => `<li><a href="${esc(recordPath("echo", a.id, [softCase(a.name), a.action_type, isoDate(a.action_date)]))}">${esc(fmtDate(a.action_date))}: ${esc(softCase(a.action_type) || echoKindWord(a.kind))} (${esc(a.statute || "")})</a>${a.kind === "formal" ? ` <span class="note">penalty listed: ${fmtMoney(a.penalty)}</span>` : ""}</li>`).join("")}</ul>` : ""}
  ${d.sameYear.length ? `<h2>Other chemicals this facility reported for ${r.year}</h2><ul>${d.sameYear.map((x: any) => `<li><a href="${esc(recordPath("tri", x.doc_ctrl_num, [fac, x.chemical, String(r.year)]))}">${esc(x.chemical)}</a> <span class="note">${fmtNum(x.onsite_total)} ${unitWord(x.unit)} on site</span></li>`).join("")}</ul>` : ""}
  <h2>What this record does not show</h2><div class="box"><p>TRI reports cover releases the company estimated and reported for the year. They are not monitoring results and do not show concentrations in air, water or drinking water. The newest TRI reporting year loaded on this site is ${hi}; EPA publishes each year's TRI data the following year.</p></div>`;
  return page({ title: h, description: summary.replace(/<[^>]+>/g, "").slice(0, 300), path, body, jsonld: ld(h, `${r.year}-12-31`, summary.replace(/<[^>]+>/g, ""), path) });
}

export function echoPage(d: any, path: string) {
  const r = d.r; const fac = softCase(r.name);
  const fr: FeedRow = { kind: "echo", rid: r.id, d: r.action_date, parish: r.parish, subject: r.name, a: r.action_type, b: r.statute, c: r.kind, e: r.penalty, waterbody: null };
  const h = headline(fr);
  const where = [softCase(r.street), softCase(r.city), r.parish ? PARISH_LABEL(r.parish) : null].filter(Boolean).join(", ");
  const summary = `EPA's Enforcement and Compliance History Online (ECHO) database lists a ${echoKindWord(r.kind)}${r.action_type ? `, "${esc(r.action_type)}",` : ""} under the ${esc(statuteName(r.statute))} for ${esc(fac)}, dated ${fmtDate(r.action_date)}. `
    + `ECHO lists the lead agency as ${esc(r.lead_agency || "not listed")}.` + (r.kind === "formal" ? ` Penalty amount listed in ECHO: ${fmtMoney(r.penalty)}.` : "");
  const body = `${badges("echo", r.parish, [r.kind === "formal" ? "Formal action" : "Notice"])}<h1>${esc(h)}</h1><p class="summary">${summary}</p>
  <h2>Key facts</h2>${facts([
    ["Facility", esc(fac)], ["Address", esc(where || "not listed")], ["Record type in ECHO", r.kind === "formal" ? "Formal enforcement action" : "Notice (informal action)"],
    ["Action type (as listed)", esc(r.action_type || "not listed")], ["Statute", esc(statuteName(r.statute))], ["Lead agency (as listed)", esc(r.lead_agency || "not listed")],
    ["Date", fmtDate(r.action_date)], ...(r.kind === "formal" ? [["Penalty (as listed)", fmtMoney(r.penalty)] as [string, string]] : []),
    ["Enforcement identifier", esc(r.enf_identifier || "not listed")], ["ECHO / FRS registry ID", esc(r.registry_id)], ["Programs at this facility", esc(r.programs || "not listed")],
  ])}
  <h2>Source documents</h2>${sources([
    { href: `https://echo.epa.gov/detailed-facility-report?fid=${encodeURIComponent(r.registry_id)}`, label: `EPA ECHO Detailed Facility Report, registry ID ${r.registry_id}`, note: "(enforcement and compliance section)" },
    { href: `https://echodata.epa.gov/echo/dfr_rest_services.get_dfr?output=JSON&p_id=${encodeURIComponent(r.registry_id)}`, label: "EPA ECHO data service record (JSON)" },
    { href: "https://edms.deq.louisiana.gov/", label: "LDEQ Electronic Document Management System (search by facility for state documents)" },
  ])}
  ${d.others.length ? `<h2>Other ECHO records for this facility</h2><ul>${d.others.map((a: any) => `<li><a href="${esc(recordPath("echo", a.id, [fac, a.action_type, isoDate(a.action_date)]))}">${esc(fmtDate(a.action_date))}: ${esc(softCase(a.action_type) || echoKindWord(a.kind))} (${esc(a.statute || "")})</a>${a.kind === "formal" ? ` <span class="note">penalty listed: ${fmtMoney(a.penalty)}</span>` : ""}</li>`).join("")}</ul>` : ""}
  ${d.tri.length ? `<h2>TRI reports from this facility</h2><ul>${d.tri.map((x: any) => `<li><a href="${esc(recordPath("tri", x.doc_ctrl_num, [fac, x.chemical, String(x.year)]))}">${x.year}: ${esc(x.chemical)}</a> <span class="note">${fmtNum(x.onsite_total)} ${unitWord(x.unit)} on site (company-reported)</span></li>`).join("")}</ul>` : ""}
  <h2>What this record does not show</h2><div class="box"><p>ECHO lists the date, statute, agency, action type and any penalty. It does not include the enforcement document or say what the action was about. For state-led actions the document is generally filed in LDEQ's document system under the facility. A listing here is not a finding beyond what the action type states.</p></div>`;
  return page({ title: h, description: summary.replace(/<[^>]+>/g, "").slice(0, 300), path, body, jsonld: ld(h, isoDate(r.action_date), summary.replace(/<[^>]+>/g, ""), path) });
}

export function nrcPage(d: any, path: string) {
  const r = d.r; const mats = d.materials as any[];
  const fr: FeedRow = { kind: "nrc", rid: r.seqnos, d: r.incident_at, parish: r.parish, subject: r.nearest_city, a: r.incident_type, b: mats.map(m => m.material).filter(Boolean).join("; ") || null, c: r.incident_cause, e: null, waterbody: r.waterbody };
  const h = headline(fr);
  const place = [softCase(r.nearest_city), r.parish ? PARISH_LABEL(r.parish) : null].filter(Boolean).join(", ");
  const summary = `The National Response Center received report ${esc(r.seqnos)} of an incident on ${fmtDate(r.incident_at)}${place ? ` near ${esc(place)}` : ""}. `
    + `The NRC lists the incident type as "${esc(r.incident_type || "not listed")}" and the cause given by the caller as "${esc(r.incident_cause || "not listed")}". `
    + `NRC reports are initial reports from callers. The NRC does not verify them.`;
  const body = `${badges("nrc", r.parish, r.waterbody ? [softCase(r.waterbody)] : [])}<h1>${esc(h)}</h1><p class="summary">${summary}</p>
  <h2>Key facts</h2>${facts([
    ["NRC report number", esc(r.seqnos)], ["Incident date", fmtDate(r.incident_at)], ["Nearest city (as reported)", esc(softCase(r.nearest_city) || "not listed")],
    ["Parish", esc(r.parish ? PARISH_LABEL(r.parish) : `not identified (reported as "${r.raw_county || ""}")`)], ["Body of water (as reported)", esc(r.waterbody ? softCase(r.waterbody) : "not listed")],
    ["Incident type (NRC category)", esc(r.incident_type || "not listed")], ["Cause (as reported)", esc(r.incident_cause || "not listed")],
  ])}
  <h2>Materials reported</h2>${mats.length ? `<table><thead><tr><th>Material</th><th class="n">Amount</th><th>Reached water?</th><th class="n">Amount in water</th></tr></thead><tbody>${mats.map(m =>
    `<tr><td>${esc(softCase(m.material))}</td><td class="n">${m.amount === null ? "not reported" : `${fmtNum(m.amount)} ${esc((m.unit || "").toLowerCase())}`}</td><td>${esc(m.reached_water || "not reported")}</td><td class="n">${m.amount_in_water === null ? "not reported" : `${fmtNum(m.amount_in_water)} ${esc((m.unit_in_water || "").toLowerCase())}`}</td></tr>`).join("")}</tbody></table>
    <p class="note">Amounts are the caller's initial figures. An amount of 0 or "unknown" is how the report lists it.</p>` : `<p>No material is listed on this report.</p>`}
  <h2>Source documents</h2>${sources([
    { href: `https://nrc.uscg.mil/FOIAFiles/CY${String(r.report_year).slice(2)}.xlsx`, label: `National Response Center, ${r.report_year} incident data (spreadsheet)`, note: `(report number ${r.seqnos}, sheets INCIDENT_COMMONS and MATERIAL_INVOLVED)` },
    { href: "https://nrc.uscg.mil/", label: "National Response Center" },
  ])}
  <h2>What this record does not show</h2><div class="box"><p>This is the report as first received. It does not show whether the release was confirmed, its final size, or any agency follow-up. The caller's free-text description is not shown on this site because it can include personal information; it is in the NRC spreadsheet linked above.</p></div>`;
  return page({ title: h, description: summary.replace(/<[^>]+>/g, "").slice(0, 300), path, body, jsonld: ld(h, isoDate(r.incident_at), summary.replace(/<[^>]+>/g, ""), path) });
}
