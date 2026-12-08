// Big-picture pages: home, companies, facility, parish overview. Every figure is computed from the stored records,
// with the method stated beside it. Words stay neutral: "reported", "listed", never judgment.
import * as db from "./db.ts";
import { page, feedList, recordPath, SITE } from "./render.ts";
import { columns, spark, meter, type Pt } from "./charts.ts";
import { esc, softCase, PARISH_LABEL, slugify, fmtDate, fmtNum, fmtMoney, isoDate } from "./format.ts";

// Short display name for long TRI chemical names, e.g. "Nitrate compounds (water dissociable; ...)" -> "Nitrate compounds". Full name stays on the record page.
const chemShort = (c: string) => (c.length > 40 ? c.replace(/\s*\(.*\)\s*$/, "") : c);
const lb = (n: any) => `${fmtNum(Math.round(Number(n) || 0), 0)} lb`;
const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")} million` : Math.round(n).toLocaleString("en-US"));
export const facilityPath = (trifd: string, name: string) => `/facilities/${trifd}-${slugify(softCase(name))}`;

function yearSeries(rows: any[], key: string, lo: number, hi: number, note?: (y: number) => string | undefined): Pt[] {
  const m = new Map(rows.map(r => [Number(r.year), r]));
  const out: Pt[] = []; for (let y = lo; y <= hi; y++) { const r = m.get(y); out.push({ x: String(y), v: r && r[key] !== null && r[key] !== undefined ? Number(r[key]) : null, note: note?.(y) }); }
  return out;
}
const airWater = (rows: any[], lo: number, hi: number): Pt[] => yearSeries(rows.map(r => ({ year: r.year, v: r.air === null && r.water === null ? null : Number(r.air || 0) + Number(r.water || 0) })), "v", lo, hi);
const partial = (last: any) => { const d = last ? new Date(last) : null; return d && d.getUTCFullYear() === new Date().getUTCFullYear() ? `through ${fmtDate(d)}` : undefined; };
const pct = (a: number, b: number) => (b > 0 ? `${a >= b ? "+" : "−"}${Math.abs(Math.round(((a - b) / b) * 100))}% from ${""}` : "");

// ---------- building blocks ----------
const panel = (o: { id?: string; kicker?: string; title: string; sub?: string; body: string }) =>
  `<section class="panel"${o.id ? ` id="${o.id}"` : ""}>${o.kicker ? `<div class="kicker">${esc(o.kicker)}</div>` : ""}<h2>${esc(o.title)}</h2>${o.sub ? `<p class="sub">${o.sub}</p>` : ""}${o.body}</section>`;
type Side = { k: string; v: string; d?: string };
const side = (items: Side[]) => `<div class="facts-side">${items.map(i => `<div><div class="k">${esc(i.k)}</div><div class="v">${i.v}</div>${i.d ? `<div class="d">${i.d}</div>` : ""}</div>`).join("")}</div>`;
const chartPanel = (o: { id?: string; kicker: string; title: string; sub: string; pts: Pt[]; unit: string; side: Side[]; caption?: string }) =>
  panel({ id: o.id, kicker: o.kicker, title: o.title, sub: o.sub, body: `<div class="split"><div>${columns(o.pts, { title: o.title, unit: o.unit, caption: o.caption })}</div>${side(o.side)}</div>` });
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
  return `<ol class="rlist">${rows.map((r: any, i: number) => {
    const hist = (r.hist || []) as { year: number; v: number }[];
    const pts = yearSeries(hist, "v", lo, r.year);
    const prev = r.no_prev ? `no ${r.year - 1} form` : `${lb(r["prev_" + medium])} in ${r.year - 1}`;
    return `<li><span class="n">${i + 1}</span>
      <div class="what"><a class="c" href="${esc(recordPath("tri", r.doc, [softCase(r.facility_name), r.chemical, String(r.year)]))}" title="${esc(r.chemical)}">${esc(chemShort(r.chemical))}</a>
        <div class="f"><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a> · ${esc(PARISH_LABEL(r.parish).replace(" Parish", ""))}</div></div>
      <div class="num"><b>${lb(r[medium])}</b><span>to ${medium} in ${r.year} · ${esc(prev)}</span></div>
      <div class="sp">${spark(pts, `${r.chemical} releases to ${medium} by year`)}</div></li>`; }).join("")}</ol>`;
}

// ---------- home ----------
export async function home() {
  const [tri, nrc0, echo, incW, incA, notable] = await Promise.all([db.triTrend(), db.nrcTrend(), db.echoTrend(), db.topIncreases(8, undefined, "water"), db.topIncreases(5, undefined, "air"), db.feed({ notable: true, page: 1, limit: 8 })]);
  const lo = Number(tri[0]?.year ?? 2020), hi = Number(tri.at(-1)?.year ?? lo), tLast = tri.at(-1);
  const nrc = nrc0.filter((r: any) => Number(r.year) > lo);
  const hiNow = new Date().getUTCFullYear(), nLo = Number(nrc[0]?.year ?? hiNow - 5);
  const nFull = [...nrc].reverse().find((r: any) => !partial(r.last)) || nrc.at(-1);
  const eFull = [...echo].reverse().find((r: any) => !partial(r.last)) || echo.at(-1);
  const triPts = airWater(tri, lo, hi);
  const nrcPts = yearSeries(nrc, "reports", nLo, hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined));
  const nrcBig = yearSeries(nrc, "notable", nLo, hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined));
  const ePts = yearSeries(echo, "formal", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined));
  const ePen = yearSeries(echo, "penalties", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined));

  const hero = `<h1>What the government records show along the lower Mississippi</h1>
  <p>Chemical release reports, spill reports and enforcement records for the eleven parishes from Baton Rouge to the Gulf, as filed with EPA, the Louisiana Department of Environmental Quality and the National Response Center. Every record links to its source, and each chart states how it was computed.</p>`;
  const tiles = `<div class="tiles">
   ${tLast ? `<a class="tile" href="#releases"><div class="lbl">TRI-listed chemicals that facilities reported releasing to air and water in ${tLast.year}</div><div class="big">${short(Number(tLast.air) + Number(tLast.water))} lb</div><p class="sub">${tLast.facilities} facilities · EPA Toxics Release Inventory</p></a>` : ""}
   ${nFull ? `<a class="tile" href="#spills"><div class="lbl">Incident reports made to the National Response Center in ${nFull.year}</div><div class="big">${fmtNum(nFull.reports)}</div><p class="sub">In ${fmtNum(nFull.notable)}, the caller reported 100+ gallons reaching water · unverified</p></a>` : ""}
   ${eFull ? `<a class="tile" href="#enforcement"><div class="lbl">Formal enforcement actions listed in EPA ECHO for ${eFull.year}</div><div class="big">${fmtNum(eFull.formal)}</div><p class="sub">${fmtMoney(eFull.penalties ?? 0)} in penalties listed · EPA ECHO</p></a>` : ""}
  </div>`;
  const body = `${tiles}
  ${panel({ kicker: `Toxics Release Inventory · ${hi}`, title: "Largest reported increases in releases to water", sub: `Facility and chemical pairs with the biggest rise in pounds reported released to water from ${hi - 1} to ${hi}, as the facilities reported them to EPA. Changes from year to year can reflect changes in a facility's production, estimation method or reporting, not only in releases. The small chart shows ${lo}–${hi}; a flat gray mark means no form that year.`, body: increaseList(incW, "water", lo) })}
  ${panel({ kicker: `Toxics Release Inventory · ${hi}`, title: "Largest reported increases in releases to air", sub: `Same method, for reported fugitive and stack air releases. Changes from year to year can reflect changes in a facility's production, estimation method or reporting, not only in releases.`, body: increaseList(incA, "air", lo) + `<div class="cta"><a class="more" href="/facilities">All facilities ranked by reported releases →</a></div>` })}
  ${chartPanel({ id: "releases", kicker: "Toxics Release Inventory", title: "Releases facilities reported, by year", sub: "Pounds of TRI-listed chemicals reported released to air and water in the eleven river parishes, summed from every TRI form. These are the facilities' own estimates.", pts: triPts, unit: "lb", side: compare(triPts, n => short(n) + " lb", "Reported") })}
  ${chartPanel({ id: "spills", kicker: "National Response Center", title: "Reports to the National Response Center, by year", sub: "Reports of oil and chemical incidents made to the NRC for the river parishes. These are initial caller reports; the NRC does not verify them, and some describe incidents with no release. The lighter bar is the current year so far.", pts: nrcPts, unit: "reports", side: [...compare(nrcPts, n => fmtNum(n), "Reports"), ...(nrcBig.filter(p => !p.note && p.v !== null).at(-1) ? [{ k: `Caller reported 100+ gallons reaching water, ${nrcBig.filter(p => !p.note && p.v !== null).at(-1)!.x}`, v: fmtNum(nrcBig.filter(p => !p.note && p.v !== null).at(-1)!.v) }] : [])] })}
  ${chartPanel({ id: "enforcement", kicker: "EPA ECHO", title: "Formal enforcement actions, by year", sub: "Formal actions by EPA and the Louisiana Department of Environmental Quality, as listed in ECHO, such as orders, consent agreements and penalty actions. A listing is an agency action, not a court finding. The lighter bar is the current year so far.", pts: ePts, unit: "actions", side: [...compare(ePts, n => fmtNum(n), "Actions"), ...compare(ePen, n => fmtMoney(n), "Penalties listed").slice(0, 1)] })}
  ${panel({ kicker: "Latest", title: "Recent records above size thresholds", sub: `Reported TRI increases of at least 1,000 lb to water or 10,000 lb to air, listed penalties of $10,000 or more, and NRC reports where the caller said 100+ gallons reached water. <a href="/about#size">How the thresholds work</a>.`, body: feedList(notable.rows) + `<div class="cta"><a class="more" href="/records?notable=1">All records above the thresholds →</a><a class="more" href="/records">Every record →</a></div>` })}`;
  return page({ title: `${SITE}: chemical release, spill and enforcement records on the lower Mississippi`, path: "/", hero, body,
    description: "Charts and records of chemical release reports, spill reports and enforcement listings from EPA and the National Response Center for the Louisiana river parishes from Baton Rouge to the Gulf." });
}

// ---------- companies ----------
export async function facilities(_u: URL) {
  const list = await db.topFacilities(60);
  const yr = list[0]?.year; const max = Math.max(...list.map((r: any) => Number(r.air) + Number(r.water)), 1);
  const body = `<h1>Facilities</h1><p class="lead">Facilities in the river parishes ranked by the TRI-listed chemicals they reported to EPA as released to air and water in ${yr ?? ""}. A ranking shows reported amounts only; amounts differ in chemical and in how they are released, and the ranking is not a measure of risk or of compliance. Open a facility to see its reports over time and its enforcement listings.</p>
  ${panel({ title: `Reported releases to air and water, ${yr ?? ""}`, sub: `Sum of fugitive air, stack air and water releases on each facility's TRI forms, in pounds, as reported by the facilities to EPA. Underground injection and land disposal are not included. Top 60.`,
    body: `<table class="rank"><thead><tr><th>#</th><th>Facility</th><th>Parish</th><th class="n">Air + water</th></tr></thead><tbody>
  ${list.map((r: any, i: number) => `<tr><td>${i + 1}</td><td><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a>${r.parent_co ? `<div class="note">${esc(softCase(r.parent_co))}</div>` : ""}</td><td>${esc(PARISH_LABEL(r.parish).replace(" Parish", ""))}</td><td class="n">${meter(Number(r.air) + Number(r.water), max)}${lb(Number(r.air) + Number(r.water))}</td></tr>`).join("")}</tbody></table>` })}`;
  return page({ title: "Facilities: reported chemical releases, Louisiana river parishes", path: "/facilities", body, description: "Facilities along the lower Mississippi in Louisiana ranked by chemical releases they reported to EPA's Toxics Release Inventory." });
}

export async function facilityPage(trifd: string, reqPath: string): Promise<{ redirect?: string; html?: string } | null> {
  const d = await db.facility(trifd); if (!d) return null;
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
  ${chartPanel({ kicker: "Toxics Release Inventory", title: "Reported releases to air and water, by year", sub: "All chemicals reported in pounds. A dash means no TRI forms that year. These are the facility's own estimates; changes can reflect production, estimation method or reporting.", pts: total, unit: "lb", side: [...compare(total, n => lb(n), "Reported"), { k: "Enforcement listings in ECHO", v: `${formal.length} formal`, d: `${echo.length - formal.length} notice${echo.length - formal.length === 1 ? "" : "s"} · ${fmtMoney(pen)} in penalties listed` }] })}
  ${panel({ kicker: "By chemical", title: "Chemicals this facility reported", sub: `Largest first, by air and water releases over ${lo}–${hi}. The small chart shows each year; a flat gray mark means no form that year.`, body: `<ol class="rlist">${chemRows}</ol>${chems.length > 12 ? `<details class="tv"><summary>All ${chems.length} chemicals</summary><ul>${chems.slice(12).map(c => { const l = (c.hist as any[]).at(-1); return `<li><a href="${esc(recordPath("tri", l.doc, [softCase(i.facility_name), c.chemical, String(l.year)]))}">${esc(c.chemical)}</a></li>`; }).join("")}</ul></details>` : ""}` })}
  ${panel({ kicker: "EPA ECHO", title: "Enforcement listings in EPA ECHO", sub: `ECHO lists dates, laws, agencies and penalties, not the documents themselves. A listing records an agency action; it is not by itself a finding that a law was violated.${i.frs_id ? ` <a href="https://echo.epa.gov/detailed-facility-report?fid=${esc(i.frs_id)}" rel="nofollow">Open the ECHO facility report</a>.` : ""}`,
    body: echo.length ? `<table><thead><tr><th>Date</th><th>Action (as listed)</th><th>Law</th><th>Agency</th><th class="n">Penalty</th></tr></thead><tbody>${echo.map(a => `<tr><td>${fmtDate(a.action_date)}</td><td><a href="${esc(recordPath("echo", a.id, [softCase(a.name), a.action_type, isoDate(a.action_date)]))}">${esc(softCase(a.action_type) || (a.kind === "formal" ? "Formal action" : "Notice"))}</a></td><td>${esc(a.statute || "")}</td><td>${esc(a.lead_agency || "")}</td><td class="n">${a.kind === "formal" ? fmtMoney(a.penalty) : ""}</td></tr>`).join("")}</tbody></table>` : `<p>No ECHO enforcement records are linked to this facility's TRI ID on this site.</p>` })}`;
  return { html: page({ title: `${softCase(i.facility_name)}: reported releases and enforcement`, path, body, description: `Chemical releases ${softCase(i.facility_name)} reported to EPA by year and chemical, and its enforcement listings, from government sources.` }) };
}

// ---------- parish ----------
export async function parishOverview(parish: string) {
  const [tri, nrc0, echo, inc, top] = await Promise.all([db.triTrend(parish), db.nrcTrend(parish), db.echoTrend(parish), db.topIncreases(5, parish, "water"), db.topFacilities(10, parish)]);
  const hiNow = new Date().getUTCFullYear(), lo = Number(tri[0]?.year ?? 2020), hi = Number(tri.at(-1)?.year ?? lo);
  const nrc = nrc0.filter((r: any) => Number(r.year) > lo);
  const max = Math.max(...top.map((r: any) => Number(r.air) + Number(r.water)), 1);
  const triPts = airWater(tri, lo, hi);
  const nrcPts = yearSeries(nrc, "reports", Number(nrc[0]?.year ?? hiNow - 5), hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined));
  const ePts = yearSeries(echo, "formal", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined));
  return `${chartPanel({ kicker: "Toxics Release Inventory", title: "Releases facilities reported, by year", sub: "Pounds reported released to air and water. Facilities' own estimates.", pts: triPts, unit: "lb", side: compare(triPts, n => short(n) + " lb", "Reported") })}
  ${top.length ? panel({ kicker: `Toxics Release Inventory · ${top[0].year}`, title: "Largest reported releases", sub: "Air and water, by facility, as reported to EPA.", body: `<table class="rank"><tbody>${top.map((r: any) => `<tr><td><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a></td><td class="n">${meter(Number(r.air) + Number(r.water), max)}${lb(Number(r.air) + Number(r.water))}</td></tr>`).join("")}</tbody></table>` }) : ""}
  ${inc.length ? panel({ kicker: `Toxics Release Inventory · ${hi}`, title: "Largest reported increases in releases to water", sub: `From ${hi - 1} to ${hi}, as reported by the facilities. Changes from year to year can reflect changes in a facility's production, estimation method or reporting, not only in releases.`, body: increaseList(inc, "water", lo) }) : ""}
  ${chartPanel({ kicker: "National Response Center", title: "Reports to the National Response Center, by year", sub: "Unverified initial caller reports.", pts: nrcPts, unit: "reports", side: compare(nrcPts, n => fmtNum(n), "Reports") })}
  ${chartPanel({ kicker: "EPA ECHO", title: "Formal enforcement actions, by year", sub: "As listed in ECHO.", pts: ePts, unit: "actions", side: compare(ePts, n => fmtNum(n), "Actions") })}`;
}
