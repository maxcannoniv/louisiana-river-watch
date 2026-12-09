// Big-picture pages: home, companies, facility, parish overview. Every figure is computed from the stored records,
// with the method stated beside it. Words stay neutral: "reported", "listed", never judgment.
import { BASELINE_YEAR } from "../baseline.ts";
import * as db from "./db.ts";
import { page, feedList, recordPath, SITE, TRI_CONTEXT, clip, type Loaded } from "./render.ts";
import { columns, spark, meter, type Pt } from "./charts.ts";
import { riverMap, type MapPt } from "./map.ts";
import { recordPath as recPath } from "./render.ts";
import { term, whatIs } from "./explain.ts";
import { dowFeature, FEATURE_CSS } from "./topics.ts";
import { esc, softCase, PARISH_LABEL, slugify, fmtDate, fmtNum, fmtMoney, isoDate } from "./format.ts";

// Short display name for long TRI chemical names, e.g. "Nitrate compounds (water dissociable; ...)" -> "Nitrate compounds". Full name stays on the record page.
const chemShort = (c: string) => (c.length > 40 ? c.replace(/\s*\(.*\)\s*$/, "") : c);
const lb = (n: any) => `${fmtNum(Math.round(Number(n) || 0), 0)} lb`;
const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")} million` : Math.round(n).toLocaleString("en-US"));
export const facilityPath = (trifd: string, name: string) => `/facilities/${trifd}-${slugify(softCase(name))}`;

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
const sparkYears = (pts: Pt[]) => (pts.length > 1 ? ` · small bars: ${pts[0].x}–${pts.at(-1)!.x}` : "");
const panel = (o: { id?: string; kicker?: string; title: string; sub?: string; body: string }) =>
  `<section class="panel"${o.id ? ` id="${o.id}"` : ""}>${o.kicker ? `<div class="kicker">${esc(o.kicker)}</div>` : ""}<h2>${esc(o.title)}</h2>${o.sub ? `<p class="sub">${o.sub}</p>` : ""}${o.body}</section>`;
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
        <div class="f"><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a> · ${esc(PARISH_LABEL(r.parish).replace(" Parish", ""))}</div></div>
      <div class="num"><b>${lb(r[medium])}</b><span>to ${medium} in ${r.year} · ${esc(prev)}</span></div>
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
      ${a ? `<div class="big">${r.fmt(a.v!)}</div><div class="yr">in ${a.x}${b && b.v !== null ? ` · ${b.x}: ${r.fmt(b.v)}` : ""}</div>` : `<div class="big">–</div><div class="yr">no full year in the data</div>`}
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
const QUESTIONS = (y: number) => `<ul class="qs">
  <li><a href="/parishes">What has been reported in my parish?</a></li>
  <li><a href="/chemicals">Which chemicals do facilities here report releasing?</a></li>
  <li><a href="/facilities">Which facilities file chemical release reports?</a></li>
  <li><a href="/records?source=echo">Which enforcement actions are listed, and for whom?</a></li>
  <li><a href="/records?source=nrc&amp;year=${y}">What incidents were reported to the NRC in ${y}?</a></li>
  <li><a href="/glossary">What do the terms in these records mean?</a></li></ul>`;

// Three charts side by side at the top of a page (small multiples of the three record types). Each carries its own
// latest-year figure, the change from the year before (arithmetic only), its caveat and its source.
type Cell = { id: string; kicker: string; title: string; pts: Pt[]; unit: string; fmt: (n: number) => string; note: string; src: string; extra?: string };
function trio(cells: Cell[]) {
  return `<section class="trio">${cells.map(c => { const f = c.pts.filter(p => p.v !== null && !p.note), a = f.at(-1), b = f.at(-2);
    const ch = a && b && b.v ? Math.round(((a.v! - b.v) / b.v) * 100) : null;
    return `<div class="cell" id="${c.id}"><div class="kicker">${esc(c.kicker)}</div><h2>${esc(c.title)}</h2>
    ${a ? `<p class="hl"><b>${c.fmt(a.v!)}</b> in ${a.x}${ch !== null ? `<span>${ch >= 0 ? "+" : "−"}${Math.abs(ch)}% from ${b!.x} (${c.fmt(b!.v!)})</span>` : ""}</p>` : ""}
    ${columns(c.pts, { title: c.title, unit: c.unit, compact: true, source: c.src, how: "" })}<p class="note">${c.note}</p>${c.extra || ""}</div>`; }).join("")}</section>
  <p class="how trio-how">How to read these charts: each bar is one year, and the number above it is that year's total. Bars start at zero, and each chart has its own scale. A lighter bar is a year still in progress, labeled with the last date in the data. "Show as table" lists every value.</p>`;
}
const SRC_TRI = SRC["Toxics Release Inventory"], SRC_NRC = SRC["National Response Center"], SRC_ECHO = SRC["EPA ECHO"];
async function mapFor(parish?: string) {
  const y = new Date().getUTCFullYear() - 1; const { fac, nrc } = await db.mapPoints(y, parish);
  const pts: MapPt[] = [...fac.map((f: any) => ({ lat: Number(f.lat), lon: Number(f.lon), kind: "fac" as const, label: softCase(f.facility_name), href: facilityPath(f.trifd, f.facility_name) })),
    ...nrc.map((r: any) => ({ lat: Number(r.lat), lon: Number(r.lon), kind: "nrc" as const, label: `NRC report ${r.seqnos}, ${fmtDate(r.incident_at)}${r.nearest_city ? `, near ${softCase(r.nearest_city)}` : ""}`, href: recPath("nrc", r.seqnos, [r.incident_type, r.nearest_city, isoDate(r.incident_at)]) }))];
  return riverMap({ parish, points: pts, nrcYear: String(y), id: parish ? "mp" : "mh" });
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

// ---------- home ----------
export async function home() {
  const [tri, nrc0, echo, incW, incA, notable, ms] = await Promise.all([db.triTrend(), db.nrcTrend(), db.echoTrend(), db.topIncreases(8, undefined, "water"), db.topIncreases(5, undefined, "air"), db.feed({ notable: true, page: 1, limit: 8 }), db.measures()]);
  const lo = Number(tri[0]?.year ?? 2020), hi = Number(tri.at(-1)?.year ?? lo), tLast = tri.at(-1);
  const nrc = nrc0.filter((r: any) => Number(r.year) > lo);
  const hiNow = new Date().getUTCFullYear(), nLo = Number(nrc[0]?.year ?? hiNow - 5);
  const nFull = [...nrc].reverse().find((r: any) => !partial(r.last)) || nrc.at(-1);
  const eFull = [...echo].reverse().find((r: any) => !partial(r.last)) || echo.at(-1);
  const triPts = airWater(tri, lo, hi);
  const nrcPts = yearSeries(nrc, "reports", nLo, hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined), true);
  const nrcBig = yearSeries(nrc, "notable", nLo, hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined), true);
  const ePts = yearSeries(echo, "formal", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined), true);
  const ePen = yearSeries(echo, "penalties", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined), true);

  const hero = `<h1>What the government records show along the lower Mississippi</h1>
  <p>Chemical release reports, incident reports and enforcement records for the eleven parishes from Baton Rouge to the Gulf, as filed with EPA, LDEQ and the National Response Center. Every record links to its source.</p>`;
  const trioCells: Cell[] = [
    { id: "releases", kicker: "Toxics Release Inventory", title: "Pounds facilities reported releasing to air and water", pts: triPts, unit: "lb", fmt: n => `${short(n)} lb`, src: SRC_TRI,
      note: "Summed across all TRI-listed chemicals from every TRI form in the eleven river parishes. Facilities' own reported figures, compiled by EPA; a total of pounds across different chemicals is not a measure of risk. Year-to-year changes can reflect production, estimation method or reporting." },
    { id: "spills", kicker: "National Response Center", title: "Incident reports made to the NRC", pts: nrcPts, unit: "reports", fmt: n => fmtNum(n), src: SRC_NRC,
      note: "Initial reports of possible oil and chemical incidents, made to the NRC (run by the U.S. Coast Guard). Not verified when published; some describe incidents with no release.",
      extra: nrcBig.filter(p => !p.note && p.v !== null).at(-1) ? `<p class="note">${nrcBig.filter(p => !p.note && p.v !== null).at(-1)!.x}: in ${fmtNum(nrcBig.filter(p => !p.note && p.v !== null).at(-1)!.v)} reports the caller said 100+ gallons reached water.</p>` : "" },
    { id: "enforcement", kicker: "EPA ECHO", title: "Formal enforcement actions listed", pts: ePts, unit: "actions", fmt: n => fmtNum(n), src: SRC_ECHO,
      note: "Orders, consent agreements and penalty actions by EPA and LDEQ, as listed in ECHO. A listing is an agency action, not a court finding.",
      extra: ePen.filter(p => !p.note && p.v !== null).at(-1) ? `<p class="note">Penalties listed, ${ePen.filter(p => !p.note && p.v !== null).at(-1)!.x}: ${fmtMoney(ePen.filter(p => !p.note && p.v !== null).at(-1)!.v)}.</p>` : "" },
  ];
  const body = `<style>${FEATURE_CSS}</style>${dowFeature()}
  ${trio(trioCells)}
  ${panel({ id: "map", kicker: "Where the records are", title: "Facilities and incident reports along the river", sub: `Open a parish or a dot for its records, or look up what is <a href="/near">near a ZIP code</a>.`, body: await mapFor() })}
  ${panel({ kicker: "Start here", title: "Questions these records can answer", body: QUESTIONS(hiNow) })}
  ${panel({ id: "measures", kicker: "Eleven river parishes", title: "The records in numbers", sub: "The same measures appear on every parish page. Each comes from one government source, named above each group; this site only adds them up.", body: measuresTable(ms) })}
  ${panel({ kicker: `Toxics Release Inventory · ${hi}`, title: "Reported increases in releases to water", sub: `Facility and chemical pairs with the biggest rise in pounds reported released to water from ${hi - 1} to ${hi}, as the facilities reported them to EPA. Changes from year to year can reflect changes in a facility's production, estimation method or reporting, not only in releases. The small chart shows ${lo}–${hi}; a flat gray mark means no form that year.`, body: increaseList(incW, "water", lo) })}
  ${panel({ kicker: `Toxics Release Inventory · ${hi}`, title: "Reported increases in releases to air", sub: `Same method, for reported fugitive and stack air releases. Changes from year to year can reflect changes in a facility's production, estimation method or reporting, not only in releases.`, body: increaseList(incA, "air", lo) + `<div class="cta"><a class="more" href="/facilities">Facility directory →</a></div>` })}
  ${panel({ kicker: "Latest", title: "Recent records above size thresholds", sub: `Reported TRI increases of at least 1,000 lb to water or 10,000 lb to air, listed penalties of $10,000 or more, and NRC reports where the caller said 100+ gallons reached water. <a href="/about#size">How the thresholds work</a>.`, body: feedList(notable.rows) + `<div class="cta"><a class="more" href="/records?notable=1">All records above the thresholds →</a><a class="more" href="/records">Every record →</a></div>` })}`;
  return page({ title: `${SITE}: chemical release, incident and enforcement records on the lower Mississippi`, shortTitle: `${SITE}: river parish environmental records`, path: "/", hero, body,
    description: "Charts and records of chemical release reports, incident reports and enforcement listings from EPA and the National Response Center for the Louisiana river parishes from Baton Rouge to the Gulf." });
}

// ---------- companies ----------
export async function facilities(_u: URL) {
  const list = await db.facilityDirectory();
  const body = `<h1>Facilities</h1>
  <section class="panel"><h2>Explore reported facility data</h2>
  <p class="sub">This section provides access to facility-level information reported through public environmental databases. Records can be explored by facility, chemical, reporting year, and reporting category.</p>
  <p class="sub">Louisiana River Watch does not rank facilities by overall environmental performance or public-health risk. Reported quantities alone do not establish relative toxicity, exposure, environmental impact, regulatory compliance, or health outcomes. Different chemicals and release categories are not directly comparable by mass alone.</p>
  <p class="sub">Each record should be interpreted using the definitions and limitations of its original reporting program. Consult the linked agency source for authoritative details.</p>
  <p class="note">${list.length} facilities in the river parishes that filed EPA Toxics Release Inventory forms in the years loaded on this site, in alphabetical order.</p>
  <table><thead><tr><th>Facility</th><th>Parish</th><th class="n">TRI reporting years</th><th class="n">Forms</th></tr></thead><tbody>
  ${list.map((r: any) => `<tr><td><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a>${r.parent_co ? `<div class="note">Parent company listed: ${esc(softCase(r.parent_co))}</div>` : ""}</td><td>${esc(PARISH_LABEL(r.parish).replace(" Parish", ""))}</td><td class="n">${r.first_year === r.last_year ? r.first_year : `${r.first_year}–${r.last_year}`}</td><td class="n">${fmtNum(r.forms)}</td></tr>`).join("")}</tbody></table></section>`;
  return page({ title: "Facilities: reported chemical release data, Louisiana river parishes", shortTitle: "Facilities: chemical release records, river parishes", path: "/facilities", body, description: "Directory of facilities along the lower Mississippi in Louisiana that filed EPA Toxics Release Inventory reports, with links to each facility's records." });
}

export async function facilityPage(trifd: string, reqPath: string, loaded?: Loaded): Promise<{ redirect?: string; html?: string } | null> {
  const d = await db.facility(trifd); if (!d) return null;
  const fm = await db.facilityMeasures(trifd, d.info.frs_id || null);
  const insp = d.info.frs_id ? await db.facilityInspections(d.info.frs_id) : [];
  const dmr = d.info.frs_id ? await db.facilityDmr(d.info.frs_id) : { ex: [], permits: [] };
  const ldeq = await db.facilityLdeqDocs(trifd);
  const i = d.info; const path = facilityPath(trifd, i.facility_name);
  if (path !== reqPath) return { redirect: path };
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
  const body = `<div class="crumb"><a href="/facilities">Facilities</a> › ${esc(PARISH_LABEL(i.parish))}</div>
  <h1>${esc(softCase(i.facility_name))}</h1><p class="lead">${esc(softCase(i.city))}, ${esc(PARISH_LABEL(i.parish))}${i.parent_co ? `. Parent company listed in TRI: ${esc(softCase(i.parent_co))}` : ""}.</p>
  ${chartPanel({ kicker: "Toxics Release Inventory", title: "Reported releases to air and water, by year", sub: "All chemicals reported in pounds, summed (chemicals reported in grams are not included). A dash means no TRI forms that year. These are the facility's own reported figures, compiled by EPA; changes can reflect production, estimation method or reporting.", pts: total, unit: "lb", side: [...compare(total, n => lb(n), "Reported"), { k: "Enforcement listings in ECHO", v: `${formal.length} formal`, d: `${echo.length - formal.length} notice${echo.length - formal.length === 1 ? "" : "s"} · ${fmtMoney(pen)} in penalties listed` }] })}
  ${panel({ id: "measures", kicker: "This facility", title: "The records in numbers", sub: `The same measures as on the <a href="/#measures">overview</a>, for this facility's TRI forms${i.frs_id ? " and its ECHO listings (FRS ID " + esc(i.frs_id) + ")" : ""}.`, body: measuresTable({ tri: fm.tri, nrc: [], echo: fm.echo, insp: fm.insp, dmr: fm.dmr }, { facility: true, hasEcho: !!i.frs_id, hasDmr: fm.hasDmr }) })}
  ${panel({ kicker: "By chemical", title: "Chemicals this facility reported", sub: `Largest first, by air and water releases over ${lo}–${hi}. The small chart shows each year; a flat gray mark means no form that year.`, body: `<ol class="rlist">${chemRows}</ol>${chems.length > 12 ? `<details class="tv"><summary>All ${chems.length} chemicals</summary><ul>${chems.slice(12).map(c => { const l = (c.hist as any[]).at(-1); return `<li><a href="${esc(recordPath("tri", l.doc, [softCase(i.facility_name), c.chemical, String(l.year)]))}">${esc(c.chemical)}</a></li>`; }).join("")}</ul></details>` : ""}` })}
  ${panel({ kicker: "EPA ECHO", title: "Enforcement listings in EPA ECHO", sub: `ECHO lists dates, laws, agencies and penalties, not the documents themselves. A listing records an agency action; it is not by itself a finding that a law was violated.${i.frs_id ? ` <a href="https://echo.epa.gov/detailed-facility-report?fid=${esc(i.frs_id)}" rel="nofollow">Open the ECHO facility report</a>.` : ""}`,
    body: echo.length ? `<table><thead><tr><th>Date</th><th>Action (as listed)</th><th>Law</th><th>Agency</th><th class="n">Penalty</th></tr></thead><tbody>${echo.map(a => `<tr><td>${fmtDate(a.action_date)}</td><td><a href="${esc(recordPath("echo", a.id, [softCase(a.name), a.action_type, isoDate(a.action_date)]))}">${esc(softCase(a.action_type) || (a.kind === "formal" ? "Formal action" : "Notice"))}</a></td><td>${esc(a.statute || "")}</td><td>${esc(a.lead_agency || "")}</td><td class="n">${a.kind === "formal" ? (Number(a.penalty) > 0 ? fmtMoney(a.penalty) : "none listed") : ""}</td></tr>`).join("")}</tbody></table>` : `<p>No ECHO enforcement records are linked to this facility's TRI ID on this site.</p>` })}
  ${i.frs_id ? inspPanel(insp as any[], i.frs_id) + dmrPanel(dmr as any) : ""}${ldeqPanel(ldeq as any, trifd)}
  <section class="panel">${TRI_CONTEXT}<p class="note">Sources: EPA Toxics Release Inventory Basic Data Files for Louisiana (reporting years ${lo}–${hi})${loaded?.tri ? `, last loaded on this site ${fmtDate(loaded.tri)}` : ""}; EPA ECHO${loaded?.echo ? `, last loaded ${fmtDate(loaded.echo)}` : ""}. <a href="/about#interpret">How to interpret this information</a>.</p></section>`;
  return { html: page({ title: `${softCase(i.facility_name)}: reported releases and enforcement`, shortTitle: clip(softCase(i.facility_name), 30) + ": releases and enforcement", path, body, description: `Chemical releases ${softCase(i.facility_name)} reported to EPA by year and chemical, and its enforcement listings, from government sources.` }) };
}

// ---------- parish ----------
export async function parishOverview(parish: string) {
  const [tri, nrc0, echo, inc, top, ms] = await Promise.all([db.triTrend(parish), db.nrcTrend(parish), db.echoTrend(parish), db.topIncreases(5, parish, "water"), db.facilityDirectory(parish), db.measures(parish)]);
  const hiNow = new Date().getUTCFullYear(), lo = Number(tri[0]?.year ?? 2020), hi = Number(tri.at(-1)?.year ?? lo);
  const nrc = nrc0.filter((r: any) => Number(r.year) > lo);
  const triPts = airWater(tri, lo, hi);
  const nrcPts = yearSeries(nrc, "reports", Number(nrc[0]?.year ?? hiNow - 5), hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined));
  const ePts = yearSeries(echo, "formal", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined), true);
  const cells: Cell[] = [
    { id: "releases", kicker: "Toxics Release Inventory", title: "Pounds facilities reported releasing to air and water", pts: triPts, unit: "lb", fmt: n => `${short(n)} lb`, src: SRC_TRI,
      note: "Facilities' own reported figures, compiled by EPA, summed across chemicals; not a measure of risk. Changes can reflect production, estimation method or reporting." },
    { id: "spills", kicker: "National Response Center", title: "Incident reports made to the NRC", pts: nrcPts, unit: "reports", fmt: n => fmtNum(n), src: SRC_NRC, note: "Initial reports, not verified when published." },
    { id: "enforcement", kicker: "EPA ECHO", title: "Formal enforcement actions listed", pts: ePts, unit: "actions", fmt: n => fmtNum(n), src: SRC_ECHO, note: "As listed in ECHO. A listing is an agency action, not a court finding." },
  ];
  return `${trio(cells)}
  ${panel({ id: "map", kicker: "Where the records are", title: `Facilities and incident reports in ${PARISH_LABEL(parish)}`, sub: `Open a dot for its records, or a neighboring parish to move there.`, body: await mapFor(parish) })}
  ${panel({ id: "measures", kicker: PARISH_LABEL(parish), title: "The records in numbers", sub: `The same measures as on the <a href="/#measures">overview</a>, for ${esc(PARISH_LABEL(parish))} only.`, body: measuresTable(ms) })}
  ${top.length ? panel({ kicker: "Toxics Release Inventory", title: "Facilities in this parish", sub: "Facilities that filed TRI forms, in alphabetical order. This is a directory, not a ranking.", body: `<ul class="cols2">${top.map((r: any) => `<li><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a> <span class="note">${r.first_year === r.last_year ? r.first_year : `${r.first_year}–${r.last_year}`}</span></li>`).join("")}</ul>` }) : ""}
  ${inc.length ? panel({ kicker: `Toxics Release Inventory · ${hi}`, title: "Reported increases in releases to water", sub: `From ${hi - 1} to ${hi}, as reported by the facilities. Changes from year to year can reflect changes in a facility's production, estimation method or reporting, not only in releases.`, body: increaseList(inc, "water", lo) }) : ""}`;
}
