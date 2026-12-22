// Chemical pages: every chemical facilities in the covered parishes reported to TRI, alphabetically, and one page per chemical.
// Chemicals may be described by their pounds; facilities on these pages are listed alphabetically, never ranked.
import { COVERED, COVERED_SHORT, PLACES } from "../scope.ts";
import * as db from "./db.ts";
import { page, recordPath, clip, SITE, BASE, SRC } from "./render.ts";
import { columns, type Pt } from "./charts.ts";
import { whatIs, term, LOL_SRC } from "./explain.ts";
import { esc, softCase, PARISH_LABEL, slugify, fmtNum } from "./format.ts";
import { facilityPath } from "./bigpicture.ts";
import { chemicalFilterSection, hasFilterRow, FILTERS_PATH, normCas } from "./filters.ts";

let idx: { at: number; rows: any[] } | null = null;
async function index() { if (!idx || Date.now() - idx.at > 3600_000) idx = { at: Date.now(), rows: await db.chemicalIndex() }; return idx.rows; }
export const chemicalPath = (name: string) => `/chemicals/${slugify(name)}`;
const flagsOf = (r: any) => [r.carcinogen ? term("carcinogen-flag", "TRI carcinogen flag") : "", r.pbt ? term("pbt", "PBT flag") : "", r.pfas ? term("pfas", "PFAS flag") : ""].filter(Boolean).join(", ");

export async function chemicalsIndexPage() {
  const rows = await index(); const hi = Math.max(0, ...rows.map((r: any) => Number(r.last_year) || 0));
  const body = `<h1>Chemicals</h1><p class="lead">Every chemical that facilities in ${COVERED} reported to EPA's Toxics Release Inventory in the years loaded on this site, in alphabetical order. Open a chemical to see what it is, which plants reported it and how much. For what home water filter certifications and air cleaner ratings cover, see the <a href="${FILTERS_PATH}">filters guide</a>.</p>${whatIs("tri")}
  <table><thead><tr><th>Chemical</th><th class="n">Facilities reporting (all years)</th><th class="n">Air and water, ${hi} (lb)</th><th>Years reported</th><th>TRI flags</th></tr></thead><tbody>
  ${rows.map((r: any) => `<tr><td><a href="${chemicalPath(r.chemical)}">${esc(r.chemical)}</a></td><td class="n">${fmtNum(r.facilities, 0)}</td><td class="n">${r.aw_latest === null ? "–" : fmtNum(r.aw_latest, 0)}</td><td>${r.first_year === r.last_year ? r.first_year : `${r.first_year}–${r.last_year}`}</td><td class="note">${flagsOf(r)}</td></tr>`).join("")}</tbody></table>
  <p class="note">${rows.length} chemicals. Pounds are the facilities' own reported figures, compiled by EPA. A dash means no form in pounds for ${hi}. Flags are fields in EPA's TRI data that describe the chemical's classification, not the effect of any release.</p>`;
  return page({ title: `Chemicals reported in ${COVERED} (EPA TRI)`, path: "/chemicals", body, description: `Every chemical facilities in ${COVERED} reported to the EPA Toxics Release Inventory, with yearly pounds and the facilities that reported each one.` });
}

export async function chemicalPage(slug: string): Promise<string | null> {
  const row = (await index()).find((r: any) => slugify(r.chemical) === slug); if (!row) return null;
  const name = row.chemical as string, d = await db.chemical(name);
  const lo = Number(d.range.lo), hi = Number(d.range.hi), by = new Map(d.years.map((y: any) => [Number(y.year), y])), st = new Map(d.state.map((y: any) => [Number(y.year), y])), us = new Map((d.us as any[]).map((y: any) => [Number(y.year), y]));
  const pct = (a: any, b: any) => { const x = Number(a), z = Number(b); if (!(z > 0)) return "–"; const v = x / z * 100; return (v >= 1 || v === 0 ? Math.round(v) : v.toFixed(1)) + "%"; };
  const pts: Pt[] = []; for (let y = lo; y <= hi; y++) { const r: any = by.get(y); pts.push({ x: String(y), v: r && r.air !== null ? Number(r.air) + Number(r.water || 0) : null }); }
  const rows: string[] = []; for (let y = hi; y >= lo; y--) { const r: any = by.get(y), s: any = st.get(y);
    rows.push(r ? `<tr><td>${y}</td><td class="n">${fmtNum(r.facilities, 0)}</td><td class="n">${fmtNum(r.air, 0)}</td><td class="n">${fmtNum(r.water, 0)}</td><td class="n">${fmtNum(r.land, 0)}</td><td class="n">${fmtNum(r.offsite, 0)}</td><td class="n">${s ? fmtNum(s.onsite, 0) : "–"}</td><td class="n">${s ? pct(s.scope_onsite, s.onsite) : "–"}</td><td class="n">${us.get(y) ? fmtNum((us.get(y) as any).onsite_total, 0) : "–"}</td><td class="n">${s && us.get(y) ? pct(s.scope_onsite, (us.get(y) as any).onsite_total) : "–"}</td></tr>`
      : `<tr><td>${y}</td><td colspan="9" class="note">No forms for this chemical from facilities in the covered parishes in the TRI data loaded here</td></tr>`); }
  const body = `<div class="crumb"><a href="/chemicals">Chemicals</a></div><h1>${esc(name)}</h1>
  <p class="lead">Releases of ${esc(name)} that facilities in ${COVERED} reported to EPA's Toxics Release Inventory, ${lo}–${hi}.${d.info.cas ? ` CAS number ${esc(d.info.cas)}.` : ""}</p>${whatIs("tri")}
  ${flagsOf(d.info) ? `<p class="note">EPA's TRI data list these flags for this chemical: ${flagsOf(d.info)}. They describe the chemical's classification, not exposure from these releases.</p>` : ""}
  <h2>Released to air and water, by year</h2>${columns(pts, { title: `${name}: reported releases to air and water, ${COVERED_SHORT}`, unit: "lb", source: "EPA Toxics Release Inventory, Basic Data Files for Louisiana (facility-submitted, compiled by EPA). Summed by Louisiana River Watch." })}
  <h2>Every year, by where it went</h2>
  <table><thead><tr><th>Year</th><th class="n">Facilities</th><th class="n">${term("fugitive-air", "Air")} (lb)</th><th class="n">${term("water", "Water")} (lb)</th><th class="n">${term("land", "Land and injection")} (lb)</th><th class="n">${term("off-site", "Sent off site")} (lb)</th><th class="n">Louisiana, total on-site (lb)</th><th class="n">Covered parishes' share of Louisiana</th><th class="n">United States, total on-site (lb)</th><th class="n">Covered parishes' share of U.S.</th></tr></thead><tbody>${rows.join("")}</tbody></table>
  <p class="note">Method: sum of every TRI form for this chemical reported in pounds by facilities in ${COVERED}, from EPA's TRI Basic Data Files for Louisiana. The Louisiana column covers every facility in the state; the United States columns come from EPA's national TRI Basic Data File for the same year. A dash in the U.S. columns means that year's national file is not loaded here. Forms reported in grams are not included in the pound totals.</p>
  <h2>Facilities that reported it</h2><p class="sub">Alphabetical. This is a directory, not a ranking. Figures are from each facility's most recent form for this chemical.</p>
  <table><thead><tr><th>Facility</th><th>Parish</th><th class="n">Latest year</th><th class="n">Air</th><th class="n">Water</th></tr></thead><tbody>
  ${d.facs.map((f: any) => { const u = String(f.unit || "Pounds").toLowerCase().startsWith("gram") ? " g" : " lb";
    return `<tr><td><a href="${facilityPath(f.trifd, f.facility_name)}">${esc(softCase(f.facility_name))}</a></td><td>${esc(PARISH_LABEL(f.parish).replace(" Parish", ""))}</td><td class="n"><a href="${esc(recordPath("tri", f.doc_ctrl_num, [softCase(f.facility_name), name, String(f.year)]))}">${f.year}</a></td><td class="n">${fmtNum(f.air, 0)}${u}</td><td class="n">${fmtNum(f.water, 0)}${u}</td></tr>`; }).join("")}</tbody></table>
  ${chemicalFilterSection(name, d.info.cas)}
  ${rqBlock(d.rq as any[], name)}
  <h2>About this chemical</h2><p>For what ${esc(name)} is, how it is used, and what health agencies say about it, see the U.S. Agency for Toxic Substances and Disease Registry's <a href="https://wwwn.cdc.gov/TSP/ToxFAQs/ToxFAQsLanding.aspx" rel="nofollow">ToxFAQs</a> and EPA's <a href="https://iris.epa.gov/AtoZ/" rel="nofollow">IRIS assessments</a>, where one exists. Pounds released, by themselves, do not show the concentration of a chemical in air or water, or anyone's exposure.</p>`;
  const path = chemicalPath(name);
  const description = `Pounds of ${name} that facilities in ${COVERED} reported releasing to air, water and land each year, from the EPA Toxics Release Inventory, with the facilities that reported it.${hasFilterRow(name, d.info.cas) ? " Also: the federal drinking water limit and filter certifications." : ""}`;
  // Structured data (Earn the Answer W14): the page's yearly table as a Dataset, plus breadcrumbs. Only figures shown on the page.
  const jsonld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Chemicals", item: BASE + "/chemicals" }, { "@type": "ListItem", position: 2, name, item: BASE + path }] },
    { "@context": "https://schema.org", "@type": "Dataset", name: `${name}: releases reported by facilities in Louisiana parishes, ${lo}–${hi}`,
      description: `Yearly pounds of ${name} released to air, water and land that facilities in ${COVERED} reported to the EPA Toxics Release Inventory (facility-reported figures, compiled by EPA), with the facilities that reported it. Summed by ${SITE}.`,
      url: BASE + path, temporalCoverage: `${lo}/${hi}`, spatialCoverage: { "@type": "State", name: "Louisiana" }, isAccessibleForFree: true, inLanguage: "en-US",
      about: { "@type": "ChemicalSubstance", name, ...(d.info.cas ? { identifier: `CAS ${d.info.cas}` } : {}) },
      variableMeasured: ["Releases to air reported to EPA TRI (pounds)", "Releases to water reported to EPA TRI (pounds)", "Releases to land and injection reported to EPA TRI (pounds)", "Facilities reporting"],
      isBasedOn: SRC.tri, creator: { "@type": "Organization", name: SITE, url: BASE + "/" } },
  ];
  return page({ title: `${name}: releases reported in Louisiana parishes (EPA TRI)`, shortTitle: clip(name, 30) + ": releases in Louisiana parishes", path, body, description, jsonld });
}
// EPA's List of Lists entries for the chemical's CAS number. Shown as listed; never compared with the yearly TRI totals.
function rqBlock(rq: any[], name: string) {
  if (!rq.length) return "";
  const v = (s: any) => (s ? esc(String(s)) + (/^[\d,.]+$/.test(String(s)) ? " lb" : "") : "–");
  return `<h2>Federal reporting thresholds</h2><p class="sub">How much of ${esc(name)} triggers a federal report, as listed in EPA's Consolidated List of Lists.</p>
  <table><thead><tr><th>Name as listed</th><th class="n">${term("reportable-quantity", "CERCLA reportable quantity")}</th><th class="n">EPCRA 304 reportable quantity</th><th class="n">Clean Air Act 112(r) threshold quantity</th></tr></thead><tbody>
  ${rq.map(r => `<tr><td>${esc(r.name)}</td><td class="n">${v(r.cercla_rq)}</td><td class="n">${v(r.epcra_ehs_rq)}</td><td class="n">${v(r.caa_112r_tq)}</td></tr>`).join("")}</tbody></table>
  <p class="note">A reportable quantity is the amount which, if released within 24 hours, must be reported to the National Response Center and to state and local officials. A threshold quantity is the amount kept on site that requires a risk management plan. These are reporting triggers, not safety or health levels, and they apply to a single release or to amounts on hand, so they cannot be compared with the yearly TRI totals above. Source: <a href="${LOL_SRC.url}" rel="nofollow">${LOL_SRC.label}</a>${rq[0].version ? `, version of ${esc(rq[0].version)}` : ""}; the official lists are in the regulations (40 CFR 302.4, 40 CFR 355, 40 CFR 68).</p>`;
}
export async function chemicalSlugs() { return (await index()).map((r: any) => chemicalPath(r.chemical)); }
// Lowercased chemical name and normalized CAS -> chemical page path, for linking from the filters guide.
export async function chemLinkMap() {
  const m = new Map<string, string>();
  for (const r of await index()) { m.set(String(r.chemical).toLowerCase(), chemicalPath(r.chemical)); if (r.cas) m.set(normCas(String(r.cas)), chemicalPath(r.chemical)); }
  return m;
}
