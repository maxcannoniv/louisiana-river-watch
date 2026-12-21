// Big-picture pages: home, companies, facility, parish overview. Every figure is computed from the stored records,
// with the method stated beside it. Words stay neutral: "reported", "listed", never judgment.
import { BASELINE_YEAR } from "../baseline.ts";
import { COVERED, N_PARISHES_WORD, PLACES } from "../scope.ts";
import * as db from "./db.ts";
import { page, feedList, recordPath, SITE, TRI_CONTEXT, clip, BASE, SRC as SRC_LD, type Loaded } from "./render.ts";
import { columns, spark, meter, type Pt } from "./charts.ts";
import { riverMap, type MapPt } from "./map.ts";
import { recordPath as recPath } from "./render.ts";
import { term, whatIs } from "./explain.ts";
import { newsCard, FEATURE_CSS } from "./topics.ts";
import { badge, tabs, stackChart, ratioBars, HOMEVIZ_CSS, BADGE_JS, compact as compactNum, type BadgeKind, type Series } from "./homeviz.ts";
import { esc, softCase, PARISH_LABEL, parishSlug, slugify, fmtDate, fmtNum, fmtMoney, isoDate, town, facilityPath, sitePath, bareName } from "./format.ts";

// Short display name for long TRI chemical names, e.g. "Nitrate compounds (water dissociable; ...)" -> "Nitrate compounds". Full name stays on the record page.
const chemShort = (c: string) => (c.length > 40 ? c.replace(/\s*\(.*\)\s*$/, "") : c);
const lb = (n: any) => `${fmtNum(Math.round(Number(n) || 0), 0)} lb`;
const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")} million` : Math.round(n).toLocaleString("en-US"));
export { facilityPath } from "./format.ts";

function yearSeries(rows: any[], key: string, lo: number, hi: number, note?: (y: number) => string | undefined, zero = false): Pt[] {
  const m = new Map(rows.map(r => [Number(r.year), r]));
  const out: Pt[] = []; for (let y = lo; y <= hi; y++) { const r = m.get(y); out.push({ x: String(y), v: r && r[key] !== null && r[key] !== undefined ? Number(r[key]) : zero ? 0 : null, note: note?.(y) ?? (zero && !r && y === new Date().getUTCFullYear() ? `through ${fmtDate(new Date())}` : undefined) }); }
  return out;
}
const airWater = (rows: any[], lo: number, hi: number): Pt[] => yearSeries(rows.map(r => ({ year: r.year, v: r.air === null && r.water === null ? null : Number(r.air || 0) + Number(r.water || 0) })), "v", lo, hi);
const partial = (last: any) => { const d = last ? new Date(last) : null; return d && d.getUTCFullYear() === new Date().getUTCFullYear() ? `through ${fmtDate(d)}` : undefined; };
const pct = (a: number, b: number) => (b > 0 ? `${a >= b ? "+" : "−"}${Math.abs(Math.round(((a - b) / b) * 100))}% from ${""}` : "");

// ---------- building blocks ----------
// Source line printed under each chart (Tufte, Beautiful Evidence: document the evidence). States where the numbers come from and what this site did to them.
const SRC: Record<string, string> = {
  "Toxics Release Inventory": "EPA Toxics Release Inventory, Basic Data Files for Louisiana (facility-submitted, compiled by EPA). Summed by Louisiana River Watch.",
  "National Response Center": "National Response Center annual incident data (initial reports). Counted by Louisiana River Watch.",
  "EPA ECHO": "EPA Enforcement and Compliance History Online (ECHO). Counted by Louisiana River Watch.",
};
const full = (pts: Pt[]) => pts.filter(p => !p.note);
// A sparkline in a summary figure, with its years stated next to it so the small bars carry their own label.
const tileSpark = (pts: Pt[], label: string) => (pts.length > 1 ? spark(pts, label) : "");
const sparkYears = (pts: Pt[]) => (pts.length > 1 ? `; small bars: ${pts[0].x}–${pts.at(-1)!.x}` : "");
// Sections are named by their headings alone (no eyebrow labels). A kicker that names a source is kept, as a plain
// line under the heading; one that only names the section ("The basics", "Latest") is dropped.
const fromLine = (k?: string) => (k && /EPA|ECHO|NRC|National Response|Toxics Release|LDEQ/.test(k) ? `<p class="from">${esc(k.replace(/ · /g, ", "))}</p>` : "");
const panel = (o: { id?: string; kicker?: string; title: string; sub?: string; body: string }) =>
  `<section class="panel"${o.id ? ` id="${o.id}"` : ""}><h2>${esc(o.title)}</h2>${fromLine(o.kicker)}${o.sub ? `<p class="sub">${o.sub}</p>` : ""}${o.body}</section>`;
type Side = { k: string; v: string; d?: string };
const side = (items: Side[]) => `<div class="facts-side">${items.map(i => `<div><div class="k">${esc(i.k)}</div><div class="v">${i.v}</div>${i.d ? `<div class="d">${i.d}</div>` : ""}</div>`).join("")}</div>`;
const chartPanel = (o: { id?: string; kicker: string; title: string; sub: string; pts: Pt[]; unit: string; side: Side[]; caption?: string; source?: string }) =>
  panel({ id: o.id, kicker: o.kicker, title: o.title, sub: o.sub, body: `<div class="split"><div>${columns(o.pts, { title: o.title, unit: o.unit, caption: o.caption, source: o.source || SRC[o.kicker] })}</div>${side(o.side)}</div>` });
// Latest complete value vs the one before it, as side facts.
function compare(pts: Pt[], fmt: (n: number) => string, label: string): Side[] {
  const full = pts.filter(p => p.v !== null && !p.note); const a = full.at(-1), b = full.at(-2);
  const out: Side[] = [];
  if (a) out.push({ k: `${label}, ${a.x}`, v: fmt(a.v!) });
  if (a && b && b.v) { const ch = Math.round(((a.v! - b.v) / b.v) * 100); out.push({ k: `Change from ${b.x}`, v: `${ch >= 0 ? "+" : "−"}${Math.abs(ch)}%`, d: `${fmt(b.v)} in ${b.x}` }); }
  const cur = pts.at(-1); if (cur && cur.note && cur.v !== null) out.push({ k: `${cur.x} so far`, v: fmt(cur.v), d: cur.note });
  return out;
}

function increaseList(rows: any[], medium: "water" | "air", lo: number) {
  if (!rows.length) return `<p class="note">No increases to list.</p>`;
  return `<ul class="rlist">${rows.map((r: any) => {
    const hist = (r.hist || []) as { year: number; v: number }[];
    const pts = yearSeries(hist, "v", lo, r.year);
    const prev = r.no_prev ? `no ${r.year - 1} form` : `${lb(r["prev_" + medium])} in ${r.year - 1}`;
    return `<li><span class="n"></span>
      <div class="what"><a class="c" href="${esc(recordPath("tri", r.doc, [softCase(r.facility_name), r.chemical, String(r.year)]))}" title="${esc(r.chemical)}">${esc(chemShort(r.chemical))}</a>
        <div class="f"><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a>, ${esc(PARISH_LABEL(r.parish).replace(" Parish", ""))}</div></div>
      <div class="num"><b>${lb(r[medium])}</b><span>to ${medium} in ${r.year}; ${esc(prev)}</span></div>
      <div class="sp">${spark(pts, `${r.chemical} releases to ${medium} by year`)}</div></li>`; }).join("")}</ul><p class="note">Listed by the size of the reported change. This is not a ranking of facilities, risk or compliance: chemicals differ, and reported pounds alone do not show toxicity, exposure or harm.</p>`;
}

// ---------- measures table ----------
// The same measures at every level (river parishes, parish): one row each, the latest complete year, a sparkline of
// every year, and the source. Rows are in a fixed order by source, never sorted by size.
type MRow = { group: string; label: string; plain: string; pts: Pt[]; fmt: (n: number) => string; src: string };
// Compact bar labels for the dashboard tiles: 34M, 6.7M, 492, 1.4k, $0.9M.
const compact = (n: number, money = false) => { const a = Math.abs(n), p = money ? "$" : "";
  return a >= 1e6 ? `${p}${(n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, "")}M` : a >= 1e4 ? `${p}${Math.round(n / 1e3)}k` : a >= 1e3 ? `${p}${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k` : `${p}${Math.round(n)}`; };
// A tile's chart: one bar per year on a zero baseline, each bar labeled with its value and year. The latest full year
// is in ink, earlier years gray, a year in progress lighter with "so far". No axis or gridlines.
function tileBars(pts: Pt[], money: boolean, label: string) {
  const n = pts.length; if (!n) return "";
  const W = 260, H = 92, top = 16, bot = 18, gap = 8, bw = Math.min(34, (W - gap * (n - 1)) / n), max = Math.max(1, ...pts.map(p => p.v ?? 0));
  const lastFull = pts.map(p => !p.note && p.v !== null).lastIndexOf(true);
  const xs = (i: number) => i * (bw + gap);
  const bars = pts.map((p, i) => { const x = xs(i), cx = x + bw / 2, yb = H - bot;
    const h = p.v && p.v > 0 ? Math.max(1.5, (p.v / max) * (yb - top)) : 0;
    const cls = p.note ? "pt" : i === lastFull ? "lt" : "";
    return `${h ? `<rect class="b ${cls}" x="${x.toFixed(1)}" y="${(yb - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}"/>` : ""}`
      + `<text class="v ${cls}" x="${cx.toFixed(1)}" y="${(yb - h - 4).toFixed(1)}">${p.v === null ? "–" : compact(p.v, money)}</text>`
      + `<text class="y" x="${cx.toFixed(1)}" y="${H - 4}">${p.note ? `${p.x}*` : p.x}</text>`; }).join("");
  const w = xs(n - 1) + bw;
  return `<svg class="tb" viewBox="0 0 ${w.toFixed(1)} ${H}" role="img" aria-label="${esc(label)}: ${esc(pts.map(p => `${p.x}${p.note ? ` (${p.note})` : ""} ${p.v === null ? "no data" : p.v}`).join(", "))}"><line class="base" x1="0" x2="${w.toFixed(1)}" y1="${H - bot}" y2="${H - bot}"/>${bars}</svg>`;
}
function dashboard(rows: MRow[], table: string) {
  const groups: { name: string; src: Set<string>; rows: MRow[] }[] = [];
  for (const r of rows) { let g = groups.find(x => x.name === r.group); if (!g) groups.push(g = { name: r.group, src: new Set(), rows: [] }); g.rows.push(r); g.src.add(r.src); }
  const tile = (r: MRow) => { const full = r.pts.filter(p => !p.note && p.v !== null), a = full.at(-1), b = full.at(-2), cur = r.pts.at(-1);
    const money = r.fmt(1).startsWith("$");
    return `<div class="tile"><div class="tl">${r.label}</div>
      ${a ? `<div class="big">${r.fmt(a.v!)}</div><div class="yr">in ${a.x}${b && b.v !== null ? `; ${b.x}: ${r.fmt(b.v)}` : ""}</div>` : `<div class="big">–</div><div class="yr">no full year in the data</div>`}
      ${tileBars(r.pts, money, r.plain)}
      ${cur && cur.note && cur.v !== null ? `<div class="so">* ${cur.x} ${esc(cur.note)}: ${r.fmt(cur.v)}</div>` : ""}
      <div class="pl">${esc(r.plain)}</div></div>`; };
  return `<div class="dash">${groups.map(g => `<section class="dgrp"><h3>${esc(g.name)}<span>Source: ${esc([...g.src].join("; "))}</span></h3><div class="tiles">${g.rows.map(tile).join("")}</div></section>`).join("")}</div>
  <p class="how">How to read this: each tile is one measure, always in this order. The large number is the most recent complete year, shown next to the year before. The bars show every year, each labeled with its value; bars start at zero and each tile has its own scale. A starred, lighter bar is a year still in progress. Pounds are summed across different chemicals, which differ in their properties, so a pound total is a count of reported weight, not a measure of risk. Underlined terms link to the <a href="/glossary">glossary</a>.</p>
  <details class="tv"><summary>Show as table</summary>${table}</details>`;
}
function measuresTable(m: { tri: any[]; nrc: any[]; echo: any[]; insp?: any[]; dmr?: any[] }, opt: { facility?: boolean; hasEcho?: boolean; hasDmr?: boolean } = {}) {
  const hiNow = new Date().getUTCFullYear();
  const tlo = Number(m.tri[0]?.year ?? hiNow - 5), thi = Number(m.tri.at(-1)?.year ?? tlo);
  const nlo = Math.max(Number(m.nrc[0]?.year ?? hiNow - 5), tlo + 1);
  const t = (k: string) => yearSeries(m.tri, k, tlo, thi);
  const n = (k: string) => yearSeries(m.nrc, k, nlo, hiNow, y => (y === hiNow ? partial(m.nrc.at(-1)?.last) : undefined), true);
  const e = (k: string) => yearSeries(m.echo, k, 2022, hiNow, y => (y === hiNow ? partial(m.echo.at(-1)?.last) ?? (opt.facility ? `through ${fmtDate(new Date())}` : undefined) : undefined), true)
    .map(p => (opt.facility && p.v === null ? { ...p, v: 0 } : p)); // a facility with no listing that year has zero listings
  const z = (rows: any[] | undefined, k: string) => yearSeries(rows || [], k, 2022, hiNow, y => (y === hiNow ? partial((rows || []).at(-1)?.last) : undefined), true)
    .map(p => (p.v === null ? { ...p, v: 0 } : p));
  const lbs = (x: number) => `${short(x)} lb`, cnt = (x: number) => fmtNum(x), usd = (x: number) => fmtMoney(x);
  const TRI = "EPA TRI (facility-submitted)", NRC = "NRC (initial reports)", ECHO = "EPA ECHO", DMR = "EPA ECHO (facility DMRs)";
  const all: MRow[] = [
    { group: "Chemical releases reported by facilities", label: term("fugitive-air", "Released into the air"), plain: "Fugitive plus stack air", pts: t("air"), fmt: lbs, src: TRI },
    { group: "Chemical releases reported by facilities", label: term("water", "Released into water"), plain: "Rivers, bayous and other water", pts: t("water"), fmt: lbs, src: TRI },
    { group: "Chemical releases reported by facilities", label: term("land", "Placed in land or injected underground"), plain: "On site: landfills, impoundments, injection wells", pts: t("land"), fmt: lbs, src: TRI },
    { group: "Chemical releases reported by facilities", label: term("off-site", "Shipped off site"), plain: "For disposal, treatment, recycling or energy recovery", pts: t("offsite"), fmt: lbs, src: TRI },
    { group: "Chemical releases reported by facilities", label: term("carcinogen-flag", "On-site releases of TRI carcinogen-flagged chemicals"), plain: "Part of air, water and land above; EPA's classification of the chemical, not of exposure", pts: t("carc"), fmt: lbs, src: TRI },
    { group: "Chemical releases reported by facilities", label: "Facilities filing TRI forms", plain: "Facilities above TRI's reporting thresholds", pts: t("facilities"), fmt: cnt, src: TRI },
    { group: "Incident reports", label: term("nrc", "Reports to the National Response Center"), plain: "Initial calls, not verified", pts: n("reports"), fmt: cnt, src: NRC },
    { group: "Incident reports", label: term("reached-water", "Reports where the caller said material reached water"), plain: "As stated on the call", pts: n("water"), fmt: cnt, src: NRC },
    { group: "Enforcement", label: term("formal-action", "Formal enforcement actions"), plain: "Orders, consent agreements, penalty actions; not court findings", pts: e("formal"), fmt: cnt, src: ECHO },
    { group: "Enforcement", label: term("penalty", "Penalties listed"), plain: "Dollar amounts ECHO lists for formal actions", pts: e("penalties"), fmt: usd, src: ECHO },
    { group: "Enforcement", label: term("notice", "Notices (informal actions)"), plain: "Notices of violation and warning letters", pts: e("notices"), fmt: cnt, src: ECHO },
    ...(m.insp ? [{ group: "Inspections and water-permit limits", label: term("inspection", "Inspections listed"), plain: "Clean Air Act, Clean Water Act and hazardous-waste (RCRA) inspections and evaluations by EPA or LDEQ", pts: z(m.insp, "n"), fmt: cnt, src: ECHO }] : []),
    ...(m.dmr && (!opt.facility || opt.hasDmr) ? [
      { group: "Inspections and water-permit limits", label: term("dmr-exceedance", "Water-permit values above a limit"), plain: "Values facilities reported on their discharge monitoring reports (DMRs) above a permit limit, as ECHO marks them", pts: z(m.dmr, "ex"), fmt: cnt, src: DMR },
      { group: "Inspections and water-permit limits", label: term("dmr", "Water-permit values reported against a limit"), plain: "Every DMR value that has a limit, for comparison with the row above", pts: z(m.dmr, "vals"), fmt: cnt, src: DMR }] : []),
  ];
  const rows = all.filter(r => !opt.facility || (r.src !== NRC && !r.label.startsWith("Facilities filing") && (opt.hasEcho || (r.src !== ECHO && r.src !== DMR))));
  let g = ""; const body = rows.map(r => { const group = r.group || g; const showGroup = group !== g; g = group; r = { ...r, group: showGroup ? group : "" };
    const full = r.pts.filter(p => !p.note && p.v !== null), last = full.at(-1), cur = r.pts.at(-1);
    const sp = full.length > 1 ? spark(full, r.plain) : "";
    const so = cur && cur.note && cur.v !== null ? `<span class="pl">${cur.x} so far: ${r.fmt(cur.v)}</span>` : "";
    return `${r.group ? `<tr class="grp"><th colspan="5" scope="colgroup">${esc(r.group)}</th></tr>` : ""}<tr><td>${r.label}<span class="pl">${esc(r.plain)}</span></td>
      <td class="n">${last ? `${r.fmt(last.v!)}<span class="pl">${last.x}</span>` : "–"}${so}</td><td class="sp">${sp}</td><td class="yrs note">${full.length ? `${full[0].x}–${full.at(-1)!.x}` : ""}</td><td class="note srcc">${r.src}</td></tr>`; }).join("");
  const table = `<table class="mt"><thead><tr><th>Measure</th><th class="n">Latest full year</th><th class="sp">Each year</th><th class="yrs">Years</th><th class="srcc">Source</th></tr></thead><tbody>${body}</tbody></table>`;
  return dashboard(rows, table);
}
// Three charts side by side at the top of a page (small multiples of the three record types). Each carries its own
// latest-year figure, the change from the year before (arithmetic only), its caveat and its source.
type Cell = { id: string; kicker: string; title: string; pts: Pt[]; unit: string; fmt: (n: number) => string; note: string; src: string; extra?: string };
function trio(cells: Cell[]) {
  return `<section class="trio">${cells.map(c => { const f = c.pts.filter(p => p.v !== null && !p.note), a = f.at(-1), b = f.at(-2);
    const ch = a && b && b.v ? Math.round(((a.v! - b.v) / b.v) * 100) : null;
    return `<div class="cell" id="${c.id}"><h2>${esc(c.title)}</h2>${fromLine(c.kicker)}
    ${a ? `<p class="hl"><b>${c.fmt(a.v!)}</b> in ${a.x}${ch !== null ? `<span>${ch >= 0 ? "+" : "−"}${Math.abs(ch)}% from ${b!.x} (${c.fmt(b!.v!)})</span>` : ""}</p>` : ""}
    ${columns(c.pts, { title: c.title, unit: c.unit, compact: true, source: c.src, how: "" })}<p class="note">${c.note}</p>${c.extra || ""}</div>`; }).join("")}</section>
  <p class="how trio-how">How to read these charts: each bar is one year, and the number above it is that year's total. Bars start at zero, and each chart has its own scale. A lighter bar is a year still in progress, labeled with the last date in the data. "Show as table" lists every value.</p>`;
}
const SRC_TRI = SRC["Toxics Release Inventory"], SRC_NRC = SRC["National Response Center"], SRC_ECHO = SRC["EPA ECHO"];
async function mapFor(parish?: string, brief = false) {
  const y = new Date().getUTCFullYear() - 1; const { fac, nrc } = await db.mapPoints(y, parish);
  const pts: MapPt[] = [...fac.map((f: any) => ({ lat: Number(f.lat), lon: Number(f.lon), kind: "fac" as const, label: softCase(f.facility_name), href: facilityPath(f.trifd, f.facility_name) })),
    ...nrc.map((r: any) => ({ lat: Number(r.lat), lon: Number(r.lon), kind: "nrc" as const, label: `NRC report ${r.seqnos}, ${fmtDate(r.incident_at)}${r.nearest_city ? `, near ${softCase(r.nearest_city)}` : ""}`, href: recPath("nrc", r.seqnos, [r.incident_type, r.nearest_city, isoDate(r.incident_at)]) }))];
  return riverMap({ parish, points: pts, nrcYear: String(y), id: parish ? "mp" : "mh", brief });
}

// ---------- inspections and water-permit values (facility pages) ----------
const STAT: Record<string, string> = { "DAILY MX": "Daily maximum", "MO AVG": "Monthly average", "WKLY AVG": "Weekly average", "DAILY AV": "Daily average", "DAILY MN": "Daily minimum", "MINIMUM": "Minimum", "MAXIMUM": "Maximum", "INST MAX": "Instantaneous maximum", "INST MIN": "Instantaneous minimum", "MO TOTAL": "Monthly total", "7 DA AVG": "7-day average", "30DA AVG": "30-day average" };
const exact = (v: any) => (v === null || v === undefined ? "–" : Number(v).toLocaleString("en-US", { maximumFractionDigits: 4 })); // limits are shown as listed, not rounded
const statName = (s: string) => STAT[(s || "").trim().toUpperCase()] || softCase(s || "");
const PROGRAM: Record<string, string> = { CAA: "Clean Air Act", CWA: "Clean Water Act", RCRA: "Hazardous waste (RCRA)" };
function inspPanel(rows: any[], frs: string) {
  const body = rows.length ? `<table><thead><tr><th>Date</th><th>Law</th><th>Type (as listed)</th><th>Agency</th></tr></thead><tbody>${rows.map(r => `<tr><td>${fmtDate(r.insp_date)}</td><td>${esc(PROGRAM[r.program] || r.program)}</td><td>${esc(r.insp_type || "")}</td><td>${esc(r.agency || "")}</td></tr>`).join("")}</tbody></table>`
    : `<p>No inspections are listed in ECHO for this facility's FRS ID in the period loaded here.</p>`;
  return panel({ kicker: "EPA ECHO", title: "Inspections listed", sub: `Inspections and evaluations EPA or LDEQ recorded for this facility (FRS ID ${esc(frs)}) since ${BASELINE_YEAR}, newest first. A listing records that an inspection took place; it does not say what it found. ${term("inspection", "What this means")}.`, body: body + `<p class="note">Source: EPA ECHO data downloads (ICIS-Air, ICIS-NPDES and RCRAInfo).</p>` });
}
function ldeqPanel(d: { ais: any[]; docs: any[]; total: number }, trifd: string) {
  if (!d.ais.length) return "";
  const aiList = d.ais.map((a: any) => `${esc(softCase(a.name) || "LDEQ site")} (Agency Interest ${esc(String(a.ai))})`).join("; ");
  const body = d.docs.length ? `<table><thead><tr><th>Date</th><th>Type (as listed)</th><th>Reference</th><th>Document</th></tr></thead><tbody>${d.docs.map((r: any) => `<tr><td>${fmtDate(r.document_date)}</td><td>${esc([r.document_type, r.document_subtype].filter(Boolean).join(": "))}</td><td>${r.refs.length ? esc(r.refs.join(", ")) : "–"}</td><td><a href="${esc(r.url)}" rel="nofollow">LDEQ ${esc(String(r.id))}</a>${r.pages ? ` <span class="note">(${r.pages} p.)</span>` : ""}</td></tr>`).join("")}</tbody></table>${d.total > d.docs.length ? `<p class="note">Showing the ${d.docs.length} most recent of ${fmtNum(d.total)} listings. Search LDEQ's document system by Agency Interest number for the rest.</p>` : ""}`
    : `<p>LDEQ's document system lists none of these document types for this site in the period loaded here.</p>`;
  return panel({ kicker: "LDEQ document system (EDMS)", title: "Documents LDEQ lists for this facility", sub: `Incident reports, inspections, permits, compliance and enforcement documents that the Louisiana Department of Environmental Quality's Electronic Document Management System lists for ${aiList}, newest first, since ${BASELINE_YEAR}. LDEQ lists this facility's TRI ID (${esc(trifd)}) among the site's identifiers. Dates and types are shown as LDEQ lists them; reference numbers (incident and enforcement numbers) are taken from LDEQ's listing. Louisiana River Watch has not read each document; a listing shows that a document exists, not what it concludes. Routine filings such as monitoring reports, waste manifests, fees and mail are not shown.`, body });
}
function dmrPanel(d: { ex: any[]; permits: any[] }) {
  if (!d.permits.length) return "";
  const vals = d.permits.reduce((s, p) => s + Number(p.vals || 0), 0), n = d.permits.reduce((s, p) => s + Number(p.ex || 0), 0);
  const permits = d.permits.map(p => esc(p.npdes_id)).join(", ");
  const head = `<p>Permit${d.permits.length > 1 ? "s" : ""} ${permits}: since ${fmtDate(d.permits[0].start_date)}, the facility reported ${fmtNum(vals, 0)} values that have a permit limit. ECHO marks ${fmtNum(n, 0)} of them as above (or, for a minimum limit, below) the limit.</p>`;
  const show = d.ex.slice(0, 200);
  const table = d.ex.length ? `<table><thead><tr><th>Period ending</th><th>Outfall</th><th>Parameter</th><th>Limit type</th><th class="n">Limit</th><th class="n">Reported</th><th>Unit</th></tr></thead><tbody>${show.map(r => `<tr><td>${fmtDate(r.period_end)}</td><td>${esc(r.outfall || "")}</td><td>${esc(r.parameter || "")}${r.location_desc && r.location_desc !== "Effluent Gross" ? ` <span class="note">(${esc(r.location_desc)})</span>` : ""}</td><td>${esc(statName(r.stat_base))}</td><td class="n">${exact(r.limit_value)}</td><td class="n">${exact(r.dmr_value)}</td><td>${esc(r.limit_unit || "")}</td></tr>`).join("")}</tbody></table>${d.ex.length > show.length ? `<p class="note">Showing the latest ${show.length} of ${d.ex.length}. The ECHO effluent charts list every value.</p>` : ""}` : "";
  return panel({ kicker: "EPA ECHO · Clean Water Act", title: "Water-permit values above a limit", sub: `From the facility's own ${term("dmr", "discharge monitoring reports")} under its ${term("npdes", "NPDES permit")}, as ECHO lists them. ${term("dmr-exceedance", "What this means")}.`,
    body: head + table + `<p class="note">Source: EPA ECHO effluent charts for ${d.permits.map(p => `<a href="https://echo.epa.gov/effluent-charts#${esc(p.npdes_id)}" rel="nofollow">${esc(p.npdes_id)}</a>`).join(", ")} (facility-reported DMR values; ECHO compares them with the permit limits). These are not findings by Louisiana River Watch.</p>` });
}

// ---------- plain-language basics ----------
// The first thing on the home, parish and facility pages: three numbers, each in one plain sentence a general reader
// can follow, with a small labeled bar chart of recent years. Facts and attribution only; the caveats sit in the
// sentence itself, in everyday words. The full measures stay one click away (/numbers and the panels below).
type Basic = { big: string; text: string; pts: Pt[]; money?: boolean; label: string; more?: [string, string] };
const lastFull = (pts: Pt[]) => pts.filter(p => p.v !== null && !p.note).at(-1);
const plural = (n: number, one: string, many: string) => `${fmtNum(n)} ${n === 1 ? one : many}`;
function basics(items: Basic[]) {
  return `<section class="basics">${items.map(b => { const recent = b.pts.slice(-6);
    return `<div class="bx"><div class="big">${b.big}</div>${recent.length > 1 ? `<div class="bbars">${tileBars(recent, !!b.money, b.label)}</div>` : ""}<p>${b.text}</p>${b.more ? `<a class="more" href="${esc(b.more[0])}">${esc(b.more[1])}</a>` : ""}</div>`; }).join("")}</section>`;
}
// Builds the three basics from db.measures() rows for an area (all covered parishes, or one parish).
function areaBasics(ms: { tri: any[]; nrc: any[]; echo: any[] }, where: string, links: { tri: [string, string]; nrc: [string, string]; echo: [string, string] }): Basic[] {
  const hiNow = new Date().getUTCFullYear();
  const tlo = Number(ms.tri[0]?.year ?? hiNow - 5), thi = Number(ms.tri.at(-1)?.year ?? tlo);
  const triPts = airWater(ms.tri, tlo, thi), triFac = yearSeries(ms.tri, "facilities", tlo, thi);
  const nlo = Math.max(Number(ms.nrc[0]?.year ?? hiNow - 5), tlo + 1);
  const nrcPts = yearSeries(ms.nrc, "reports", nlo, hiNow, y => (y === hiNow ? partial(ms.nrc.at(-1)?.last) ?? `through ${fmtDate(new Date())}` : undefined), true);
  const nrcW = yearSeries(ms.nrc, "water", nlo, hiNow, undefined, true);
  const ePts = yearSeries(ms.echo, "formal", 2022, hiNow, y => (y === hiNow ? partial(ms.echo.at(-1)?.last) ?? `through ${fmtDate(new Date())}` : undefined), true);
  const ePen = yearSeries(ms.echo, "penalties", 2022, hiNow, undefined, true);
  const t = lastFull(triPts), f = triFac.find(p => p.x === t?.x)?.v ?? 0;
  const n = lastFull(nrcPts), nw = nrcW.find(p => p.x === n?.x)?.v ?? 0;
  const e = lastFull(ePts), pen = ePen.find(p => p.x === e?.x)?.v ?? 0;
  const out: Basic[] = [];
  if (t) out.push({ big: `${short(t.v!)} lb`, label: "Pounds reported released to air and water, by year", pts: triPts, more: links.tri,
    text: `of chemicals were reported released into the <b>air and water</b> in ${t.x} by the ${plural(f, "facility", "facilities")} in ${where} that ${f === 1 ? "files" : "file"} yearly release reports with EPA. These are the ${f === 1 ? "facility's" : "facilities'"} own figures.` });
  if (n) out.push({ big: plural(n.v!, "report", "reports"), label: "Reports to the National Response Center, by year", pts: nrcPts, more: links.nrc,
    text: `of a possible <b>oil or chemical release</b> in ${where} ${n.v === 1 ? "was" : "were"} made to the National Response Center in ${n.x}${nw ? `; in ${fmtNum(nw)}, the caller said material reached water` : ""}. These are first reports, published before anyone checks them.` });
  if (e) out.push({ big: plural(e.v!, "enforcement action", "enforcement actions"), label: "Formal enforcement actions listed in EPA ECHO, by year", pts: ePts, more: links.echo,
    text: `involving facilities in ${where} ${e.v === 1 ? "was" : "were"} listed by EPA and the state in ${e.x}, with ${pen > 0 ? `${fmtMoney(pen)} in penalties` : "no penalties"} listed. An enforcement action is an agency step, such as an order or agreement; it is not a court ruling.` });
  return out;
}
const BASICS_HOW = `<p class="how">Each small chart shows one bar per year, labeled with its value. A starred, lighter bar is a year still in progress.</p>`;
const THINGS_TO_KNOW = `<ul class="know">
  <li><b>Release reports are the facilities' own numbers.</b> Plants in certain industries above set size limits must tell EPA each year how much of hundreds of listed chemicals they released. EPA publishes the reports; it does not measure the releases itself. A pound of one chemical is not the same as a pound of another, and a release figure alone does not show whether anyone was exposed.</li>
  <li><b>Calls to the National Response Center are first reports.</b> Anyone can call to report a possible oil or chemical release. The reports are published as given, before any follow-up, and some turn out to involve no release at all.</li>
  <li><b>An enforcement action is an agency step, not a verdict.</b> EPA and the Louisiana Department of Environmental Quality issue orders, agreements and penalties. A listing shows the agency acted; it is not a court finding that a law was broken.</li>
  <li><b>Being on this site does not mean anyone did anything wrong.</b> We show the records as the government lists them and link each one to its source. <a href="/about#interpret">More on reading these records</a>.</li></ul>`;
export const BASICS_CSS = `.basics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px 40px;padding:22px 0 8px;border-top:1px solid var(--rule)}
.bx .big{font-size:2.45rem;line-height:1.05;margin:0 0 8px;font-variant-numeric:lining-nums tabular-nums}.bx p{margin:0 0 10px;color:var(--ink2);font-size:.95rem;line-height:1.5}.bx .bbars{margin:4px 0 12px}.bx .bbars svg.tb{display:block;height:150px;width:auto;max-width:100%}.bx .more{display:inline-block;margin-top:2px}
.hb .bl{margin:0 0 8px;font:.95rem/1.45 var(--sans);color:var(--ink2)}.hb .bf{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;font-family:var(--sans);font-size:.9rem}.hb .bbars svg.tb{height:110px}
.hgrid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:28px 56px;align-items:start}.htext{padding-top:18px}.hmap figure.map{margin:0}.hmap figure.map svg{max-width:none}.hmap .mapkey{margin-bottom:2px}
.hero .zip{margin:28px 0 0;font-family:var(--sans)}.hero .zip label{display:block;font-size:.9rem;color:var(--ink2);margin-bottom:6px}.hero .zip div{display:flex;gap:10px}
.hero .zip input{font:inherit;font-size:1.15rem;padding:10px 12px;border:1px solid var(--field-line);border-radius:2px;background:var(--field);color:var(--ink);width:8.5em}.hero .zip input:hover{border-color:var(--ink2)}.hero .zip input:focus{border-color:var(--ink)}
.hero .zip button{font:inherit;font-size:1.05rem;padding:10px 20px;border:1px solid var(--ink);border-radius:2px;background:var(--ink);color:var(--bg);cursor:pointer;transition:background-color .12s ease-out}.hero .zip button:hover{background:var(--ink2)}.hero .zip button:active{transform:translateY(1px)}
.hero .pq{font:.92rem/1.6 var(--sans);color:var(--muted);margin:14px 0 0;max-width:28em}.hero .pq a{color:var(--ink2);white-space:nowrap}
ul.know{list-style:none;padding:0;margin:0;max-width:46em}ul.know li{padding:10px 0;border-top:1px solid var(--line)}ul.know li:first-child{border-top:0;padding-top:0}ul.know b{font-weight:600}
.godeep{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:0 32px;border-top:1px solid var(--line);list-style:none;padding:0;margin:0;max-width:none}
.godeep li{padding:11px 0;border-bottom:1px solid var(--line)}.godeep a{text-decoration:none}.godeep a:hover{text-decoration:underline}.godeep span{display:block;font:.82rem/1.45 var(--sans);color:var(--muted)}
.inshort{font-size:1.2rem;line-height:1.5;color:var(--ink2);max-width:36em}.inshort p{margin:0 0 .6em}
.lastyear{border:1px solid var(--rule);border-radius:6px;padding:12px 16px;margin:14px 0 22px;max-width:40em}.lastyear h2{margin:0 0 4px;font-size:1.1rem}.lastyear ul{margin:6px 0 8px;padding-left:1.2em}.lastyear .sub{margin:0}
details.deep{border-top:1px solid var(--line);padding:14px 0;margin:0 0 18px;max-width:none}details.deep>summary{cursor:pointer;font:1.15rem var(--serif);font-style:italic;list-style-position:outside}details.deep[open]>summary{margin-bottom:12px}.panel>details.deep{border-top:0;padding-top:0;margin-bottom:0}details.deep>summary{font-size:1.45rem}
@media (max-width:860px){.hgrid{grid-template-columns:minmax(0,1fr)}.htext{padding-top:0}.basics{grid-template-columns:minmax(0,1fr)}.bx{padding-bottom:6px;border-bottom:1px solid var(--line)}.bx:last-child{border-bottom:0}}`;

// ---------- home ----------
// Max's UX spec (2026-12-16): fewer words, more visuals. Hero of two lines and a ZIP box; three basics cards (big number,
// bars, one-line label, source badge); the map; an "In the news" card; one tabbed explorer (Releases, Incidents,
// Enforcement, Inspections) in place of the wall of charts. Each source's caveat sits once, in its badge.
function homeBasics(ms: { tri: any[]; nrc: any[]; echo: any[] }) {
  const hiNow = new Date().getUTCFullYear();
  const tlo = Number(ms.tri[0]?.year ?? hiNow - 5), thi = Number(ms.tri.at(-1)?.year ?? tlo);
  const triPts = airWater(ms.tri, tlo, thi), triFac = yearSeries(ms.tri, "facilities", tlo, thi);
  const nlo = Math.max(Number(ms.nrc[0]?.year ?? hiNow - 5), tlo + 1);
  const nrcPts = yearSeries(ms.nrc, "reports", nlo, hiNow, y => (y === hiNow ? partial(ms.nrc.at(-1)?.last) ?? `through ${fmtDate(new Date())}` : undefined), true);
  const ePts = yearSeries(ms.echo, "formal", 2022, hiNow, y => (y === hiNow ? partial(ms.echo.at(-1)?.last) ?? `through ${fmtDate(new Date())}` : undefined), true);
  const t = lastFull(triPts), f = triFac.find(p => p.x === t?.x)?.v ?? 0, n = lastFull(nrcPts), e = lastFull(ePts);
  const card = (big: string, pts: Pt[], label: string, line: string, b: BadgeKind, href: string, link: string) =>
    `<div class="bx"><div class="big">${big}</div>${pts.length > 1 ? `<div class="bbars">${tileBars(pts.slice(-6), false, label)}</div>` : ""}<p class="bl">${line}</p><div class="bf">${badge(b)}<a class="more" href="${esc(href)}">${esc(link)}</a></div></div>`;
  return `<section class="basics hb">${[
    t ? card(`${short(t.v!)} lb`, triPts, "Pounds reported released to air and water, by year", `Released to air and water by ${plural(f, "plant", "plants")}, ${t.x}`, "tri", "/chemicals", "Which chemicals") : "",
    n ? card(plural(n.v!, "call", "calls"), nrcPts, "Calls to the National Response Center, by year", `Calls about possible oil or chemical releases, ${n.x}`, "nrc", "/records?source=nrc", "See the calls") : "",
    e ? card(plural(e.v!, "action", "actions"), ePts, "Formal enforcement actions listed in EPA ECHO, by year", `Enforcement actions by EPA and LDEQ, ${e.x}`, "echo", "/records?source=echo", "See the actions") : "",
  ].join("")}</section>`;
}
function homeExplorer(m: { tri: any[]; nrc: any[]; echo: any[]; insp: any[]; dmr: any[] }) {
  const hiNow = new Date().getUTCFullYear();
  const cap = (b: BadgeKind, text: string, src: string) => `<div class="vizcap">${badge(b)}${text} Source: ${src}.</div>`;
  // Releases: air, water, land and underground, stacked by year; one toggle per category.
  const tlo = Number(m.tri[0]?.year ?? hiNow - 5), thi = Number(m.tri.at(-1)?.year ?? tlo);
  const ty: string[] = []; for (let y = tlo; y <= thi; y++) ty.push(String(y));
  const tv = (k: string) => ty.map(y => { const r = m.tri.find((x: any) => String(x.year) === y); return r && r[k] !== null && r[k] !== undefined ? Number(r[k]) : null; });
  const cats: Series[] = [{ label: "Air", cls: "s-air", vals: tv("air") }, { label: "Water", cls: "s-water", vals: tv("water") }, { label: "Land and underground", cls: "s-land", vals: tv("land") }];
  const rel = tabs("rc", [
    { id: "all", label: "All three", body: stackChart({ years: ty, series: cats, label: "Pounds reported released on site, by year, air, water and land", unit: "lb" }) },
    ...cats.map(c => ({ id: c.cls.slice(2), label: c.label, body: stackChart({ years: ty, series: [c], label: `Pounds reported released to ${c.label.toLowerCase()}, by year`, unit: "lb" }) }))],
    { pills: true, aria: "Where the chemicals went" });
  const releases = rel + cap("tri", `Pounds reported released on site each year, summed across chemicals (k = thousand, M = million). Land and underground includes landfills and injection wells. Shipments off site are on <a href="/numbers">the numbers page</a>.`, "EPA Toxics Release Inventory");
  // Incidents: NRC calls by year, split by whether the caller said material reached water.
  const nlo = Math.max(Number(m.nrc[0]?.year ?? hiNow - 5), tlo + 1); const ny: string[] = []; for (let y = nlo; y <= hiNow; y++) ny.push(String(y));
  const nrow = (y: string) => m.nrc.find((x: any) => String(x.year) === y);
  const nPart = ny.map(y => (Number(y) === hiNow ? partial(m.nrc.at(-1)?.last) ?? `through ${fmtDate(new Date())}` : undefined));
  const incidents = stackChart({ years: ny, partial: nPart, label: "Calls to the National Response Center, by year", unit: "calls", series: [
    { label: "Caller said it reached water", cls: "s-nrcw", vals: ny.map(y => Number(nrow(y)?.water ?? 0)) },
    { label: "Other calls", cls: "s-nrco", vals: ny.map(y => Number(nrow(y)?.reports ?? 0) - Number(nrow(y)?.water ?? 0)) }] })
    + cap("nrc", `Calls made each year about possible oil or chemical releases. A starred year is still in progress.`, "National Response Center");
  // Enforcement: formal actions by year, with the penalties listed under each year.
  const ey: string[] = []; for (let y = 2022; y <= hiNow; y++) ey.push(String(y));
  const erow = (y: string) => m.echo.find((x: any) => String(x.year) === y);
  const enforcement = stackChart({ years: ey, partial: ey.map(y => (Number(y) === hiNow ? partial(m.echo.at(-1)?.last) ?? `through ${fmtDate(new Date())}` : undefined)), label: "Formal enforcement actions listed, by year", unit: "actions",
    series: [{ label: "Formal actions", cls: "s-echo", vals: ey.map(y => Number(erow(y)?.formal ?? 0)) }],
    sub: ey.map(y => { const p = Number(erow(y)?.penalties ?? 0); return p > 0 ? compactNum(p, true) : "none listed"; }) })
    + cap("echo", `Orders, consent agreements and penalty actions each year; the row under the years is the penalties listed. Notices and warning letters are on <a href="/numbers">the numbers page</a>.`, "EPA ECHO");
  // Inspections, and the water-permit ratio bar with a year selector.
  const iy = ey, irow = (y: string) => m.insp.find((x: any) => String(x.year) === y);
  const iPart = iy.map(y => (Number(y) === hiNow ? partial(m.insp.at(-1)?.last) ?? `through ${fmtDate(new Date())}` : undefined));
  const dRows = iy.map(y => { const r = m.dmr.find((x: any) => String(x.year) === y); return { year: y, ex: Number(r?.ex ?? 0), vals: Number(r?.vals ?? 0), partial: Number(y) === hiNow ? partial(m.dmr.at(-1)?.last) ?? "so far" : undefined }; }).filter(r => r.vals > 0);
  const dCk = Math.max(0, dRows.map(r => !r.partial).lastIndexOf(true));
  const inspections = `<div class="vizgrid"><div><h3>Inspections listed</h3>${stackChart({ years: iy, partial: iPart, label: "Inspections listed, by year", unit: "inspections", series: [{ label: "Inspections", cls: "s-insp", vals: iy.map(y => Number(irow(y)?.n ?? 0)) }] })}
    ${cap("insp", `Clean Air Act, Clean Water Act and hazardous-waste inspections by EPA or LDEQ.`, "EPA ECHO")}</div>
    ${dRows.length ? `<div><h3>Water-permit values above a limit</h3>${ratioBars("dmr", dRows, dCk)}${cap("dmr", `Each value a plant reported against a limit on its water permit; the dark part is the share ECHO marks above the limit.`, "EPA ECHO")}</div>` : ""}</div>`;
  return tabs("hx", [
    { id: "releases", label: "Releases", body: releases }, { id: "incidents", label: "Incidents", body: incidents },
    { id: "enforcement", label: "Enforcement", body: enforcement }, { id: "inspections", label: "Inspections", body: inspections }], { aria: "Record type" })
    + `<div class="cta"><a class="more" href="/numbers">Every measure, year by year</a></div>`;
}
export async function home() {
  const [ms, notable, parishes] = await Promise.all([db.measures(), db.feed({ notable: true, page: 1, limit: 5 }), db.scopeParishes()]);
  // Visual first (Hallmark redesign): the map of every reporting site is the hero's picture, beside the ZIP box.
  const hero = `<div class="hgrid"><div class="htext"><h1>Environmental records for ${parishes.length} Louisiana parishes</h1>
  <p>Chemical release, incident and enforcement records, each linked to its source.</p>
  <form class="zip" method="get" action="/near"><label for="hzip">See what's near you: enter a Louisiana ZIP code</label><div><input id="hzip" name="zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="70057" autocomplete="postal-code" required><button type="submit">Look up</button></div></form>
  <p class="pq">Or <a href="/parishes">browse the ${parishes.length} parishes</a>, or open a parish on the map.</p></div>
  <div class="hmap" id="map">${await mapFor(undefined, true)}</div></div>`;
  const body = `<style>${FEATURE_CSS}${BASICS_CSS}${HOMEVIZ_CSS}</style>
  ${panel({ kicker: "The basics", title: "The latest full year", body: homeBasics(ms) })}
  ${newsCard(badge("tri"))}
  ${panel({ id: "explore", kicker: "Year by year", title: "Explore the records", body: homeExplorer(ms as any) })}
  ${panel({ kicker: "Latest", title: "Recent larger records", sub: `Newest records above set size limits. <a href="/about#size">How the limits work</a>.`, body: feedList(notable.rows) + `<div class="cta"><a class="more" href="/records">Every record, newest first</a></div>` })}
  <section class="panel"><details class="deep"><summary>Four things to know when reading these records</summary>${THINGS_TO_KNOW}</details></section>
  ${panel({ kicker: "Go deeper", title: "Find what you're looking for", body: GO_DEEPER })}${BADGE_JS}`;
  return page({ title: `${SITE}: chemical release, incident and enforcement records ${PLACES}`, shortTitle: `${SITE}: Louisiana parish environmental records`, path: "/", hero, body,
    description: `Plain-language summaries of chemical release reports, incident reports and enforcement records from EPA and the National Response Center for ${COVERED}.` });
}
const GO_DEEPER = `<ul class="godeep">
  <li><a href="/parishes">My parish</a><span>What has been reported in each parish this site covers</span></li>
  <li><a href="/facilities">Facilities</a><span>Every plant that files chemical release reports, A to Z</span></li>
  <li><a href="/chemicals">Chemicals</a><span>What each chemical is, and where it was reported</span></li>
  <li><a href="/numbers">The numbers in detail</a><span>Every measure by year, and the largest reported changes</span></li>
  <li><a href="/records">All records</a><span>Search and filter every record on the site</span></li>
  <li><a href="/glossary">What the terms mean</a><span>Plain definitions of words used in these records</span></li></ul>`;

// ---------- the numbers in detail (the former home-page dashboard) ----------
export async function numbersPage() {
  const [tri, nrc0, echo, incW, incA, ms] = await Promise.all([db.triTrend(), db.nrcTrend(), db.echoTrend(), db.topIncreases(8, undefined, "water"), db.topIncreases(5, undefined, "air"), db.measures()]);
  const lo = Number(tri[0]?.year ?? 2020), hi = Number(tri.at(-1)?.year ?? lo);
  const nrc = nrc0.filter((r: any) => Number(r.year) > lo);
  const hiNow = new Date().getUTCFullYear(), nLo = Number(nrc[0]?.year ?? hiNow - 5);
  const triPts = airWater(tri, lo, hi);
  const nrcPts = yearSeries(nrc, "reports", nLo, hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined), true);
  const nrcBig = yearSeries(nrc, "notable", nLo, hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined), true);
  const ePts = yearSeries(echo, "formal", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined), true);
  const ePen = yearSeries(echo, "penalties", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined), true);
  const lastOf = (pts: Pt[]) => pts.filter(p => !p.note && p.v !== null).at(-1);
  const trioCells: Cell[] = [
    { id: "releases", kicker: "Toxics Release Inventory", title: "Pounds facilities reported releasing to air and water", pts: triPts, unit: "lb", fmt: n => `${short(n)} lb`, src: SRC_TRI,
      note: "Summed across all TRI-listed chemicals from every TRI form in ${COVERED}. Facilities' own reported figures, compiled by EPA; a total of pounds across different chemicals is not a measure of risk. Year-to-year changes can reflect production, estimation method or reporting." },
    { id: "spills", kicker: "National Response Center", title: "Incident reports made to the NRC", pts: nrcPts, unit: "reports", fmt: n => fmtNum(n), src: SRC_NRC,
      note: "Initial reports of possible oil and chemical incidents, made to the NRC (run by the U.S. Coast Guard). Not verified when published; some describe incidents with no release.",
      extra: lastOf(nrcBig) ? `<p class="note">${lastOf(nrcBig)!.x}: in ${fmtNum(lastOf(nrcBig)!.v)} reports the caller said 100+ gallons reached water.</p>` : "" },
    { id: "enforcement", kicker: "EPA ECHO", title: "Formal enforcement actions listed", pts: ePts, unit: "actions", fmt: n => fmtNum(n), src: SRC_ECHO,
      note: "Orders, consent agreements and penalty actions by EPA and LDEQ, as listed in ECHO. A listing is an agency action, not a court finding.",
      extra: lastOf(ePen) ? `<p class="note">Penalties listed, ${lastOf(ePen)!.x}: ${fmtMoney(lastOf(ePen)!.v)}.</p>` : "" },
  ];
  const body = `<div class="crumb"><a href="/">Home</a></div><h1>The numbers in detail</h1>
  <p class="lead">Every measure this site tracks for ${COVERED}, year by year, with its source and method. For a shorter summary, see the <a href="/">home page</a>.</p>
  ${trio(trioCells)}
  ${panel({ id: "measures", kicker: `All ${N_PARISHES_WORD} parishes`, title: "The records in numbers", sub: "The same measures appear on every parish page. Each comes from one government source, named above each group; this site only adds them up.", body: measuresTable(ms) })}
  ${panel({ kicker: `Toxics Release Inventory · ${hi}`, title: "Reported increases in releases to water", sub: `Facility and chemical pairs with the biggest rise in pounds reported released to water from ${hi - 1} to ${hi}, as the facilities reported them to EPA. Changes from year to year can reflect changes in a facility's production, estimation method or reporting, not only in releases. The small chart shows ${lo}–${hi}; a flat gray mark means no form that year.`, body: increaseList(incW, "water", lo) })}
  ${panel({ kicker: `Toxics Release Inventory · ${hi}`, title: "Reported increases in releases to air", sub: `Same method, for reported fugitive and stack air releases. Changes from year to year can reflect changes in a facility's production, estimation method or reporting, not only in releases.`, body: increaseList(incA, "air", lo) + `<div class="cta"><a class="more" href="/facilities">Facility directory</a></div>` })}`;
  return page({ title: "The numbers in detail: Louisiana parish environmental records by year", shortTitle: "The numbers in detail", path: "/numbers", body,
    description: `Year-by-year measures of reported chemical releases, NRC incident reports, enforcement, inspections and water-permit values for ${COVERED}, each with its government source.` });
}

// ---------- companies ----------
export async function facilities(_u: URL) {
  const list = await db.facilityDirectory();
  const body = `<h1>Facilities</h1>
  <section class="panel"><p class="lead">Every plant in ${COVERED} that has filed a yearly chemical release report with EPA. Open one to see what it reported, year by year, and any enforcement actions listed for it.</p>
  <p class="sub">The list is alphabetical on purpose: this site does not rank facilities. Pounds alone do not show how harmful a release was, and different chemicals cannot be fairly compared by weight. Each record links to the agency source for the full details.</p>
  <p class="note">${list.length} facilities in ${COVERED} that filed EPA Toxics Release Inventory forms in the years loaded on this site, in alphabetical order.</p>
  <table><thead><tr><th>Facility</th><th>Parish</th><th class="n">TRI reporting years</th><th class="n">Forms</th></tr></thead><tbody>
  ${list.map((r: any) => `<tr><td><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a><div class="note">${[town(r.city), r.parent_co ? `Parent company listed: ${softCase(r.parent_co)}` : ""].filter(Boolean).map(esc).join("; ")}</div></td><td>${esc(PARISH_LABEL(r.parish).replace(" Parish", ""))}</td><td class="n">${r.first_year === r.last_year ? r.first_year : `${r.first_year}–${r.last_year}`}</td><td class="n">${fmtNum(r.forms)}</td></tr>`).join("")}</tbody></table></section>`;
  return page({ title: "Facilities: reported chemical release data, Louisiana parishes", shortTitle: "Facilities: chemical release records", path: "/facilities", body, description: `Directory of facilities in ${COVERED} that filed EPA Toxics Release Inventory reports, with links to each facility's records.` });
}

// <title> for a facility page: the name people search for plus the town, which most searches include
// ("koch st james", "linde geismar plant"). The town is left out when the name already has it.
const norm = (x: string) => x.toLowerCase().replace(/\bsaint\b/g, "st").replace(/[^a-z0-9]+/g, " ").trim();
export function facilityTitle(name: string, twn: string): { title: string; short: string } {
  const loc = (n: string) => !twn ? "Louisiana" : norm(n).includes(norm(twn)) ? "LA" : `${twn}, LA`;
  const title = `${name} (${loc(name)}): chemical releases and enforcement`;
  // Shorter forms for the 60-character limit; legal suffixes (LLC, Inc, Corp...) go before any word of the name does.
  const bare = bareName(name);
  const forms = [...new Set([name, bare])];
  const short = [(n: string) => `${n} (${loc(n)}): releases and enforcement`, (n: string) => `${n} (${loc(n)}): EPA records`, (n: string) => `${n}, ${loc(n)}`]
    .flatMap(f => forms.map(f)).find(x => x.length <= 60)
    ?? (() => { const tail = twn ? `, ${twn}, LA` : ", Louisiana"; return clip(bare, 60 - tail.length) + tail; })();
  return { title, short };
}
// Other names the facility is listed under: older TRI names, its EPA ECHO name, and LDEQ site names. Each with its source.
function facilityNames(d: any, ldeq: { ais?: { name: string }[] }, shown: string): { name: string; src: string }[] {
  const seen = new Set([norm(shown)]); const out: { name: string; src: string }[] = [];
  const add = (n: string | null | undefined, src: string) => { const v = softCase(n || "").trim(); if (v && !seen.has(norm(v))) { seen.add(norm(v)); out.push({ name: v, src }); } };
  for (const r of d.names || []) add(r.n, `EPA TRI, ${r.lo === r.hi ? r.lo : `${r.lo}–${r.hi}`}`);
  add(d.echoFac?.name, "EPA ECHO");
  for (const a of ldeq?.ais || []) add(a.name, "LDEQ");
  return out.slice(0, 6);
}
// "In the last 12 months" box (Earn the Answer W15): what government records list for this facility recently, so a
// visitor who searched the plant's name sees at once whether anything was filed lately. Counts only; each list is below.
function lastYearBox(echo: any[], insp: any[], ldeq: { ais: any[]; docs: any[] }, pslug: string, hasFrs: boolean) {
  const since = new Date(Date.now() - 365 * 864e5);
  const recent = (d: any) => d && new Date(d) >= since;
  const e = echo.filter(a => recent(a.action_date)), ef = e.filter(a => a.kind === "formal").length;
  const ins = insp.filter(r => recent(r.insp_date));
  const docs = (ldeq.docs || []).filter((r: any) => recent(r.document_date));
  const atLeast = docs.length && docs.length === (ldeq.docs || []).length && docs.length >= 60 ? "at least " : "";
  const types = [...new Set(docs.map((r: any) => String(r.document_subtype || r.document_type || "").trim()).filter(Boolean))].slice(0, 4).map(t => softCase(t).toLowerCase());
  const newest = (xs: any[], k: string) => xs.length ? fmtDate(xs.map(x => new Date(x[k])).sort((a, b) => +b - +a)[0]) : "";
  const rows = [
    hasFrs ? `<li><b>${plural(e.length, "EPA ECHO enforcement listing", "EPA ECHO enforcement listings")}</b>${e.length ? ` (${plural(ef, "formal action", "formal actions")}, ${plural(e.length - ef, "notice", "notices")}; newest ${newest(e, "action_date")})` : ""}</li>` : "",
    hasFrs ? `<li><b>${plural(ins.length, "inspection", "inspections")}</b> listed in ECHO${ins.length ? ` (newest ${newest(ins, "insp_date")})` : ""}</li>` : "",
    ldeq.ais?.length ? `<li><b>${atLeast}${plural(docs.length, "LDEQ document", "LDEQ documents")}</b>${docs.length ? ` (${esc(types.join(", "))}; newest ${newest(docs, "document_date")})` : ""}</li>` : "",
  ].filter(Boolean);
  if (!rows.length) return "";
  return `<div class="lastyear"><h2>In the last 12 months</h2><p class="sub">Since ${fmtDate(since)}, government records list for this facility:</p><ul>${rows.join("")}</ul>
    <p class="note">Calls to the National Response Center are not tied to a facility in its data; see ${pslug ? `<a href="/records?source=nrc&amp;parish=${esc(pslug)}">recent reports for this parish</a>` : "the parish page"}. A listing records an agency step or a filing, not a finding.</p></div>`;
}
export async function facilityPage(trifd: string, reqPath: string, loaded?: Loaded): Promise<{ redirect?: string; html?: string } | null> {
  const d = await db.facility(trifd); if (!d) return null;
  const fm = await db.facilityMeasures(trifd, d.info.frs_id || null);
  const insp = d.info.frs_id ? await db.facilityInspections(d.info.frs_id) : [];
  const dmr = d.info.frs_id ? await db.facilityDmr(d.info.frs_id) : { ex: [], permits: [] };
  const ldeq = await db.facilityLdeqDocs(trifd);
  const i = d.info; const path = facilityPath(trifd, i.facility_name);
  if (path !== reqPath) return { redirect: path };
  const name = softCase(i.facility_name), twn = town(i.city), parish = PARISH_LABEL(i.parish), pslug = i.parish ? parishSlug(i.parish) : "";
  const lo = Number(d.range.lo), hi = Number(d.range.hi);
  const total = airWater(d.years, lo, hi);
  const chems = (d.chems as any[]);
  const echo = d.echo as any[];
  const formal = echo.filter(a => a.kind === "formal"), pen = formal.reduce((s, a) => s + (Number(a.penalty) || 0), 0);
  const chemRows = chems.slice(0, 12).map(c => { const h = c.hist as any[]; const last = h.at(-1);
    const pts = yearSeries(h.map(x => ({ year: x.year, v: x.air + x.water })), "v", lo, hi);
    return `<li><span class="n"></span><div class="what"><a class="c" href="${esc(recordPath("tri", last.doc, [softCase(i.facility_name), c.chemical, String(last.year)]))}" title="${esc(c.chemical)}">${esc(chemShort(c.chemical))}</a>
      <div class="f">${last.year}: ${fmtNum(last.air, 0)} to air, ${fmtNum(last.water, 0)} to water${(c.unit || "").toLowerCase().startsWith("gram") ? " (grams)" : ""}</div></div>
      <div class="num"><b>${fmtNum(last.air + last.water, 0)} ${(c.unit || "").toLowerCase().startsWith("gram") ? "g" : "lb"}</b><span>air + water, ${last.year}</span></div><div class="sp">${spark(pts, c.chemical)}</div></li>`; }).join("");
  const lastYr = total.filter(p => p.v !== null).at(-1), nChem = chems.filter(c => !(c.unit || "").toLowerCase().startsWith("gram") && Number((c.hist as any[]).at(-1)?.year) === Number(lastYr?.x)).length;
  const notices = echo.length - formal.length;
  const inShort = `<div class="inshort">
    <p>${esc(name)} is a facility in ${twn ? esc(twn) + ", " : ""}${esc(PARISH_LABEL(i.parish))}, Louisiana, that files yearly chemical release reports with EPA.${i.parent_co ? ` The parent company named in those reports is ${esc(softCase(i.parent_co))}.` : ""}</p>
    ${lastYr ? `<p>For ${lastYr.x}, the facility reported releasing <b>${lb(lastYr.v)}</b> of ${plural(nChem, "chemical", "chemicals")} into the air and water. These are its own figures; EPA publishes them but does not measure them.</p>` : ""}
    ${i.frs_id ? `<p>${echo.length ? `EPA's enforcement database lists <b>${plural(formal.length, "formal enforcement action", "formal enforcement actions")}</b>${formal.length ? ` (${pen > 0 ? `${fmtMoney(pen)} in penalties` : "no penalties"} listed)` : ""} and ${plural(notices, "notice", "notices")} for this facility in the years loaded here.` : `EPA's enforcement database lists no enforcement actions for this facility in the years loaded here.`} An enforcement listing is an agency step, not a court ruling.</p>` : ""}
    <p class="note">Below: the yearly chart, each chemical it reported, and every listing, each linked to its source.</p></div>`;
  const aka = facilityNames(d, ldeq as any, name);
  const street = softCase(d.echoFac?.street || ""); // street address as EPA ECHO lists it (TRI files have none here)
  const body = `<style>${BASICS_CSS}</style><div class="crumb"><a href="/facilities">Facilities</a> › ${pslug ? `<a href="/parishes/${pslug}">${esc(parish)}</a>` : esc(parish)}</div>
  <h1>${esc(name)}</h1>
  <p class="where">${street ? `${esc(street)}, ` : ""}${twn ? `${esc(twn)}, ` : ""}${esc(parish)}, Louisiana${i.parent_co ? `. Parent company listed: ${esc(softCase(i.parent_co))}` : ""}${i.sector ? `. Industry (TRI): ${esc(i.sector)}` : ""}</p>
  ${aka.length ? `<p class="note aka">Also listed in government records as: ${aka.map(a => `${esc(a.name)} <span class="src">(${esc(a.src)})</span>`).join("; ")}</p>` : ""}${lastYearBox(echo, insp as any[], ldeq as any, pslug, !!i.frs_id)}${inShort}
  ${chartPanel({ kicker: "Toxics Release Inventory", title: "Reported releases to air and water, by year", sub: "All chemicals reported in pounds, summed (chemicals reported in grams are not included). A dash means no TRI forms that year. These are the facility's own reported figures, compiled by EPA; changes can reflect production, estimation method or reporting.", pts: total, unit: "lb", side: [...compare(total, n => lb(n), "Reported"), { k: "Enforcement listings in ECHO", v: `${formal.length} formal`, d: `${echo.length - formal.length} notice${echo.length - formal.length === 1 ? "" : "s"}; ${fmtMoney(pen)} in penalties listed` }] })}
  ${panel({ id: "measures", kicker: "Year by year", title: "Every measure for this facility, in charts", sub: `The same measures as on <a href="/numbers#measures">the numbers in detail</a>, for this facility's TRI forms${i.frs_id ? " and its ECHO listings (FRS ID " + esc(i.frs_id) + ")" : ""}.`, body: measuresTable({ tri: fm.tri, nrc: [], echo: fm.echo, insp: fm.insp, dmr: fm.dmr }, { facility: true, hasEcho: !!i.frs_id, hasDmr: fm.hasDmr }) })}
  ${panel({ kicker: "By chemical", title: "Chemicals this facility reported", sub: `Largest first, by air and water releases over ${lo}–${hi}. The small chart shows each year; a flat gray mark means no form that year.`, body: `<ol class="rlist">${chemRows}</ol>${chems.length > 12 ? `<details class="tv"><summary>All ${chems.length} chemicals</summary><ul>${chems.slice(12).map(c => { const l = (c.hist as any[]).at(-1); return `<li><a href="${esc(recordPath("tri", l.doc, [softCase(i.facility_name), c.chemical, String(l.year)]))}">${esc(c.chemical)}</a></li>`; }).join("")}</ul></details>` : ""}` })}
  ${panel({ kicker: "EPA ECHO", title: "Enforcement listings in EPA ECHO", sub: `ECHO lists dates, laws, agencies and penalties, not the documents themselves. A listing records an agency action; it is not by itself a finding that a law was violated.${i.frs_id ? ` <a href="https://echo.epa.gov/detailed-facility-report?fid=${esc(i.frs_id)}" rel="nofollow">Open the ECHO facility report</a>.` : ""}`,
    body: echo.length ? `<table><thead><tr><th>Date</th><th>Action (as listed)</th><th>Law</th><th>Agency</th><th class="n">Penalty</th></tr></thead><tbody>${echo.map(a => `<tr><td>${fmtDate(a.action_date)}</td><td><a href="${esc(recordPath("echo", a.id, [softCase(a.name), a.action_type, isoDate(a.action_date)]))}">${esc(softCase(a.action_type) || (a.kind === "formal" ? "Formal action" : "Notice"))}</a></td><td>${esc(a.statute || "")}</td><td>${esc(a.lead_agency || "")}</td><td class="n">${a.kind === "formal" ? (Number(a.penalty) > 0 ? fmtMoney(a.penalty) : "none listed") : ""}</td></tr>`).join("")}</tbody></table>` : `<p>No ECHO enforcement records are linked to this facility's TRI ID on this site.</p>` })}
  ${i.frs_id ? inspPanel(insp as any[], i.frs_id) + dmrPanel(dmr as any) : ""}${ldeqPanel(ldeq as any, trifd)}
  <section class="panel">${TRI_CONTEXT}<p class="note">Sources: EPA Toxics Release Inventory Basic Data Files for Louisiana (reporting years ${lo}–${hi})${loaded?.tri ? `, last loaded on this site ${fmtDate(loaded.tri)}` : ""}; EPA ECHO${loaded?.echo ? `, last loaded ${fmtDate(loaded.echo)}` : ""}. <a href="/about#interpret">How to interpret this information</a>.</p></section>`;
  const t = facilityTitle(name, twn);
  const desc = `${name}${twn ? ` in ${twn}` : ""}, ${parish}, Louisiana: ${lastYr ? `${lb(lastYr.v)} of chemical releases to air and water reported to EPA for ${lastYr.x} (facility-reported), ` : ""}yearly TRI data ${lo}–${hi}${i.frs_id ? `, ${plural(echo.length, "EPA ECHO enforcement listing", "EPA ECHO enforcement listings")}` : ""}, and links to each source.`;
  const jsonld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Facilities", item: BASE + "/facilities" },
      ...(pslug ? [{ "@type": "ListItem", position: 2, name: parish, item: `${BASE}/parishes/${pslug}` }] : []),
      { "@type": "ListItem", position: pslug ? 3 : 2, name, item: BASE + path }] },
    { "@context": "https://schema.org", "@type": "WebPage", name: t.title, url: BASE + path, description: desc, inLanguage: "en-US",
      isPartOf: { "@type": "WebSite", name: SITE, url: BASE + "/" },
      about: { "@type": "Place", name, ...(aka.length ? { alternateName: aka.map(a => a.name) } : {}),
        address: { "@type": "PostalAddress", ...(street ? { streetAddress: street } : {}), ...(twn ? { addressLocality: twn } : {}), addressRegion: "LA", addressCountry: "US" },
        ...(i.lat && i.lon ? { geo: { "@type": "GeoCoordinates", latitude: Number(Number(i.lat).toFixed(4)), longitude: Number(Number(i.lon).toFixed(4)) } } : {}) } },
    // The page's tables are a small dataset compiled from EPA records; the source datasets are named in isBasedOn.
    { "@context": "https://schema.org", "@type": "Dataset", name: `${name}${twn ? `, ${twn}, LA` : ""}: chemical releases reported to EPA${i.frs_id ? " and enforcement listings" : ""}, ${lo}–${hi}`,
      description: `Yearly chemical releases that ${name}${twn ? ` in ${twn}` : ""}, ${parish}, Louisiana, reported to the EPA Toxics Release Inventory for ${lo}–${hi}, by chemical, in the facility's own figures${i.frs_id ? `, with enforcement actions, inspections and permit-limit reports listed for the facility in EPA ECHO` : ""}. Compiled from public government records; each record links to its source.`,
      url: BASE + path, temporalCoverage: `${lo}/${i.frs_id ? new Date().getUTCFullYear() : hi}`, isAccessibleForFree: true, inLanguage: "en-US",
      spatialCoverage: { "@type": "Place", name: `${name}${twn ? `, ${twn}` : ""}, ${parish}, Louisiana`, ...(i.lat && i.lon ? { geo: { "@type": "GeoCoordinates", latitude: Number(Number(i.lat).toFixed(4)), longitude: Number(Number(i.lon).toFixed(4)) } } : {}) },
      variableMeasured: ["Chemical releases to air reported to EPA TRI (pounds)", "Chemical releases to water reported to EPA TRI (pounds)", ...(i.frs_id ? ["Enforcement actions listed in EPA ECHO", "Inspections listed in EPA ECHO"] : [])],
      keywords: [name, ...aka.map(a => a.name), twn, parish, "Toxics Release Inventory", ...(i.frs_id ? ["EPA ECHO"] : [])].filter(Boolean),
      isBasedOn: SOURCE_DATASETS.slice(0, i.frs_id ? 2 : 1), creator: { "@type": "Organization", name: SITE, url: BASE + "/" } },
  ];
  return { html: page({ title: t.title, shortTitle: t.short, path, body, description: desc, jsonld }) };
}

// ---------- ECHO sites (no TRI reports) ----------
// Title for a site page: its name and town, then what the page holds. Drinking water systems (ECHO lists only the
// Safe Drinking Water Act program for them) say so, because that is how people look them up.
export function siteTitle(name: string, twn: string, programs: string | null): { title: string; short: string } {
  const loc = !twn ? "Louisiana" : norm(name).includes(norm(twn)) ? "LA" : `${twn}, LA`;
  const water = isWaterSystem(programs, name);
  const what = water ? "drinking water compliance records" : "EPA enforcement and inspection records";
  const title = `${name} (${loc}): ${what}`;
  const forms = [...new Set([name, bareName(name)])];
  const short = [(n: string) => `${n} (${loc}): ${water ? "drinking water records" : "EPA enforcement records"}`, (n: string) => `${n} (${loc}): EPA records`, (n: string) => `${n}, ${loc}`]
    .flatMap(f => forms.map(f)).find(x => x.length <= 60) ?? clip(bareName(name), 60 - loc.length - 2) + `, ${loc}`;
  return { title, short };
}
// A public water system: ECHO lists only the Safe Drinking Water Act program, or lists it and the name says water
// system (many also hold a Clean Water Act permit for their plant's discharge).
const isWaterSystem = (programs: string | null, name = "") => { const p = (programs || "").split("/").filter(Boolean);
  return p.includes("SDWA") && (p.length === 1 || /\bwater (system|works|district)\b|\bwater(works)?\b.*\b(dist|district|corp|association|assn)\b/i.test(name)); };
const PROGRAM_NAME: Record<string, string> = { CAA: "Clean Air Act", CWA: "Clean Water Act", RCRA: "hazardous waste (RCRA)", SDWA: "Safe Drinking Water Act", TRI: "Toxics Release Inventory" };
export async function sitePage(id: string, reqPath: string, loaded?: Loaded): Promise<{ redirect?: string; html?: string } | null> {
  const d = await db.site(id); if (!d) return null;
  if (d.tri) return { redirect: facilityPath(d.tri.trifd, d.tri.n) }; // files TRI reports: its facility page has everything
  if (!d.actions.length) return null; // only places with ECHO enforcement listings get a page
  const f = d.f; const path = sitePath(id, f.name);
  if (path !== reqPath) return { redirect: path };
  const [insp, dmr] = await Promise.all([db.facilityInspections(id), db.facilityDmr(id)]);
  const name = softCase(f.name), twn = town(f.city), parish = PARISH_LABEL(f.parish), pslug = f.parish ? parishSlug(f.parish) : "";
  const acts = d.actions as any[]; const formal = acts.filter(a => a.kind === "formal"), pen = formal.reduce((s, a) => s + (Number(a.penalty) || 0), 0);
  const years = acts.map(a => a.action_date ? new Date(a.action_date).getUTCFullYear() : null).filter(Boolean) as number[];
  const since = years.length ? Math.min(...years) : null;
  const progs = (f.programs || "").split("/").filter(Boolean);
  const water = isWaterSystem(f.programs, f.name || "");
  const street = softCase(f.street);
  const where = [street, twn, parish].filter(Boolean).join(", ");
  const inShort = `<div class="inshort">
    <p>${esc(name)} is ${water ? "a public water system" : "a site"} in ${twn ? esc(twn) + ", " : ""}${esc(parish)}, Louisiana${progs.length ? `, listed in EPA's ECHO database under the ${esc(progs.map(p => PROGRAM_NAME[p] || p).join(", "))} program${progs.length > 1 ? "s" : ""}` : ""}. It does not file yearly chemical release reports (TRI) with EPA.</p>
    <p>ECHO lists <b>${plural(formal.length, "formal enforcement action", "formal enforcement actions")}</b>${formal.length ? ` (${pen > 0 ? `${fmtMoney(pen)} in penalties` : "no penalties"} listed)` : ""} and ${plural(acts.length - formal.length, "notice", "notices")} for this site${since ? ` since ${since}` : ""}${insp.length ? `, and ${plural(insp.length, "inspection", "inspections")}` : ""}. An enforcement listing is an agency step, not a court ruling.</p></div>`;
  const table = `<table><thead><tr><th>Date</th><th>Action (as listed)</th><th>Law</th><th>Agency</th><th class="n">Penalty</th></tr></thead><tbody>${acts.map(a => `<tr><td>${fmtDate(a.action_date)}</td><td><a href="${esc(recPath("echo", a.id, [name, a.action_type, isoDate(a.action_date)]))}">${esc(softCase(a.action_type) || (a.kind === "formal" ? "Formal action" : "Notice"))}</a></td><td>${esc(a.statute || "")}</td><td>${esc(a.lead_agency || "")}</td><td class="n">${a.kind === "formal" ? (Number(a.penalty) > 0 ? fmtMoney(a.penalty) : "none listed") : ""}</td></tr>`).join("")}</tbody></table>`;
  const body = `<div class="crumb"><a href="/parishes">Parishes</a> › ${pslug ? `<a href="/parishes/${pslug}">${esc(parish)}</a>` : esc(parish)}</div>
  <h1>${esc(name)}</h1>
  <p class="where">${esc(where)}, Louisiana</p>${inShort}
  ${panel({ kicker: "EPA ECHO", title: "Enforcement listings in EPA ECHO", sub: `Newest first. ECHO lists dates, laws, agencies and penalties, not the documents themselves. A listing records an agency action; it is not by itself a finding that a law was violated. <a href="https://echo.epa.gov/detailed-facility-report?fid=${esc(id)}" rel="nofollow">Open the ECHO facility report</a>.`, body: table })}
  ${insp.length ? inspPanel(insp as any[], id) : ""}${dmrPanel(dmr as any)}
  <section class="panel"><h2>What these records do not show</h2><div class="box"><p>ECHO does not include the enforcement documents or say what each action was about. For state-led actions the document is generally filed in <a href="https://edms.deq.louisiana.gov/" rel="nofollow">LDEQ's document system</a> under the site.${water ? ` For a drinking water system, the system's yearly water quality report (Consumer Confidence Report) and the Louisiana Department of Health describe its water.` : ""} A record appearing here does not, by itself, establish that a law was violated or that anyone was harmed.</p></div>
  <p class="note">Source: EPA ECHO (registry ID ${esc(id)})${loaded?.echo ? `, last loaded on this site ${fmtDate(loaded.echo)}` : ""}. <a href="/about#interpret">How to interpret this information</a>.</p></section>`;
  const t = siteTitle(name, twn, f.programs);
  const desc = `${name}${twn ? ` in ${twn}` : ""}, ${parish}, Louisiana: ${plural(acts.length, "enforcement listing", "enforcement listings")} in EPA ECHO${since ? ` since ${since}` : ""}${formal.length ? ` (${plural(formal.length, "formal action", "formal actions")}, ${pen > 0 ? `${fmtMoney(pen)} in penalties listed` : "no penalties listed"})` : ""}${insp.length ? `, ${plural(insp.length, "inspection", "inspections")}` : ""}, each linked to its source.`;
  const geo = f.lat && f.lon ? { geo: { "@type": "GeoCoordinates", latitude: Number(Number(f.lat).toFixed(4)), longitude: Number(Number(f.lon).toFixed(4)) } } : {};
  const jsonld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Parishes", item: BASE + "/parishes" },
      ...(pslug ? [{ "@type": "ListItem", position: 2, name: parish, item: `${BASE}/parishes/${pslug}` }] : []),
      { "@type": "ListItem", position: pslug ? 3 : 2, name, item: BASE + path }] },
    { "@context": "https://schema.org", "@type": "WebPage", name: t.title, url: BASE + path, description: desc, inLanguage: "en-US", isPartOf: { "@type": "WebSite", name: SITE, url: BASE + "/" },
      about: { "@type": "Place", name, address: { "@type": "PostalAddress", ...(street ? { streetAddress: street } : {}), ...(twn ? { addressLocality: twn } : {}), addressRegion: "LA", addressCountry: "US" }, ...geo } },
  ];
  return { html: page({ title: t.title, shortTitle: t.short, path, body, description: desc, jsonld }) };
}

// ---------- parish ----------
// Title, description, heading, intro and structured data for a parish page. People search "[parish] pollution" and
// "[parish] chemical plants", so those words lead; every figure is a source's own and says whose it is.
export function parishTitle(name: string): { title: string; short: string } {
  const title = `${name}, Louisiana: chemical plants and pollution records`;
  const short = [`${name} chemical plants and pollution records`, `${name}: chemical plants, pollution records`, `${name} plants and pollution records`, `${name} pollution records`].find(x => x.length <= 60) ?? clip(name, 60);
  return { title, short };
}
function parishHead(parish: string, top: any[], ms: { tri: any[]; echo: any[] }) {
  const name = PARISH_LABEL(parish), slug = parishSlug(parish), path = `/parishes/${slug}`;
  const tri = ms.tri as any[]; const lo = Number(tri[0]?.year ?? 0), hi = Number(tri.at(-1)?.year ?? 0);
  const latest = top.filter((r: any) => Number(r.last_year) === hi);
  const last = tri.at(-1), aw = last ? (Number(last.air) || 0) + (Number(last.water) || 0) : 0;
  // Towns with the most reporting plants first (a count of plants, not a ranking of plants), alphabetical within a tie.
  const tc = new Map<string, number>(); for (const r of latest) { const t = town(r.city); if (t) tc.set(t, (tc.get(t) || 0) + 1); }
  const towns = [...tc].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
  const townList = (ts: string[]) => ts.length <= 1 ? ts.join("") : `${ts.slice(0, -1).join(", ")}${ts.length > 2 ? "," : ""} and ${ts.at(-1)}`;
  const tShown = towns.slice(0, 8);
  const formal = (ms.echo as any[]).reduce((a, r) => a + (Number(r.formal) || 0), 0), eLo = Number(ms.echo[0]?.year ?? 0);
  const t = parishTitle(name);
  const lead = hi ? `<p class="lead">For ${hi}, ${plural(latest.length, "plant", "plants")} in ${esc(name)}${tShown.length ? `, in ${esc(townList(tShown.length < towns.length ? [...tShown, "other towns"] : tShown))},` : ""} filed yearly chemical release reports with EPA${aw ? `, ${latest.length === 1 ? "" : "together "}reporting <b>${lb(aw)}</b> released to the air and water` : ""}. ${latest.length === 1 ? "Those are the plant's own figures" : "Those are the plants' own figures"}, published in EPA's Toxics Release Inventory.${top.length > latest.length ? ` ${plural(top.length, "plant has", "plants have")} filed at least once since ${lo}.` : ""}</p>
    <p class="lead">This page puts the public pollution records for the parish in one place: what each plant reported releasing, calls to the National Response Center about possible oil or chemical releases, and enforcement actions listed by EPA and the state, each linked to its government source.</p>`
    : `<p class="lead">Public pollution records for ${esc(name)}: chemical release reports filed with EPA, calls to the National Response Center about possible oil or chemical releases, and enforcement actions listed by EPA and the state, each linked to its government source.</p>`;
  const desc = hi ? `${name}, Louisiana: ${plural(latest.length, "plant", "plants")} filed EPA chemical release reports for ${hi}${aw ? `, reporting ${lb(aw)} to air and water (their own figures)` : ""}. Plant list, yearly pollution records${formal ? ` and ${plural(formal, "enforcement action", "enforcement actions")} listed since ${eLo}` : ""}, with sources.`
    : `Chemical release reports, National Response Center reports and enforcement listings for ${name}, Louisiana, from government sources.`;
  const area = { "@type": "AdministrativeArea", name: `${name}, Louisiana`, containedInPlace: { "@type": "State", name: "Louisiana" } };
  const jsonld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Parishes", item: BASE + "/parishes" }, { "@type": "ListItem", position: 2, name, item: BASE + path }] },
    { "@context": "https://schema.org", "@type": "WebPage", name: t.title, url: BASE + path, description: desc, inLanguage: "en-US", isPartOf: { "@type": "WebSite", name: SITE, url: BASE + "/" }, about: area,
      ...(top.length ? { mentions: top.slice(0, 60).map((r: any) => ({ "@type": "Place", name: softCase(r.facility_name), url: BASE + facilityPath(r.trifd, r.facility_name) })) } : {}) },
    ...(hi ? [{ "@context": "https://schema.org", "@type": "Dataset", name: `${name}, Louisiana: reported chemical releases, incident reports and enforcement listings, ${lo}–${hi}`,
      description: `Yearly totals for ${name}, Louisiana, compiled from public government records: chemical releases reported by facilities to the EPA Toxics Release Inventory (facility-reported figures), initial reports to the National Response Center, and enforcement actions listed in EPA ECHO. Each record links to its source.`,
      url: BASE + path, temporalCoverage: `${lo}/${new Date().getUTCFullYear()}`, spatialCoverage: area, isAccessibleForFree: true, inLanguage: "en-US",
      variableMeasured: ["Chemical releases to air reported to EPA TRI (pounds)", "Chemical releases to water reported to EPA TRI (pounds)", "Reports to the National Response Center", "Formal enforcement actions listed in EPA ECHO"],
      isBasedOn: SOURCE_DATASETS, creator: { "@type": "Organization", name: SITE, url: BASE + "/" } }] : []),
  ];
  return { title: t.title, short: t.short, desc, lead, jsonld, h1: `${esc(name)}: chemical plants and pollution records` };
}
// The government datasets the site's figures come from, for Dataset structured data.
const SOURCE_DATASETS = [SRC_LD.tri, SRC_LD.echo, SRC_LD.nrc];

export async function parishPage(parish: string) {
  const [top, ms] = await Promise.all([db.facilityDirectory(parish), db.measures(parish)]);
  return { overview: await parishOverview(parish, { top, ms }), ...parishHead(parish, top as any[], ms as any) };
}
export async function parishOverview(parish: string, pre?: { top: any; ms: any }) {
  const [tri, inc, top, ms, sites] = await Promise.all([db.triTrend(parish), db.topIncreases(5, parish, "water"), pre?.top ?? db.facilityDirectory(parish), pre?.ms ?? db.measures(parish), db.parishSites(parish)]);
  const lo = Number(tri[0]?.year ?? 2020), hi = Number(tri.at(-1)?.year ?? lo);
  const name = PARISH_LABEL(parish), slug = parishSlug(parish);
  const b = areaBasics(ms, name, { tri: ["#facilities", "See the facilities"], nrc: [`/records?source=nrc&parish=${slug}`, "See the reports"], echo: [`/records?source=echo&parish=${slug}`, "See the actions"] });
  return `<style>${BASICS_CSS}</style>
  ${panel({ kicker: "The basics", title: `${name} in three numbers`, body: (b.length ? basics(b) + BASICS_HOW : `<p>No reports from these sources are recorded for this parish in the years loaded here.</p>`) + `<p class="note">Before reading: release figures are the facilities' own reports; calls to the National Response Center are unchecked first reports; an enforcement action is not a court ruling. <a href="/about#interpret">More on reading these records</a>.</p>` })}
  ${panel({ id: "map", kicker: "Where", title: `Where the facilities are in ${name}`, sub: `Each dot is a plant that files chemical release reports. Click a dot for its records, or a neighboring parish to move there.`, body: await mapFor(parish) })}
  ${panel({ id: "measures", kicker: "Year by year", title: `Every measure for ${name}, in charts`, sub: `The same measures as on <a href="/numbers#measures">the numbers in detail</a>, for ${esc(name)} only.`, body: measuresTable(ms) })}
  ${top.length ? panel({ id: "facilities", kicker: "Facilities", title: `Plants in ${name} that file chemical release reports`, sub: "In alphabetical order, with the years they filed. This is a directory, not a ranking. Open one to see what it reported.", body: `<ul class="cols2">${top.map((r: any) => `<li><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a> <span class="note">${r.city ? esc(town(r.city)) + ", " : ""}${r.first_year === r.last_year ? r.first_year : `${r.first_year}–${r.last_year}`}</span></li>`).join("")}</ul>` }) : ""}
  ${sites.length ? panel({ id: "sites", kicker: "EPA ECHO", title: `Other places in ${name} with EPA enforcement listings`, sub: "Water systems, plants and businesses that do not file chemical release reports but have enforcement actions or notices listed in EPA's ECHO database. Alphabetical; a listing is an agency step, not a court ruling.", body: `<ul class="cols2">${sites.map((r: any) => `<li><a href="${esc(sitePath(r.registry_id, r.name))}">${esc(softCase(r.name))}</a> <span class="note">${r.city ? esc(town(r.city)) + ", " : ""}${plural(Number(r.n), "listing", "listings")}</span></li>`).join("")}</ul>` }) : ""}
  ${inc.length ? panel({ kicker: `Toxics Release Inventory · ${hi}`, title: `Reported increases in releases to water, ${hi - 1} to ${hi}`, sub: `As reported by the facilities. Changes from year to year can reflect changes in a facility's production, estimation method or reporting, not only in releases.`, body: increaseList(inc, "water", lo) }) : ""}`;
}
