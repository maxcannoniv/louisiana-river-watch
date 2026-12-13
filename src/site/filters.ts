// Home water and air filter information: a filters guide (/filters), a 1,4-dioxane filter page, and a short section on each chemical page.
// Every claim here was checked against its source in the fact-check sheet (Claude Doc "Filters and River Watch pollutants: fact-check sheet",
// reviewed by Max 2026-12-12). Rules: describe certifications and federal limits only; no brands, prices or "safe/protects" wording;
// attribute every figure; label River Watch inferences; never tie a facility's releases to a reader's need for a filter.
// Recheck every row quarterly (CHECKED below) and at once when: EPA finalizes the PFOA/PFOS deadline proposal, the lead action level
// changes (2027-11-01), NSF/ANSI 53 or 58 is revised, or any agency acts on a 1,4-dioxane drinking water limit.
import { page, BASE, SITE } from "./render.ts";
import { esc } from "./format.ts";

export const FILTERS_PATH = "/filters";
export const DIOXANE_FILTER_PATH = "/1-4-dioxane-water-filters";
export const CHECKED = "2026-12-12";
const CHECKED_TEXT = "December 12, 2026";

const a = (href: string, text: string) => `<a href="${esc(href)}" rel="nofollow">${text}</a>`;
export const SRC = {
  epaGuide: "https://www.epa.gov/system/files/documents/2024-11/ws-products-home-water-treatment-guide_508.pdf",
  npdwr: "https://www.epa.gov/ground-water-and-drinking-water/national-primary-drinking-water-regulations",
  epaPfas: "https://epa.gov/water-research/identifying-drinking-water-filters-certified-reduce-pfas",
  epaLead: "https://www.epa.gov/water-research/consumer-tool-identifying-pou-drinking-water-filters-certified-reduce-lead",
  ccr: "https://www.epa.gov/ccr/ccr-information-consumers",
  triFactors: "https://www.epa.gov/system/files/documents/2025-09/factors-to-consider_fall-2025.pdf",
  pfasFr: "https://www.federalregister.gov/documents/2026/05/20/2026-10086/extending-the-compliance-deadline-for-the-pfoa-and-pfos-maximum-contaminant-levels",
  nsf: "https://info.nsf.org/Certified/dwtu",
  nsfClaims: "https://www.nsf.org/consumer-resources/articles/contaminant-reduction-claims",
  hc: "https://www.canada.ca/en/health-canada/services/publications/healthy-living/guidelines-canadian-drinking-water-quality-guideline-1-4-dioxane.html",
  njdep: "https://www.nj.gov/dep/14-dioxane/docs/14-dioxane-faq.pdf",
  yale: "https://ysph.yale.edu/superfund-research-center/resources/faq-14-dioxane",
  airGuide: "https://www.epa.gov/indoor-air-quality-iaq/guide-air-cleaners-home",
  airTech: "https://19january2021snapshot.epa.gov/sites/static/files/2018-07/documents/residential_air_cleaners_-_a_technical_summary_3rd_edition.pdf",
  hepa: "https://www.epa.gov/indoor-air-quality-iaq/what-hepa-filter",
  merv: "https://epa.gov/indoor-air-quality-iaq/what-merv-rating",
  carb: "https://ww2.arb.ca.gov/air-cleaner-information-consumers",
  atsdr: "https://wwwn.cdc.gov/TSP/ToxFAQs/ToxFAQsLanding.aspx",
};

// ---------- checked data, one row per chemical ----------
type Air = "gas" | "volatile" | "particle";
type Row = { label: string; cas: string[]; names: string[]; mcl: string | null; mclNote?: string; nsf: string[]; nsfNote?: string; air?: Air; notes?: string[] };
const NO_MCL_NOTE = "States may set their own limits, and having no federal limit does not mean a chemical is harmless.";
export const ROWS: Row[] = [
  { label: "1,4-Dioxane", cas: ["123-91-1"], names: ["1,4-dioxane"], mcl: null, nsf: [],
    nsfNote: `Health Canada and New Jersey's Department of Environmental Protection have reported that, when they published their guidance, no home water treatment unit was certified to reduce 1,4-dioxane, and NSF's listings showed no such claim as of ${CHECKED_TEXT}. Certifications can change (${a(SRC.hc, "Health Canada")}, ${a(SRC.njdep, "NJ DEP")}).`,
    notes: [`More on what agencies say about reverse osmosis, carbon and boiling: <a href="${DIOXANE_FILTER_PATH}">Do water filters remove 1,4-dioxane?</a>`] },
  { label: "Benzene", cas: ["71-43-2"], names: ["benzene"], mcl: "5 micrograms per liter (parts per billion)", nsf: ["NSF/ANSI 53"], air: "volatile" },
  { label: "1,2-Dichloroethane", cas: ["107-06-2"], names: ["1,2-dichloroethane"], mcl: "5 micrograms per liter", nsf: ["NSF/ANSI 53", "NSF/ANSI 58"] },
  { label: "Carbon tetrachloride", cas: ["56-23-5"], names: ["carbon tetrachloride"], mcl: "5 micrograms per liter", nsf: ["NSF/ANSI 53"] },
  { label: "Styrene", cas: ["100-42-5"], names: ["styrene"], mcl: "100 micrograms per liter", nsf: ["NSF/ANSI 53", "NSF/ANSI 58"] },
  { label: "Ethylbenzene", cas: ["100-41-4"], names: ["ethylbenzene"], mcl: "700 micrograms per liter", nsf: ["NSF/ANSI 53"] },
  { label: "Toluene", cas: ["108-88-3"], names: ["toluene"], mcl: "1,000 micrograms per liter", nsf: ["NSF/ANSI 53"] },
  { label: "Xylenes", cas: ["1330-20-7"], names: ["xylene (mixed isomers)", "xylenes"], mcl: "10,000 micrograms per liter (total xylenes)", nsf: ["NSF/ANSI 53", "NSF/ANSI 58"] },
  { label: "Vinyl chloride", cas: ["75-01-4"], names: ["vinyl chloride"], mcl: "2 micrograms per liter", nsf: [], air: "gas" },
  { label: "Ethylene oxide", cas: ["75-21-8"], names: ["ethylene oxide"], mcl: null, nsf: [], air: "gas" },
  { label: "Chloroprene", cas: ["126-99-8"], names: ["chloroprene"], mcl: null, nsf: [], air: "volatile" },
  { label: "1,3-Butadiene", cas: ["106-99-0"], names: ["1,3-butadiene"], mcl: null, nsf: [], air: "gas" },
  { label: "Formaldehyde", cas: ["50-00-0"], names: ["formaldehyde"], mcl: null, nsf: [], air: "gas",
    notes: [`EPA's technical summary on home air cleaners says activated carbon is not especially effective for formaldehyde (${a(SRC.airTech, "EPA, 2018")}).`] },
  { label: "Ammonia", cas: ["7664-41-7"], names: ["ammonia"], mcl: null, nsf: [], air: "gas" },
  { label: "Ethylene glycol", cas: ["107-21-1"], names: ["ethylene glycol"], mcl: null, nsf: [] },
  { label: "Methanol", cas: ["67-56-1"], names: ["methanol"], mcl: null, nsf: [] },
  { label: "Nitrate compounds", cas: ["N511"], names: ["nitrate compounds"], mcl: "10 milligrams per liter, measured as nitrogen", nsf: ["NSF/ANSI 58"],
    nsfNote: `The claim is listed as nitrate/nitrite reduction under NSF/ANSI 58, the reverse osmosis standard. EPA's home treatment guide says carbon filtration does not remove nitrate (${a(SRC.epaGuide, "EPA, 2024")}).` },
  { label: "Mercury", cas: ["7439-97-6", "N458"], names: ["mercury", "mercury compounds"], mcl: "2 micrograms per liter (inorganic mercury)", nsf: ["NSF/ANSI 53"] },
  { label: "Arsenic", cas: ["7440-38-2", "N020"], names: ["arsenic", "arsenic compounds"], mcl: "10 micrograms per liter", nsf: ["NSF/ANSI 53", "NSF/ANSI 58"] },
  { label: "Chromium", cas: ["7440-47-3", "N090"], names: ["chromium", "chromium compounds"], mcl: "100 micrograms per liter (total chromium)", nsf: ["NSF/ANSI 53", "NSF/ANSI 58"], air: "particle" },
  { label: "Lead", cas: ["7439-92-1", "N420"], names: ["lead", "lead compounds"], mcl: null,
    mclNote: `Lead has no MCL. EPA regulates it with a treatment technique and an action level of 15 micrograms per liter, which drops to 10 on November 1, 2027 (${a(SRC.npdwr, "EPA")}). An action level is a trigger for utility action, not a safe level.`,
    nsf: ["NSF/ANSI 53", "NSF/ANSI 58"], air: "particle", notes: [`EPA keeps a ${a(SRC.epaLead, "tool for finding filters certified to reduce lead")}.`] },
  { label: "PFOA and PFOS", cas: ["335-67-1", "1763-23-1"], names: ["perfluorooctanoic acid", "perfluorooctane sulfonic acid", "pfoa", "pfos"], mcl: "4 parts per trillion each",
    mclNote: `EPA's MCLs are 4 parts per trillion each. In May 2026 EPA proposed letting water systems that request an exemption comply by April 26, 2031 instead of 2029; as of ${CHECKED_TEXT} no final rule was found (${a(SRC.pfasFr, "Federal Register")}).`,
    nsf: ["NSF/ANSI 53"], notes: [`EPA says home carbon, ion exchange and reverse osmosis units it studied "can greatly reduce PFAS" (${a(SRC.epaPfas, "EPA")}).`] },
];
export const normCas = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/^0+/, "");
const BY_CAS = new Map<string, Row>(); const BY_NAME = new Map<string, Row>();
for (const r of ROWS) { r.cas.forEach(c => BY_CAS.set(normCas(c), r)); r.names.forEach(n => BY_NAME.set(n.toLowerCase(), r)); }
export function filterRow(name: string, cas?: string | null): Row | null {
  return (cas && BY_CAS.get(normCas(cas))) || BY_NAME.get(name.toLowerCase().trim()) || null;
}

// ---------- shared wording ----------
// TRI names are title case ("Benzene"); lowercase them mid-sentence, keep acronyms and names starting with a digit as they are.
const low = (n: string) => /^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n;
const cap = (n: string) => n ? n[0].toUpperCase() + n.slice(1) : n;
const NOT_ADVICE = `This is not health advice. For questions about health, contact a doctor, the ${a("https://ldh.la.gov/", "Louisiana Department of Health")} or the federal ${a(SRC.atsdr, "Agency for Toxic Substances and Disease Registry")}.`;
const airLine = (name: string, air: Air) => air === "particle"
  ? `${esc(cap(name))} may be emitted as particles. HEPA filters and well-rated HVAC (furnace) filters capture airborne particles; results depend on particle size, filter efficiency and how the system is run (${a(SRC.airGuide, "EPA")}).`
  : `${esc(cap(name))} is ${air === "gas" ? "a gas" : "a volatile liquid, which evaporates readily,"} at room temperature. HEPA, MERV and CADR ratings describe particle filtration, and EPA says there is no widely used performance rating for filters that remove gases (${a(SRC.airGuide, "EPA Guide to Air Cleaners in the Home")}). So no rating shows how much ${esc(low(name))} a home air cleaner removes. This last point is River Watch's reading of EPA's guidance.`;
const nsfLine = (name: string, r: Row) => {
  const claim = r.nsf.length
    ? `NSF's certified product listings include ${esc(low(name))} reduction claims under ${r.nsf.join(" and ")} (${a(SRC.nsf, "NSF listings")}). A product is certified only for the claims on its own listing, so check the listing or the product's performance data sheet for this chemical.`
    : `NSF's certified product listings show no reduction claim for ${esc(low(name))} as of ${CHECKED_TEXT} (${a(SRC.nsf, "NSF listings")}). That does not prove no filter can reduce it; it means no certification says so.`;
  return r.nsfNote ? (r.nsf.length ? `${claim} ${r.nsfNote}` : r.nsfNote) : claim;
};

// ---------- section on each chemical page ----------
export function chemicalFilterSection(name: string, cas?: string | null): string {
  const r = filterRow(name, cas);
  if (!r) return `<h2>Home water and air filters</h2><p>River Watch has not yet checked drinking water limits or filter certifications for ${esc(low(name))}. For what water filter certifications and air cleaner ratings do and do not cover, see the <a href="${FILTERS_PATH}">filters guide</a>. To look up certified water filters by contaminant, use ${a(SRC.nsf, "NSF's listings")}.</p>`;
  const mcl = r.mclNote ?? (r.mcl ? `EPA's maximum contaminant level (MCL) for ${esc(low(name))} in public drinking water is ${r.mcl} (${a(SRC.npdwr, "EPA")}).` : `${esc(cap(name))} has no federal drinking water MCL (${a(SRC.npdwr, "EPA's list")}). ${NO_MCL_NOTE}`);
  return `<h2>Home water and air filters</h2><p class="sub">What federal limits and filter certifications say about this chemical. Last checked ${CHECKED_TEXT}.</p>
  <p><strong>Drinking water limit.</strong> ${mcl}</p>
  <p><strong>Water filter certifications.</strong> ${nsfLine(name, r)}</p>
  ${r.air ? `<p><strong>Air cleaners.</strong> ${airLine(name, r.air)}</p>` : ""}
  ${(r.notes || []).map(n => `<p>${n}</p>`).join("")}
  <p class="note">These lines describe certifications and federal limits, not the level of ${esc(low(name))} in any home's water or air; the release figures above do not show that either, and they do not show whether anyone's health has been affected. Public water systems send customers a yearly water quality report listing regulated contaminants found (${a(SRC.ccr, "EPA")}). ${NOT_ADVICE} More: <a href="${FILTERS_PATH}">water and air filter certifications, explained</a>.</p>`;
}
export const hasFilterRow = (name: string, cas?: string | null) => !!filterRow(name, cas);

const articleLd = (path: string, headline: string, description: string, citations: string[]) => ({
  "@context": "https://schema.org", "@type": "Article", headline, description, url: BASE + path, mainEntityOfPage: BASE + path,
  datePublished: CHECKED, dateModified: CHECKED, inLanguage: "en-US", isAccessibleForFree: true,
  author: { "@type": "Organization", name: SITE, url: BASE + "/" }, publisher: { "@type": "Organization", name: SITE, url: BASE + "/" },
  citation: citations,
});

// ---------- /filters guide ----------
export function filtersGuidePage(chemLinks: Map<string, string>): string {
  const title = "Water and air filter certifications, explained";
  const desc = "What NSF/ANSI water filter certifications and HEPA, MERV, CADR and CARB air cleaner ratings cover, and what they show for chemicals reported in the Louisiana parishes this site covers. Sourced to EPA and others.";
  const yes = (r: Row) => r.nsf.length ? r.nsf.join(", ") : "None found";
  const airCell = (r: Row) => r.air === "particle" ? "Particle ratings apply" : r.air ? "No rating for gases" : "Not checked";
  const rows = ROWS.map(r => { const href = r.names.map(n => chemLinks.get(n)).find(Boolean) || r.cas.map(c => chemLinks.get(normCas(c))).find(Boolean);
    return `<tr><td>${href ? `<a href="${esc(href)}">${esc(r.label)}</a>` : esc(r.label)}</td><td>${r.mcl ? esc(r.mcl.replace(/ \(.*\)$/, "")) : r.label === "Lead" ? "Action level, not an MCL" : "No federal MCL"}</td><td>${yes(r)}</td><td>${airCell(r)}</td></tr>`; }).join("");
  const body = `<h1>Water and air filter certifications, explained</h1>
  <p class="lead">Water filters are certified one contaminant at a time, against NSF/ANSI standards, by independent bodies rather than by EPA. Air cleaner ratings (HEPA, MERV and CADR) measure particles only; EPA says no widely used rating exists for filters that remove gases. Neither tells you what is in your own water or air. This page explains what each label covers, using EPA and other agency sources. Last checked ${CHECKED_TEXT}.</p>

  <h2>What does a water filter certification mean?</h2>
  <p>EPA advises choosing a filter certified for the specific contaminant you want to reduce, and checking the product's performance data sheet to confirm the contaminant is listed (${a(SRC.epaGuide, "EPA home water treatment guide, 2024")}). Independent bodies, including CSA Group, IAPMO, NSF, UL and WQA, do the certifying, not EPA (${a(SRC.epaPfas, "EPA")}).</p>
  <table><thead><tr><th>Standard</th><th>What it covers</th></tr></thead><tbody>
  <tr><td>NSF/ANSI 42</td><td>Aesthetic effects, such as taste and odor</td></tr>
  <tr><td>NSF/ANSI 53</td><td>Health effects (many carbon and other filters)</td></tr>
  <tr><td>NSF/ANSI 58</td><td>Reverse osmosis systems</td></tr>
  <tr><td>NSF/ANSI 62</td><td>Distillation systems</td></tr>
  <tr><td>NSF/ANSI 401</td><td>Emerging compounds and incidental contaminants</td></tr>
  <tr><td>NSF/ANSI 55</td><td>Ultraviolet treatment for microorganisms</td></tr></tbody></table>
  <p class="note">Source: ${a(SRC.epaGuide, "EPA home water treatment guide, November 2024")}. A product is certified only for the reduction claims on its own listing, not for everything its standard covers.</p>
  <ul><li>EPA warns that systems that are not maintained, such as cartridges not replaced on schedule, may make water quality worse (${a(SRC.epaGuide, "EPA")}).</li>
  <li>EPA says carbon filtration does not remove nitrate, bacteria or dissolved minerals (${a(SRC.epaGuide, "EPA")}).</li>
  <li>A performance data sheet reports lab results at set test concentrations, not results in a particular home. Sheets can come from independent certification testing or from the maker's own testing, and should say which.</li></ul>

  <h2>Chemicals on this site with checked filter information</h2>
  <p>For each chemical below, River Watch checked EPA's drinking water limits and NSF's listed reduction claims. Open a chemical for the details and sources. Chemicals not listed have not been checked yet.</p>
  <table><thead><tr><th>Chemical</th><th>Federal drinking water MCL</th><th>NSF reduction claim</th><th>Air cleaner ratings</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="note">Sources: ${a(SRC.npdwr, "EPA National Primary Drinking Water Regulations")}; ${a(SRC.nsf, "NSF certified product listings")} and ${a(SRC.nsfClaims, "NSF's guide to reduction claims")}; for 1,4-dioxane, ${a(SRC.hc, "Health Canada")} and ${a(SRC.njdep, "NJ DEP")}. "None found" means no claim appears in NSF's listings as of ${CHECKED_TEXT}; it does not prove no filter can reduce the chemical. "No rating for gases" is River Watch's reading of EPA's air cleaner guidance, applied to chemicals that are gases or volatile liquids at room temperature.</p>

  <h2>Do air purifiers remove chemical gases?</h2>
  <p>No rating tells you. EPA says the CADR rating on portable air cleaners "is for particles only," and that there are no widely used performance rating systems for filters that remove gases (${a(SRC.airGuide, "EPA Guide to Air Cleaners in the Home")}).</p>
  <ul><li><strong>HEPA:</strong> as defined by the U.S. Department of Energy, a HEPA filter is designed to capture at least 99.97% of particles 0.3 microns in size under its test conditions (${a(SRC.hepa, "EPA")}). EPA notes there is no widely accepted definition of HEPA performance for consumer products (${a(SRC.airTech, "EPA, 2018")}).</li>
  <li><strong>MERV:</strong> rates furnace and HVAC filters from 1 to 16 on capture of particles 0.3 to 10 microns, using an ASHRAE test (${a(SRC.merv, "EPA")}). EPA recommends at least MERV 13, or as high as the system allows (${a(SRC.airGuide, "EPA")}).</li>
  <li><strong>CADR:</strong> measures particle removal. EPA's sizing chart suggests at least 65 for a 100-square-foot room with 8-foot ceilings (${a(SRC.airGuide, "EPA")}).</li>
  <li><strong>Activated carbon:</strong> EPA says carbon filters can remove gases "provided that there is a large amount of material used in the filter" (${a(SRC.airGuide, "EPA")}). They have a finite capacity, must be replaced, can release some captured gases once saturated, and are not especially effective for formaldehyde (${a(SRC.airTech, "EPA, 2018")}).</li>
  <li><strong>Other technologies:</strong> EPA says research has not shown plasma, photocatalytic (PCO) or UV units remove gases effectively in homes, and PCO units have been shown to produce formaldehyde, acetaldehyde, nitrogen dioxide and carbon monoxide (${a(SRC.airGuide, "EPA")}; ${a(SRC.airTech, "EPA, 2018")}).</li>
  <li><strong>Ozone generators:</strong> EPA says no federal agency has approved ozone generators sold as air cleaners for use in occupied spaces (${a(SRC.airGuide, "EPA")}).</li>
  <li><strong>CARB certification:</strong> California's certification means a device passed electrical safety testing and, for electronic units, an ozone emission limit of 0.050 ppm. It is not a rating of how well the device cleans air (${a(SRC.carb, "California Air Resources Board")}).</li></ul>
  <p>EPA also says no air cleaner or filter will remove all pollutants in a home, and that reducing sources and ventilating with clean outdoor air are the most effective steps (${a(SRC.airGuide, "EPA")}).</p>

  <h2>What a filter label cannot tell you</h2>
  <div class="box"><p>Certifications describe what a device did in a test. They do not tell you what is in your own water or air. The release figures on this site do not either: EPA says Toxics Release Inventory data alone do not show whether, or how much, anyone is exposed (${a(SRC.triFactors, "EPA, 2025")}). Whether any release reported on this site has affected anyone's health is not known. For public water, the water system's yearly Consumer Confidence Report lists regulated contaminants found in its water (${a(SRC.ccr, "EPA")}).</p><p>${NOT_ADVICE} River Watch does not recommend or review products.</p></div>

  <h2>Sources</h2><ul>
  <li>${a(SRC.epaGuide, "EPA, Home Water Treatment guide (November 2024)")}</li>
  <li>${a(SRC.npdwr, "EPA, National Primary Drinking Water Regulations")}</li>
  <li>${a(SRC.epaPfas, "EPA, Identifying drinking water filters certified to reduce PFAS")}</li>
  <li>${a(SRC.epaLead, "EPA, Consumer tool for filters certified to reduce lead")}</li>
  <li>${a(SRC.ccr, "EPA, Consumer Confidence Report information for consumers")}</li>
  <li>${a(SRC.triFactors, "EPA, Factors to Consider When Using TRI Data (2025)")}</li>
  <li>${a(SRC.nsf, "NSF, certified drinking water treatment product listings")}</li>
  <li>${a(SRC.nsfClaims, "NSF, contaminant reduction claims guide")}</li>
  <li>${a(SRC.airGuide, "EPA, Guide to Air Cleaners in the Home")}</li>
  <li>${a(SRC.airTech, "EPA, Residential Air Cleaners: A Technical Summary, 3rd edition (July 2018)")}</li>
  <li>${a(SRC.hepa, "EPA, What is a HEPA filter?")}</li>
  <li>${a(SRC.merv, "EPA, What is a MERV rating?")}</li>
  <li>${a(SRC.carb, "California Air Resources Board, air cleaner information for consumers")}</li></ul>
  <p class="note">Last checked ${CHECKED_TEXT}. Standards and rules change, and this page is rechecked at least every three months.</p>`;
  return page({ title, fullTitle: true, path: FILTERS_PATH, description: desc, body,
    jsonld: articleLd(FILTERS_PATH, title, desc, [SRC.epaGuide, SRC.npdwr, SRC.nsf, SRC.airGuide, SRC.airTech, SRC.hepa, SRC.merv, SRC.carb]) });
}

// ---------- 1,4-dioxane filter page ----------
export function dioxaneFilterPage(dowPath: string, regionPath: string): string {
  const title = "Do water filters remove 1,4-dioxane? What agencies say";
  const desc = "What Health Canada, New Jersey's environmental agency and researchers have said about home water filters and 1,4-dioxane: certification, reverse osmosis, carbon and boiling, with sources. Not health advice.";
  const body = `<h1>Do water filters remove 1,4-dioxane? What agencies say</h1>
  <p class="lead">Health Canada and New Jersey's Department of Environmental Protection have reported that, when they published their guidance, no home water filter was certified to reduce 1,4-dioxane, and NSF's listings showed no such claim when River Watch checked. Health Canada says reverse osmosis at the tap may remove it, while ordinary carbon filtration removes it poorly at utility scale. New Jersey's agency says boiling does not remove it. There is no federal drinking water limit for it. Whether the releases reported in the river parishes have affected anyone's health is not known. Last checked ${CHECKED_TEXT}.</p>

  <h2>Is any home filter certified for 1,4-dioxane?</h2>
  <p>None had been certified when these agencies published their guidance. Health Canada says "there are no certified residential treatment units for the reduction of 1,4-dioxane," and that 1,4-dioxane is not included in the performance requirements of the NSF/ANSI standards (${a(SRC.hc, "Health Canada")}). New Jersey's Department of Environmental Protection says no home water treatment devices have been certified for its removal by NSF or UL (${a(SRC.njdep, "NJ DEP, 2021")}). NSF's list of reduction claims also had no 1,4-dioxane entry as of ${CHECKED_TEXT}. These statements can change as products are tested, so check NSF's listings for the current position (${a(SRC.nsf, "NSF listings")}).</p>

  <h2>What do agencies say about reverse osmosis and carbon filters?</h2>
  <ul><li><strong>Reverse osmosis at the tap:</strong> Health Canada says available data suggest 1,4-dioxane "may be effectively removed by reverse osmosis at the point of use." It still suggests units certified to NSF/ANSI 58, for material safety; that certification is not a 1,4-dioxane reduction claim (${a(SRC.hc, "Health Canada")}).</li>
  <li><strong>At water-utility scale:</strong> Health Canada reports that granular activated carbon removes 0 to 35%, reverse osmosis removed about 90% in pilot tests (full-scale data are lacking), and advanced oxidation routinely removes more than 99% (${a(SRC.hc, "Health Canada")}). Plant results depend on water chemistry, treatment dose and operation.</li>
  <li><strong>Home options compared by researchers:</strong> Yale's Superfund Research Center rates under-sink reverse osmosis the best current home option, pitcher and faucet carbon filters as partial removal that declines over the filter's life, and whole-house filters as not removing it below EPA's health advisory level (${a(SRC.yale, "Yale Superfund Research Center")}). This is a university comparison, not a certification.</li></ul>

  <h2>Does boiling water remove 1,4-dioxane?</h2>
  <p>New Jersey's Department of Environmental Protection says 1,4-dioxane "is not removed from water by boiling" (${a(SRC.njdep, "NJ DEP")}).</p>

  <h2>Is there a drinking water limit for 1,4-dioxane?</h2>
  <ul><li><strong>United States:</strong> EPA has no maximum contaminant level (MCL) for 1,4-dioxane (${a(SRC.npdwr, "EPA's list of regulated contaminants")}).</li>
  <li><strong>Canada:</strong> Health Canada's maximum acceptable concentration is 50 micrograms per liter (${a(SRC.hc, "Health Canada")}).</li>
  <li><strong>New Jersey:</strong> as of December 2021, the state had accepted a recommended limit of 0.33 micrograms per liter and was starting rulemaking (${a(SRC.njdep, "NJ DEP, 2021")}). River Watch has not confirmed the rule's current status.</li></ul>

  <h2>What about the releases reported in the river parishes?</h2>
  <p>Facilities in the Louisiana river parishes report 1,4-dioxane releases to EPA's Toxics Release Inventory. See <a href="${regionPath}">all river-parish 1,4-dioxane reports</a> and <a href="${dowPath}">the Union Carbide (Dow) Hahnville plant's records</a>.</p>
  <div class="box"><p><strong>Health effects are not known.</strong> Whether the 1,4-dioxane releases reported in the river parishes have affected anyone's health has not been established. Reported release quantities do not show the concentration of 1,4-dioxane in anyone's tap water or air, or whether anyone was exposed (${a(SRC.triFactors, "EPA, 2025")}). River Watch has not yet searched state drinking water records for 1,4-dioxane. Public water systems send customers a yearly water quality report listing regulated contaminants found (${a(SRC.ccr, "EPA")}); because 1,4-dioxane has no federal MCL, it may not appear there.</p><p>${NOT_ADVICE} River Watch does not recommend or review products.</p></div>
  <p>For other chemicals, and for air cleaners: <a href="${FILTERS_PATH}">water and air filter certifications, explained</a>.</p>

  <h2>Sources</h2><ul>
  <li>${a(SRC.hc, "Health Canada, Guidelines for Canadian Drinking Water Quality: 1,4-Dioxane")}</li>
  <li>${a(SRC.njdep, "New Jersey DEP, 1,4-Dioxane frequently asked questions (2021)")}</li>
  <li>${a(SRC.yale, "Yale Superfund Research Center, 1,4-dioxane FAQ")}</li>
  <li>${a(SRC.nsf, "NSF, certified drinking water treatment product listings")}</li>
  <li>${a(SRC.npdwr, "EPA, National Primary Drinking Water Regulations")}</li>
  <li>${a(SRC.triFactors, "EPA, Factors to Consider When Using TRI Data (2025)")}</li>
  <li>${a(SRC.ccr, "EPA, Consumer Confidence Report information for consumers")}</li></ul>
  <p class="note">Last checked ${CHECKED_TEXT}. Rechecked at least every three months.</p>`;
  return page({ title, fullTitle: true, path: DIOXANE_FILTER_PATH, description: desc, body,
    jsonld: { ...articleLd(DIOXANE_FILTER_PATH, title, desc, [SRC.hc, SRC.njdep, SRC.yale, SRC.nsf, SRC.npdwr]), about: [{ "@type": "Thing", name: "1,4-Dioxane", identifier: "CAS 123-91-1" }] } });
}
