// Big-picture pages: home, companies, facility, parish overview. Every figure is computed from the stored records,
// with the method stated beside it. Words stay neutral: "reported", "listed", never judgment.
import * as db from "./db.ts";
import { page, feedList, recordPath, SITE } from "./render.ts";
import { columns, meter, type Pt } from "./charts.ts";
import { esc, softCase, PARISH_LABEL, parishSlug, slugify, fmtDate, fmtNum, fmtMoney, isoDate } from "./format.ts";

const lb = (n: any) => `${fmtNum(Math.round(Number(n) || 0), 0)} lb`;
const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")} million` : Math.round(n).toLocaleString("en-US"));
export const facilityPath = (trifd: string, name: string) => `/facilities/${trifd}-${slugify(softCase(name))}`;

function yearSeries(rows: any[], key: string, lo: number, hi: number, note?: (y: number) => string | undefined): Pt[] {
  const m = new Map(rows.map(r => [Number(r.year), r]));
  const out: Pt[] = []; for (let y = lo; y <= hi; y++) { const r = m.get(y); out.push({ x: String(y), v: r && r[key] !== null ? Number(r[key]) : null, note: note?.(y) }); }
  return out;
}
const airWater = (rows: any[], lo: number, hi: number): Pt[] => yearSeries(rows.map(r => ({ year: r.year, v: r.air === null && r.water === null ? null : Number(r.air || 0) + Number(r.water || 0) })), "v", lo, hi);
const partial = (last: any) => { const d = last ? new Date(last) : null; return d && d.getUTCFullYear() === new Date().getUTCFullYear() ? `through ${fmtDate(d)}` : undefined; };

function increaseCards(rows: any[], medium: "water" | "air" | "both" = "both") {
  const val = (r: any, prev = false) => medium === "both" ? Number(prev ? r.prev_air : r.air) + Number(prev ? r.prev_water : r.water) : Number(prev ? r["prev_" + medium] : r[medium]);
  const where = medium === "both" ? "to air and water" : "to " + medium;
  if (!rows.length) return "";
  return `<div class="cards">${rows.map((r: any) => {
    const hist = (r.hist || []) as { year: number; v: number }[]; const lo = Math.min(...hist.map(h => h.year)), hi = r.year;
    const pts = yearSeries(hist.map(h => ({ year: h.year, v: h.v })), "v", Math.min(lo, hi - 4), hi);
    const prev = r.no_prev ? `No ${r.year - 1} form for this chemical` : `${lb(val(r, true))} in ${r.year - 1}`;
    return `<div class="card"><h3><a href="${esc(recordPath("tri", r.doc, [softCase(r.facility_name), r.chemical, String(r.year)]))}">${esc(r.chemical)}</a></h3>
      <div class="who"><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a>, ${esc(PARISH_LABEL(r.parish))}</div>
      <div class="big">${lb(val(r))}</div><div class="note">${where} in ${r.year} (company-reported) · ${esc(prev)}</div>
      ${columns(pts, { title: `${r.chemical} releases ${where} by year`, unit: "lb", small: true })}</div>`; }).join("")}</div>`;
}

export async function home() {
  const [tri, nrc0, echo, incW, incA, notable] = await Promise.all([db.triTrend(), db.nrcTrend(), db.echoTrend(), db.topIncreases(6, undefined, "water"), db.topIncreases(3, undefined, "air"), db.feed({ notable: true, page: 1, limit: 8 })]);
  const nrc = nrc0.filter((r: any) => Number(r.year) >= Number(tri[0]?.year ?? 2020) + 1);
  const tLast = tri.at(-1), lo = Number(tri[0]?.year ?? 2020);
  const nFull = [...nrc].reverse().find((r: any) => !partial(r.last)) || nrc.at(-1);
  const eFull = [...echo].reverse().find((r: any) => !partial(r.last)) || echo.at(-1);
  const hiNow = new Date().getUTCFullYear();
  const tiles = `<div class="tiles">
   ${tLast ? `<a class="tile" href="#releases"><div class="lbl">Toxic chemicals companies reported releasing to air and water, ${tLast.year}</div><div class="big">${short(Number(tLast.air) + Number(tLast.water))} lb</div><div class="sub">${tLast.facilities} facilities · EPA Toxics Release Inventory</div></a>` : ""}
   ${nFull ? `<a class="tile" href="#spills"><div class="lbl">Spill and release reports to the National Response Center, ${nFull.year}</div><div class="big">${fmtNum(nFull.reports)}</div><div class="sub">${fmtNum(nFull.notable)} said 100+ gallons reached water · unverified caller reports</div></a>` : ""}
   ${eFull ? `<a class="tile" href="#enforcement"><div class="lbl">Formal enforcement actions, ${eFull.year}</div><div class="big">${fmtNum(eFull.formal)}</div><div class="sub">${fmtMoney(eFull.penalties ?? 0)} in penalties listed · EPA ECHO</div></a>` : ""}
  </div>`;
  const body = `<h1>What the records show along the river</h1>
  <p class="lead">Pollution reports, spills and enforcement actions from government records for the eleven parishes along the Mississippi from Baton Rouge to the Gulf. Every number links back to its source.</p>
  ${tiles}
  <div class="section"><h2>Largest increases in releases to water, ${tLast?.year ?? ""}</h2>
  <p class="note">Facility and chemical pairs with the biggest rise in releases to water from ${tLast ? tLast.year - 1 : ""} to ${tLast?.year ?? ""}, as the companies reported them to EPA. Bars show each year's total; a dash means no form that year.</p>
  ${increaseCards(incW, "water")}
  <h2 class="section">Largest increases in releases to air, ${tLast?.year ?? ""}</h2>${increaseCards(incA, "air")}<p><a class="more" href="/facilities">See every company's reported releases →</a></p></div>
  <div class="section" id="releases"><h2>Releases reported by companies, by year</h2>
  ${columns(airWater(tri, lo, Number(tLast?.year ?? lo)), { title: "Toxic chemicals released to air and water, river parishes", unit: "lb", caption: "Sum of all TRI forms in the eleven parishes, in pounds. Company-reported." })}</div>
  <div class="section" id="spills"><h2>Spill reports, by year</h2>
  ${columns(yearSeries(nrc, "reports", Number(nrc[0]?.year ?? hiNow - 5), hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined)), { title: "Reports to the National Response Center, river parishes", unit: "reports", caption: "Initial caller reports; the NRC does not verify them." })}
  ${columns(yearSeries(nrc, "notable", Number(nrc[0]?.year ?? hiNow - 5), hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined)), { title: "Reports saying 100+ gallons (or 1,000+ lb) reached water", unit: "reports" })}</div>
  <div class="section" id="enforcement"><h2>Enforcement, by year</h2>
  ${columns(yearSeries(echo, "formal", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined)), { title: "Formal enforcement actions by EPA and LDEQ, river parishes", unit: "actions", caption: "As listed in EPA ECHO." })}
</div>
  <div class="section"><h2>Recent notable records</h2><p class="note">Large reported increases, penalties of $10,000 or more, and spill reports of 100+ gallons reaching water. <a href="/about#notable">How "notable" is defined</a>.</p>
  ${feedList(notable.rows)}<p><a class="more" href="/records?notable=1">All notable records →</a> &nbsp; <a href="/records">Every record →</a></p></div>`;
  return page({ title: `${SITE}: pollution, spill and enforcement records on the lower Mississippi`, path: "/", body,
    description: "Charts and records of toxic releases, spills and enforcement actions reported to EPA and the National Response Center for the Louisiana river parishes from Baton Rouge to the Gulf." });
}

export async function facilities(u: URL) {
  const list = await db.topFacilities(60);
  const yr = list[0]?.year; const max = Math.max(...list.map((r: any) => Number(r.air) + Number(r.water)), 1);
  const body = `<h1>Companies</h1><p class="lead">Facilities in the river parishes ranked by toxic chemicals they reported releasing to air and water in ${yr ?? ""}. Click a facility to see its reports over time and its enforcement record.</p>
  <table class="rank"><thead><tr><th>#</th><th>Facility</th><th>Parish</th><th class="n">Air + water, ${yr ?? ""}</th></tr></thead><tbody>
  ${list.map((r: any, i: number) => `<tr><td>${i + 1}</td><td><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a>${r.parent_co ? `<div class="note">${esc(softCase(r.parent_co))}</div>` : ""}</td><td>${esc(PARISH_LABEL(r.parish).replace(" Parish", ""))}</td><td class="n">${meter(Number(r.air) + Number(r.water), max)}${lb(Number(r.air) + Number(r.water))}</td></tr>`).join("")}</tbody></table>
  <p class="note">Method: sum of fugitive air, stack air and water releases on each facility's TRI forms for ${yr ?? ""}, in pounds, as reported by the companies to EPA. Underground injection and land disposal are not included in this ranking. Top 60 shown.</p>`;
  return page({ title: "Companies: reported toxic releases, Louisiana river parishes", path: "/facilities", body, description: "Facilities along the lower Mississippi in Louisiana ranked by toxic releases they reported to EPA." });
}

export async function facilityPage(trifd: string, reqPath: string): Promise<{ redirect?: string; html?: string } | null> {
  const d = await db.facility(trifd); if (!d) return null;
  const i = d.info; const path = facilityPath(trifd, i.facility_name);
  if (path !== reqPath) return { redirect: path };
  const lo = Number(d.range.lo), hi = Number(d.range.hi);
  const total = airWater(d.years, lo, hi);
  const chems = (d.chems as any[]).slice(0, 8);
  const chemBlocks = chems.map(c => { const h = c.hist as any[];
    const pts = yearSeries(h.map(x => ({ year: x.year, v: x.air + x.water })), "v", lo, hi);
    const last = h.at(-1);
    return `<div class="card"><h3><a href="${esc(recordPath("tri", last.doc, [softCase(i.facility_name), c.chemical, String(last.year)]))}">${esc(c.chemical)}</a></h3>
      <div class="note">${last.year}: ${lb(last.air)} to air, ${lb(last.water)} to water${(c.unit || "").toLowerCase().startsWith("gram") ? " (this chemical is reported in grams)" : ""}</div>${columns(pts, { title: c.chemical, unit: (c.unit || "pounds").toLowerCase(), small: true })}</div>`; }).join("");
  const echo = d.echo as any[];
  const formal = echo.filter(a => a.kind === "formal"), pen = formal.reduce((s, a) => s + (Number(a.penalty) || 0), 0);
  const body = `<p class="note"><a href="/facilities">Companies</a> › ${esc(PARISH_LABEL(i.parish))}</p>
  <h1>${esc(softCase(i.facility_name))}</h1><p class="lead">${esc(softCase(i.city))}, ${esc(PARISH_LABEL(i.parish))}${i.parent_co ? `. Parent company listed in TRI: ${esc(softCase(i.parent_co))}` : ""}.</p>
  <div class="tiles"><div class="tile"><div class="lbl">Reported releases to air and water, ${hi}</div><div class="big">${total.at(-1)?.v === null ? "No forms" : lb(total.at(-1)?.v)}</div><div class="sub">EPA Toxics Release Inventory · company-reported</div></div>
  <div class="tile"><div class="lbl">Enforcement records in EPA ECHO</div><div class="big">${formal.length} formal · ${echo.length - formal.length} notice${echo.length - formal.length === 1 ? "" : "s"}</div><div class="sub">${fmtMoney(pen)} in penalties listed</div></div></div>
  <div class="section"><h2>Releases to air and water, by year</h2>${columns(total, { title: `${softCase(i.facility_name)}: reported releases to air and water`, unit: "lb", caption: "All chemicals reported in pounds. A dash means no TRI forms that year." })}</div>
  <div class="section"><h2>By chemical</h2><p class="note">The ${chems.length} chemicals with the largest reported air and water releases over ${lo}–${hi}. A dash means no form for that chemical that year.</p><div class="cards">${chemBlocks}</div>
  ${d.chems.length > 8 ? `<details><summary>All ${d.chems.length} chemicals reported</summary><ul>${(d.chems as any[]).slice(8).map(c => { const l = (c.hist as any[]).at(-1); return `<li><a href="${esc(recordPath("tri", l.doc, [softCase(i.facility_name), c.chemical, String(l.year)]))}">${esc(c.chemical)}</a></li>`; }).join("")}</ul></details>` : ""}</div>
  <div class="section"><h2>Enforcement record</h2>${echo.length ? `<table><thead><tr><th>Date</th><th>Action (as listed)</th><th>Law</th><th>Agency</th><th class="n">Penalty</th></tr></thead><tbody>${echo.map(a => `<tr><td>${fmtDate(a.action_date)}</td><td><a href="${esc(recordPath("echo", a.id, [softCase(a.name), a.action_type, isoDate(a.action_date)]))}">${esc(softCase(a.action_type) || (a.kind === "formal" ? "Formal action" : "Notice"))}</a></td><td>${esc(a.statute || "")}</td><td>${esc(a.lead_agency || "")}</td><td class="n">${a.kind === "formal" ? fmtMoney(a.penalty) : ""}</td></tr>`).join("")}</tbody></table>
   <p class="note">From EPA ECHO${i.frs_id ? `, <a href="https://echo.epa.gov/detailed-facility-report?fid=${esc(i.frs_id)}" rel="nofollow">facility report ${esc(i.frs_id)}</a>` : ""}. ECHO lists actions but not the documents themselves.</p>` : `<p>No ECHO enforcement records are linked to this facility's TRI ID on this site.</p>`}</div>`;
  return { html: page({ title: `${softCase(i.facility_name)}: reported releases and enforcement`, path, body, description: `Toxic releases ${softCase(i.facility_name)} reported to EPA by year and chemical, and its enforcement record, from government sources.` }) };
}

export async function parishOverview(parish: string) {
  const [tri, nrc0, echo, inc, top] = await Promise.all([db.triTrend(parish), db.nrcTrend(parish), db.echoTrend(parish), db.topIncreases(3, parish, "water"), db.topFacilities(10, parish)]);
  const nrc = nrc0.filter((r: any) => Number(r.year) >= Number(tri[0]?.year ?? 2020) + 1);
  const hiNow = new Date().getUTCFullYear(), lo = Number(tri[0]?.year ?? 2020), hi = Number(tri.at(-1)?.year ?? lo);
  const max = Math.max(...top.map((r: any) => Number(r.air) + Number(r.water)), 1);
  return `${columns(airWater(tri, lo, hi), { title: "Toxic chemicals companies reported releasing to air and water", unit: "lb", caption: "TRI, company-reported." })}
  ${columns(yearSeries(nrc, "reports", Number(nrc[0]?.year ?? hiNow - 5), hiNow, y => (y === hiNow ? partial(nrc.at(-1)?.last) : undefined)), { title: "Spill reports to the National Response Center", unit: "reports", caption: "Unverified caller reports." })}
  ${columns(yearSeries(echo, "formal", 2022, hiNow, y => (y === hiNow ? partial(echo.at(-1)?.last) : undefined)), { title: "Formal enforcement actions", unit: "actions", caption: "EPA ECHO." })}
  ${top.length ? `<h2>Largest reported releases, ${top[0].year}</h2><table class="rank"><tbody>${top.map((r: any) => `<tr><td><a href="${esc(facilityPath(r.trifd, r.facility_name))}">${esc(softCase(r.facility_name))}</a></td><td class="n">${meter(Number(r.air) + Number(r.water), max)}${lb(Number(r.air) + Number(r.water))}</td></tr>`).join("")}</tbody></table>` : ""}
  ${inc.length ? `<h2>Largest increases in releases to water, ${hi}</h2>${increaseCards(inc, "water")}` : ""}`;
}
