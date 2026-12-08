// Plain-language layer: what each record type is, a glossary of the terms the records use, and inline links to it.
// Definitions are quoted or closely adapted from the agency pages linked beside each one. They say what a term
// means in the source data, never what a number "means" for anyone's health or conduct.
import { esc } from "./format.ts";

// One or two sentences per record type, the same text wherever the type appears.
export const WHAT_IS: Record<string, string> = {
  tri: "Each year, industrial facilities above set size and chemical-use thresholds must tell EPA how many pounds of certain listed chemicals they released or managed as waste. These are the facility's own figures, which EPA compiles and publishes as the Toxics Release Inventory (TRI).",
  echo: "A step a government agency recorded about a facility's compliance with an environmental law, such as a notice of violation, an order or a settlement, as listed in EPA's ECHO database. A listing is not a court finding.",
  nrc: "When someone sees or causes an oil or chemical release, they can call the National Response Center, run by the U.S. Coast Guard. This is the record of that first call. The NRC passes it to the agencies that respond; it has not been checked when it is published.",
};
export const whatIs = (kind: string) => `<p class="whatis"><span class="wl">What is this?</span> ${WHAT_IS[kind]} <a href="/glossary#${kind}">More</a></p>`;

type Src = { label: string; url: string };
const TRI_TERMS: Src = { label: "EPA, Common TRI terms", url: "https://www.epa.gov/toxics-release-inventory-tri-program/common-tri-terms" };
const TRI_GUIDE: Src = { label: "EPA, TRI Basic Data Files guide", url: "https://www.epa.gov/toxics-release-inventory-tri-program/tri-basic-data-files-guide" };
const ECHO_DEFS: Src = { label: "EPA, Informal and formal actions: guidance on portrayal in ECHO", url: "https://www.epa.gov/compliance/informal-and-formal-actions-summary-guidance-and-portrayal-epa-websites" };
const NRC_SRC: Src = { label: "National Response Center", url: "https://nrc.uscg.mil/" };
const EFF_SRC: Src = { label: "EPA ECHO, Effluent Charts help", url: "https://echo.epa.gov/help/reports/effluent-charts-help" };
const DFR_SRC: Src = { label: "EPA ECHO, Detailed Facility Report data dictionary", url: "https://echo.epa.gov/help/reports/dfr-data-dictionary" };
export const LOL_SRC: Src = { label: "EPA, Consolidated List of Lists", url: "https://www.epa.gov/epcra/consolidated-list-lists" };
const RQ_SRC: Src = { label: "EPA, Hazardous substance designations and release notifications", url: "https://www.epa.gov/epcra/hazardous-substance-designations-and-release-notifications" };

export type Term = { id: string; term: string; def: string; src: Src; group: string };
export const GLOSSARY: Term[] = [
  { group: "Record types", id: "tri", term: "Toxics Release Inventory (TRI)", def: WHAT_IS.tri, src: TRI_TERMS },
  { group: "Record types", id: "nrc", term: "NRC report", def: WHAT_IS.nrc, src: NRC_SRC },
  { group: "Record types", id: "echo", term: "Enforcement record (ECHO)", def: WHAT_IS.echo, src: { label: "EPA ECHO", url: "https://echo.epa.gov/" } },
  { group: "Chemical releases (TRI)", id: "release", term: "Release", def: "EPA uses \"release\" for the different ways toxic chemicals from industrial facilities enter the air, water and land. In TRI it includes permitted discharges and disposal on site, not only accidents.", src: TRI_TERMS },
  { group: "Chemical releases (TRI)", id: "fugitive-air", term: "Fugitive air", def: "Releases to air that do not go through a confined air stream, such as equipment leaks, building ventilation and evaporation.", src: TRI_TERMS },
  { group: "Chemical releases (TRI)", id: "stack-air", term: "Stack air", def: "Releases to air through confined air streams, such as stacks, vents, ducts or pipes. EPA also calls these point-source air emissions.", src: TRI_TERMS },
  { group: "Chemical releases (TRI)", id: "water", term: "Releases to water", def: "Discharges to streams, rivers, lakes, oceans and other bodies of water, as the facility reports them on its TRI form.", src: TRI_TERMS },
  { group: "Chemical releases (TRI)", id: "underground-injection", term: "Underground injection", def: "Fluids injected into wells below the lowest underground source of drinking water. TRI counts this as a release to land.", src: TRI_TERMS },
  { group: "Chemical releases (TRI)", id: "land", term: "Land and underground injection", def: "On this site: the part of a facility's on-site release total that did not go to air or water, such as landfills, surface impoundments and injection wells.", src: TRI_TERMS },
  { group: "Chemical releases (TRI)", id: "on-site", term: "Total on-site release", def: "Everything the facility reported releasing at its own site: air, water and land, including underground injection.", src: TRI_GUIDE },
  { group: "Chemical releases (TRI)", id: "off-site", term: "Off-site transfer", def: "Chemical-containing waste shipped to a location physically separate from the reporting facility, for disposal, treatment, recycling or energy recovery.", src: TRI_TERMS },
  { group: "Chemical releases (TRI)", id: "carcinogen-flag", term: "TRI carcinogen flag", def: "A yes/no field in EPA's TRI data that marks chemicals EPA lists as OSHA carcinogens. It describes the chemical's classification, not the effect of any particular release.", src: TRI_GUIDE },
  { group: "Chemical releases (TRI)", id: "pbt", term: "PBT flag", def: "A field in EPA's TRI data marking chemicals EPA classifies as persistent, bioaccumulative and toxic. It describes the chemical, not any particular release.", src: TRI_GUIDE },
  { group: "Chemical releases (TRI)", id: "pfas", term: "PFAS flag", def: "A field in EPA's TRI data marking per- and polyfluoroalkyl substances on the TRI list.", src: TRI_GUIDE },
  { group: "Chemical releases (TRI)", id: "form-r", term: "Form R and Form A", def: "The two TRI forms. Form R reports quantities. Form A is a shorter certification some facilities may file instead when their amounts are below set limits, so it carries no quantities.", src: TRI_GUIDE },
  { group: "Enforcement (ECHO)", id: "formal-action", term: "Formal enforcement action", def: "An agency action with legal consequences, such as an administrative order, consent agreement, penalty order or court case. It may or may not include a penalty. A listing is not by itself a finding that a law was violated.", src: ECHO_DEFS },
  { group: "Enforcement (ECHO)", id: "notice", term: "Notice (informal action)", def: "An agency letter such as a notice of violation or warning letter. It sets out the agency's view and asks for a response; it is not a final determination.", src: ECHO_DEFS },
  { group: "Enforcement (ECHO)", id: "penalty", term: "Penalty listed", def: "The penalty amount ECHO lists for a formal action. \"None listed\" means ECHO shows $0 or no amount; it does not say whether a penalty was later assessed elsewhere.", src: { label: "EPA ECHO", url: "https://echo.epa.gov/" } },
  { group: "Enforcement (ECHO)", id: "statute", term: "Statute", def: "The law an action was taken under: the Clean Air Act (CAA), Clean Water Act (CWA), Resource Conservation and Recovery Act (RCRA, hazardous waste) or Safe Drinking Water Act (SDWA).", src: { label: "EPA ECHO", url: "https://echo.epa.gov/" } },
  { group: "Inspections and water permits (ECHO)", id: "inspection", term: "Inspection (as listed)", def: "A compliance inspection or evaluation that EPA or a state agency such as LDEQ recorded for a facility under the Clean Air Act, Clean Water Act or hazardous-waste law (RCRA). A listing records that an inspection took place; it does not say what the inspection found.", src: DFR_SRC },
  { group: "Inspections and water permits (ECHO)", id: "dmr", term: "Discharge monitoring report (DMR)", def: "A report that a facility with a Clean Water Act (NPDES) permit files, usually monthly, giving the amounts or concentrations of pollutants it measured in its wastewater discharge, next to the limits in its permit.", src: EFF_SRC },
  { group: "Inspections and water permits (ECHO)", id: "dmr-exceedance", term: "Value above a permit limit", def: "A value a facility reported on its own DMR that is higher than the limit in its permit (or lower than a minimum limit, such as for pH), as ECHO marks it. ECHO counts these as effluent violations; this site lists them as reported and does not assess them.", src: EFF_SRC },
  { group: "Inspections and water permits (ECHO)", id: "npdes", term: "NPDES permit", def: "The Clean Water Act permit that sets limits on what a facility may discharge to water. In Louisiana, LDEQ issues these permits (LPDES).", src: EFF_SRC },
  { group: "Incident reports (NRC)", id: "reached-water", term: "Reached water (as reported)", def: "The caller's answer, at the time of the call, to whether the material reached water. It is not a confirmed finding.", src: NRC_SRC },
  { group: "Incident reports (NRC)", id: "reportable-quantity", term: "Reportable quantity", def: "The amount of a hazardous substance which, if released within 24 hours, must be reported to the National Response Center under federal law (CERCLA). It is a reporting trigger, not a permit limit or a safety level. EPA lists it in its Consolidated List of Lists.", src: RQ_SRC },
];
const BY_ID = new Map(GLOSSARY.map(t => [t.id, t]));
// Labels used in record "key facts" lists that have a glossary entry.
export const LABEL_TERM: Record<string, string> = {
  "Fugitive air": "fugitive-air", "Stack air": "stack-air", "Water": "water", "Underground injection": "underground-injection", "Total on-site release": "on-site",
  "Off-site transfers": "off-site", "Form type": "form-r", "Statute": "statute", "Penalty (as listed)": "penalty", "Record type in ECHO": "formal-action",
};
// A term linked to its glossary entry, with the definition as a hover title.
export const term = (id: string, text?: string) => { const t = BY_ID.get(id); if (!t) return esc(text ?? id);
  return `<a class="gl" href="/glossary#${t.id}" title="${esc(t.def)}">${esc(text ?? t.term)}</a>`; };

export function glossaryBody() {
  const groups = [...new Set(GLOSSARY.map(t => t.group))];
  return `<h1>Glossary</h1><p class="lead">What the terms in these government records mean. Each definition is quoted or closely adapted from the agency source linked under it.</p>
  ${groups.map(g => `<h2>${esc(g)}</h2><dl class="gloss">${GLOSSARY.filter(t => t.group === g).map(t => `<dt id="${t.id}">${esc(t.term)}</dt><dd>${esc(t.def)} <span class="note">Source: <a href="${esc(t.src.url)}" rel="nofollow">${esc(t.src.label)}</a></span></dd>`).join("")}</dl>`).join("")}
  <p class="note">See also <a href="/about#interpret">how to interpret this information</a>.</p>`;
}
export const EXPLAIN_CSS = `.whatis{font:.9rem/1.5 var(--sans);color:var(--ink2);margin:.4em 0 1em;padding-left:12px;border-left:1px solid var(--muted)}.whatis .wl{font-weight:600;color:var(--ink)}
a.gl{color:inherit;text-decoration:underline dotted;text-decoration-color:var(--muted);text-underline-offset:3px}a.gl:hover{color:var(--link)}
dl.gloss{margin:0;max-width:46em}dl.gloss dt{font-style:italic;margin-top:14px}dl.gloss dd{margin:2px 0 0}
.how{font:12px/1.5 var(--sans);color:var(--muted);margin:4px 0 0}
.mt td.sp{width:1%;white-space:nowrap}.mt td.yrs{white-space:nowrap}.mt .pl{display:block;font:.78rem/1.35 var(--sans);color:var(--muted)}
.trio{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:36px;padding-top:18px;border-top:1px solid var(--rule);margin:0 0 22px}.trio h2{font-size:1.12rem;margin:0 0 6px}
.trio .hl{margin:0 0 4px}.trio .hl b{font-weight:400;font-size:1.7rem}.trio .hl span{display:block;font:.8rem var(--sans);color:var(--muted)}.trio .note{font-size:.8rem;margin:.5em 0 0}
tr.grp th{font:600 .82rem var(--sans);color:var(--ink);padding-top:14px;border-bottom:1px solid var(--line)}
@media (max-width:860px){.trio{grid-template-columns:minmax(0,1fr);gap:26px}}
ul.qs{list-style:none;padding:0;margin:6px 0 0;columns:2;column-gap:36px;max-width:none}ul.qs li{break-inside:avoid;padding:7px 0;border-top:1px solid var(--line)}
.dash{margin-top:6px}.dgrp{margin:22px 0 0}.dgrp h3{font:600 .8rem var(--sans);letter-spacing:.06em;text-transform:uppercase;color:var(--ink);margin:0 0 10px;padding-bottom:6px;border-bottom:1px solid var(--ink);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
.dgrp h3 span{font-weight:400;text-transform:none;letter-spacing:0;color:var(--muted)}
.dash .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:22px 28px;border:0;padding:0;margin:0}.tile{padding:4px 0 8px;border-bottom:1px solid #e4e1d6;display:flex;flex-direction:column}
.tile .tl{font:.95rem/1.3 var(--serif);min-height:2.6em}.tile .big{font:400 2rem/1.1 var(--serif);font-variant-numeric:tabular-nums;margin-top:6px}
.tile .yr{font:.8rem var(--sans);color:var(--muted);margin:2px 0 8px}.tile .so{font:.75rem var(--sans);color:var(--muted);margin-top:2px}.tile .pl{font:.78rem/1.4 var(--sans);color:var(--muted);margin-top:6px}
svg.tb{width:100%;max-width:280px;height:auto;display:block;overflow:visible}.tb .b{fill:#b9b6ab}.tb .b.lt{fill:var(--data)}.tb .b.pt{fill:var(--data-light)}
.tb .v{font:10px var(--sans);fill:var(--muted);text-anchor:middle;font-variant-numeric:tabular-nums}.tb .v.lt{fill:var(--ink);font-weight:600}.tb .y{font:10px var(--sans);fill:var(--muted);text-anchor:middle}.tb .base{stroke:#8a877d;stroke-width:1}
@media (max-width:860px){.dash .tiles{grid-template-columns:repeat(2,1fr)}}
@media (max-width:600px){ul.qs{columns:1}.dash .tiles{grid-template-columns:1fr}.tile .tl{min-height:0}.mt .sp,.mt .yrs,.mt .srcc{display:none}.tw .mt td:first-child{white-space:normal}.mt td.n{white-space:nowrap}}`;
