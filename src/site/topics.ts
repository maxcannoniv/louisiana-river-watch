// Topic pages: a small number of hand-checked pages that gather the records on one subject.
// Same editorial rules as every page: each sentence traces to a linked government record, attributed to it.
// Figures in UC_TRI were checked against EPA Envirofacts on 2026-12-07 (tri_release_qty by document control number);
// 2016 and 2017 were read the same way on 2026-12-09, when the page moved to the site's 2016 baseline.
import { RIVER, N_WORD } from "../scope.ts";
import { esc, softCase, PARISH_LABEL, fmtNum, fmtMoney, fmtDate, isoDate, statuteName } from "./format.ts";
import { page, recordPath, SITE, fitsTable } from "./render.ts";
import { DIOXANE_FILTER_PATH } from "./filters.ts";

const BASE = (Bun.env.SITE_URL || "https://louisianariverwatch.com").replace(/\/$/, "");
export const DOW_PATH = "/dow-hahnville-1-4-dioxane";
export const REGION_PATH = "/1-4-dioxane-louisiana-river-parishes";
const PUBLISHED = "2026-12-08", UPDATED = "2026-12-21";

const UC = {
  name: "Union Carbide Corp. St. Charles Operations (Taft/Star)",
  trifd: "70057NNCRBHWY31", frs: "110018861793", ldeqAi: "2083",
};
type TriYear = { year: number; fugitive: number | null; stack: number | null; water: number | null; doc: string | null };
const UC_TRI: TriYear[] = [
  { year: 2016, fugitive: 191, stack: 7073, water: 1995, doc: "1316215011723" },
  { year: 2017, fugitive: 266, stack: 835, water: 1877, doc: "1317217701566" },
  { year: 2018, fugitive: 179, stack: 1529, water: 1826, doc: "1318218533697" },
  { year: 2019, fugitive: 103, stack: 1616, water: 1073, doc: "1319218341321" },
  { year: 2020, fugitive: 106, stack: 1220, water: 1107, doc: "1320219123181" },
  { year: 2021, fugitive: 81, stack: 6982, water: 846, doc: "1321220240790" },
  { year: 2022, fugitive: 107, stack: 8604, water: 1120, doc: "1322220809089" },
  { year: 2023, fugitive: null, stack: null, water: null, doc: null },
  { year: 2024, fugitive: 55557, stack: 6367, water: 25651, doc: "1324222834780" },
];
const air = (t: TriYear) => (t.fugitive === null ? null : t.fugitive + (t.stack || 0));
const total = (t: TriYear) => (t.fugitive === null ? null : t.fugitive + (t.stack || 0) + (t.water || 0));

const envForm = (doc: string) => `https://data.epa.gov/efservice/tri_release_qty/doc_ctrl_num/${doc}/JSON`;
const edms = (doc: string) => `https://edms.deq.louisiana.gov/app/doc/view?doc=${doc}`;
const ECHO_DFR = `https://echo.epa.gov/detailed-facility-report?fid=${UC.frs}`;
const IRIS = "https://iris.epa.gov/ChemicalLanding/&substance_nmbr=326";
const link = (href: string, text: string) => `<a href="${esc(href)}" rel="nofollow">${esc(text)}</a>`;

// Records dated on the timeline. Descriptions are the record systems' own listings, quoted or paraphrased closely.
const TIMELINE: { date: string; what: string; src: string }[] = [
  { date: "2024-11-19", what: `LDEQ's document system lists an incident report for this facility dated Nov. 19, 2024, filed under incident number T221994 and described as "Higher Glycols Unit/DRC Column Jet Condensate Waste Water Stream, 1,4 - Dioxane Release, Hahnville."`, src: link(edms("15208665"), "LDEQ EDMS document 15208665 (37 pages)") },
  { date: "2025-06-26", what: `Union Carbide certified its 2024 TRI form for 1,4-dioxane, reporting 55,557 pounds of fugitive air releases, 6,367 pounds of stack air releases and 25,651 pounds released to water.`, src: link(envForm("1324222834780"), "EPA Envirofacts, TRI form 1324222834780") },
  { date: "2025-07-17", what: `LDEQ's document system lists an EPA Clean Air Act Notice of Violation to the facility with this date. ECHO lists it as a notice (an informal action) with identifier 06-200279056. A notice of violation sets out an agency's allegations; it is not a final finding.`, src: `${link(edms("14852192"), "LDEQ EDMS document 14852192")}; ${link(ECHO_DFR, "EPA ECHO facility report")}` },
  { date: "2025-10-22", what: `LDEQ's document system lists a public notice for a Title V permit renewal and minor modification, Permit 2656-V12, for this facility.`, src: link(edms("14962744"), "LDEQ EDMS document 14962744") },
  { date: "2025-12-09", what: `LDEQ's document system lists the final permit for the same action, Permit 2656-V12.`, src: link(edms("15029610"), "LDEQ EDMS document 15029610") },
  { date: "2026-01-15", what: `LDEQ's document system lists a Compliance Order and Notice of Potential Penalty, AE-CN-25-00329, to the facility with this date. ECHO lists it as a state Clean Air Act administrative order and lists no penalty amount ($0). A notice of potential penalty is a proposed step, not a final penalty.`, src: `${link(edms("15056691"), "LDEQ EDMS document 15056691 (49 pages)")}; ${link(ECHO_DFR, "EPA ECHO facility report")}` },
];

// ---------- charts: dashboard tiles, same style as "The records in numbers" ----------
// Small multiples (Tufte, Envisioning Information ch. 4): total, air and water side by side, all three drawn to ONE
// scale so the tiles compare directly. Every bar is labeled with its value and year; the latest year is in ink, earlier
// years gray. No legend, gridlines or value axis. Labels state values and years only.
const FIRST = UC_TRI[0].year, LAST = UC_TRI.at(-1)!.year;
const NOFORM = UC_TRI.filter(t => !t.doc).map(t => t.year);
const k = (n: number) => (n >= 1e5 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k` : String(Math.round(n)));
const SERIES: { id: string; label: string; plain: string; v: (t: TriYear) => number | null }[] = [
  { id: "total", label: "Total released, air and water", plain: "Fugitive air, stack air and water combined", v: total },
  { id: "air", label: "Released to air", plain: "Fugitive plus stack air releases", v: air },
  { id: "water", label: "Released to water", plain: "The TRI forms name the Mississippi River", v: t => t.water },
];
const SHARED_MAX = Math.max(...UC_TRI.map(t => total(t) ?? 0));
function tileSvg(s: (typeof SERIES)[number], max: number, big = false): string {
  const n = UC_TRI.length, W = big ? 420 : 280, H = big ? 160 : 140, top = 16, bot = 18, gap = big ? 10 : 6;
  const bw = (W - gap * (n - 1)) / n, yb = H - bot;
  const bars = UC_TRI.map((t, i) => { const x = i * (bw + gap), cx = x + bw / 2, v = s.v(t), last = i === n - 1;
    const h = v && v > 0 ? Math.max(1.5, (v / max) * (yb - top)) : 0, cls = last ? "lt" : "";
    const tip = `${t.year}: ${v === null ? "no 1,4-dioxane form in EPA Envirofacts" : `${fmtNum(v)} lb ${s.id === "total" ? "total" : s.id === "air" ? "to air" : "to water"}, company-reported`}`;
    return `<g class="hit" tabindex="0" data-tip="${esc(tip)}"><rect x="${(x - gap / 2).toFixed(1)}" y="0" width="${(bw + gap).toFixed(1)}" height="${H}" fill="transparent"/>`
      + (h ? `<rect class="b ${cls}" x="${x.toFixed(1)}" y="${(yb - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}"/>` : "")
      + `<text class="v ${cls}" x="${cx.toFixed(1)}" y="${(yb - h - 4).toFixed(1)}">${v === null ? "–" : k(v)}</text>`
      + `<text class="y" x="${cx.toFixed(1)}" y="${H - 4}">${big || i === 0 || last || n <= 7 ? t.year : `’${String(t.year).slice(2)}`}</text></g>`; }).join("");
  return `<svg class="tb${big ? " tbig" : ""}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.label)}, 1,4-dioxane, pounds per year: ${esc(UC_TRI.map(t => `${t.year} ${s.v(t) === null ? "no form" : fmtNum(s.v(t))}`).join(", "))}"><line class="base" x1="0" x2="${W}" y1="${yb}" y2="${yb}"/>${bars}</svg>`;
}
const prevWithForm = (y: number) => [...UC_TRI].reverse().find(t => t.year < y && t.doc);
function tile(s: (typeof SERIES)[number]): string {
  const a = UC_TRI.at(-1)!, b = prevWithForm(a.year)!;
  return `<div class="tile"><div class="tl">${esc(s.label)}</div><div class="big">${fmtNum(s.v(a))} lb</div>
    <div class="yr">in ${a.year}; ${b.year}: ${fmtNum(s.v(b))} lb</div>${tileSvg(s, SHARED_MAX)}<div class="pl">${esc(s.plain)}</div></div>`;
}
const SRC_LINE = (where: string) => `EPA Toxics Release Inventory, the company's 1,4-dioxane forms for ${FIRST}–${LAST} (${where}), read from EPA Envirofacts. Air plus water totals added by Louisiana River Watch.`;
function chart(): string {
  return `<figure class="dowfig"><figcaption><strong>1,4-dioxane releases reported by the Union Carbide St. Charles plant, pounds per year, ${FIRST}–${LAST}</strong></figcaption>
  <div class="dash"><div class="tiles">${SERIES.map(tile).join("")}</div></div>
  <p class="how">How to read this: each bar is one year, labeled with the pounds the company reported for that year (k = thousand). The large number is ${LAST}, next to ${prevWithForm(LAST)!.year}, the most recent earlier year with a form. All three charts use the same scale, so bars compare across them. Bars start at zero; the darkest bar is the latest year.${NOFORM.length ? ` A dash means no 1,4-dioxane form from this facility was found in EPA Envirofacts for that year (${NOFORM.join(", ")}).` : ""} Hover or tap a bar for its exact value.</p>
  <p class="src">Source: ${SRC_LINE("listed in the table below")}</p></figure>`;
}
// Home "In the news" card (Max, 2026-12-16): a short, clearly labeled card placed after the basics and the map, so a
// story featured while it is in the news does not read as a permanent campaign. Headline, one stat line, the chart, a link.
export function newsCard(badge: string): string {
  const a = UC_TRI.at(-1)!, b = prevWithForm(a.year)!;
  const gap = UC_TRI.filter(t => t.year > b.year && t.year < a.year && !t.doc).map(t => t.year);
  return `<section class="panel feature news" id="in-the-news"><h2>In the news</h2>
  <h3 class="story"><a href="${DOW_PATH}">Union Carbide (Dow) plant in Hahnville: 1,4-dioxane releases</a></h3>
  <div class="ft"><div><p class="stat"><b>${fmtNum(total(a))} lb</b> reported for ${a.year}, up from <b>${fmtNum(total(b))} lb</b> in ${b.year}${gap.length ? ` (no ${gap.join(", ")} form)` : ""}. Air and water combined.</p>
  <div class="nb">${badge}</div>
  <div class="cta"><a class="more" href="${DOW_PATH}">Read the records</a></div></div>
  <figure class="dowfig"><figcaption class="note">1,4-dioxane, pounds per year, ${FIRST}–${LAST}</figcaption>${tileSvg(SERIES[0], SHARED_MAX, true)}
  <p class="src">Source: EPA Toxics Release Inventory forms, read from EPA Envirofacts.${NOFORM.length ? ` A dash means no form that year.` : ""}</p></figure></div></section>`;
}
export const FEATURE_CSS = `.feature .ft{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:20px 40px;align-items:start}.news h3.story{font-size:1.45rem;font-style:normal;line-height:1.25;margin:0 0 14px}.news h3.story a{color:inherit;text-decoration:none}.news h3.story a:hover{text-decoration:underline}.feature h2 a{color:inherit;text-decoration:none}.news .stat{font-size:1.1rem;margin:0 0 10px}.news .stat b{font-weight:600}.feature h2 a:hover{text-decoration:underline}
.dowfig{margin:0}.dowfig .src{font:12px/1.5 var(--sans);color:var(--muted);margin:8px 0 0}svg.tb.tbig{max-width:460px}.tbig .v,.tbig .y{font-size:12px}
.tb .hit:hover .b,.tb .hit:focus .b{fill:var(--ink)}.tb .hit:focus{outline:none}
@media (max-width:860px){.feature .ft{grid-template-columns:minmax(0,1fr)}}`;
export const TOPIC_CSS = `
.dowfig figcaption{max-width:42em;margin:18px 0 4px}.stats{display:flex;flex-wrap:wrap;gap:14px 40px;margin:18px 0;padding-top:12px;border-top:1px solid var(--rule)}.stat b{display:block;font-weight:400;font-size:1.6rem;line-height:1.2}.stat span{font:.8rem/1.4 var(--sans);color:var(--muted);display:block;max-width:15em}
ol.tl{list-style:none;padding:0;margin:8px 0;max-width:46em}ol.tl li{display:grid;grid-template-columns:7.5em minmax(0,1fr);gap:0 20px;padding:9px 0;border-top:1px solid var(--line)}ol.tl li:first-child{border-top:0}
ol.tl time{font:.85rem/1.9 var(--sans);color:var(--muted);grid-row:span 2}ol.tl .note{grid-column:2}
details{border-bottom:1px solid var(--line);padding:8px 0;max-width:42em}summary{cursor:pointer;font-style:italic}details p{margin:.4em 0}
@media (max-width:600px){ol.tl li{grid-template-columns:1fr}ol.tl time{grid-row:auto;line-height:1.5}ol.tl .note{grid-column:1}}`;

// ---------- Dow / Union Carbide page ----------
export function dowPage(actions: any[], rec?: { r: any; fits: any } | null): string {
  const t24 = UC_TRI.find(t => t.year === 2024)!, t22 = UC_TRI.find(t => t.year === 2022)!;
  const early = UC_TRI.filter(t => t.doc && t.year < 2024);
  const tot24 = total(t24)!, tot22 = total(t22)!, ratio = (tot24 / tot22).toFixed(1);
  const title = "Union Carbide (Dow) Hahnville plant 1,4-dioxane releases: the government records";
  const desc = `Union Carbide, whose parent company TRI lists as Dow Inc., reported to EPA that its St. Charles Operations plant in Hahnville, Louisiana released ${fmtNum(tot24)} pounds of 1,4-dioxane in 2024, including ${fmtNum(t24.water)} pounds to water. Records, dates and source links.`;
  const triRows = UC_TRI.map(t => t.doc
    ? `<tr><td>${t.year}</td><td class="n">${fmtNum(t.fugitive)}</td><td class="n">${fmtNum(t.stack)}</td><td class="n">${fmtNum(t.water)}</td><td class="n"><strong>${fmtNum(total(t))}</strong></td><td>${link(envForm(t.doc), t.doc)}</td></tr>`
    : `<tr><td>${t.year}</td><td colspan="5" class="note">No 1,4-dioxane form for this facility found in EPA Envirofacts (searched 2026-12-09 by TRI facility ID ${UC.trifd})</td></tr>`).join("");
  const actRows = actions.length ? actions.map((a: any) => `<tr><td>${esc(fmtDate(a.action_date))}</td><td><a href="${esc(recordPath("echo", a.id, [softCase(a.name), a.action_type, isoDate(a.action_date)]))}">${esc(a.action_type || (a.kind === "formal" ? "Formal action" : "Notice"))}</a></td><td>${esc(statuteName(a.statute))}</td><td>${esc(a.lead_agency || "")}</td><td class="n">${a.kind === "formal" ? (Number(a.penalty) > 0 ? fmtMoney(a.penalty) : "none listed") : "–"}</td></tr>`).join("")
    : `<tr><td colspan="5" class="note">Enforcement records are loading. See the ${link(ECHO_DFR, "EPA ECHO facility report")}.</td></tr>`;
  const faq: [string, string][] = [
    ["Which plant is this?", `Union Carbide Corporation's St. Charles Operations, listed in TRI as "St Charles Operations (Taft/Star) Union Carbide Corp," in Hahnville, St. Charles Parish, Louisiana. EPA's TRI lists Dow Inc. as the parent company. EPA identifiers: TRI facility ID ${UC.trifd}, FRS ID ${UC.frs}. LDEQ Agency Interest number ${UC.ldeqAi}.`],
    ["How much 1,4-dioxane did the plant report releasing in 2024?", `${fmtNum(tot24)} pounds, according to the company's 2024 TRI form: ${fmtNum(t24.fugitive)} pounds of fugitive air releases, ${fmtNum(t24.stack)} pounds of stack air releases and ${fmtNum(t24.water)} pounds to water. That is about ${fmtNum(tot24 / 2000, 1)} tons. The form lists the basis of estimate as "other" for all three figures.`],
    ["How does 2024 compare with earlier years?", `The company's 2024 total (${fmtNum(tot24)} pounds) is ${ratio} times its 2022 total (${fmtNum(tot22)} pounds), the most recent earlier year with a form in Envirofacts. Water releases were ${fmtNum(t24.water)} pounds in 2024 and between ${fmtNum(Math.min(...early.map(t => t.water!)))} and ${fmtNum(Math.max(...early.map(t => t.water!)))} pounds a year in ${FIRST} through ${early.at(-1)!.year}. Method: totals from the TRI forms listed in the table on this page.`],
    ["How does 2024 compare with the facility's full TRI history?", `EPA Envirofacts has a 1,4-dioxane TRI form from this facility for every year from 1989 through 2024 except 2023. The 2024 total (${fmtNum(tot24)} pounds) is the largest it has reported since 1993, when it reported 346,603 pounds (152,816 to air and 193,787 to water). Method: air plus water release quantities on each active 1,4-dioxane form for TRI facility ${UC.trifd} in EPA Envirofacts, read 2026-12-08. No form was found for 2023.`],
    ["How does EPA classify 1,4-dioxane?", `EPA's Integrated Risk Information System classifies it as "likely to be carcinogenic to humans" (${link(IRIS, "EPA IRIS")}). This classification is about the chemical in general. It does not describe exposure or health effects from the releases on this page.`],
    ["Where do the numbers come from?", `The release figures are from the Toxics Release Inventory, where facilities submit their own release figures to EPA each year and EPA compiles them. They are not measurements by EPA or LDEQ. The 2024 form lists the basis of estimate as "other". Enforcement records are from EPA's ECHO database and LDEQ's Electronic Document Management System (EDMS).`],
    ["Is 2025 data available?", `Not yet. EPA publishes each year's TRI data the following year. This page will add the 2025 form when EPA releases it.`],
  ];
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") } })) };
  const artLd = { "@context": "https://schema.org", "@type": "Article", headline: title, description: desc, datePublished: PUBLISHED, dateModified: UPDATED, url: BASE + DOW_PATH,
    author: { "@type": "Organization", name: SITE, url: BASE }, publisher: { "@type": "Organization", name: SITE, url: BASE },
    about: [{ "@type": "Place", name: "Hahnville, Louisiana" }, { "@type": "Thing", name: "1,4-Dioxane" }, { "@type": "Organization", name: "Union Carbide Corporation" }] };
  const body = `<style>${TOPIC_CSS}${FEATURE_CSS}</style>
  <p class="note">Records page, updated ${fmtDate(UPDATED)}</p>
  <h1>Union Carbide (Dow) plant in Hahnville: 1,4-dioxane releases in the government records</h1>
  <p class="lede">Union Carbide Corporation, whose parent company is listed as Dow Inc., reported to the EPA that its St. Charles Operations plant in Hahnville, Louisiana released <strong>${fmtNum(tot24)} pounds of 1,4-dioxane in 2024</strong>: ${fmtNum(air(t24))} pounds to air and ${fmtNum(t24.water)} pounds to water. The plant reported ${fmtNum(tot22)} pounds for 2022. These are the company's own reported figures, filed with the EPA Toxics Release Inventory and compiled by EPA. The 2024 total is the largest this facility has reported for 1,4-dioxane since 1993.</p>
  ${chart()}
  <table><thead><tr><th>Year</th><th class="n">Fugitive air (lb)</th><th class="n">Stack air (lb)</th><th class="n">Water (lb)</th><th class="n">Total (lb)</th><th>TRI form</th></tr></thead><tbody>${triRows}</tbody></table>
  <p class="note">Source: EPA Toxics Release Inventory forms filed by Union Carbide for TRI facility ${UC.trifd}, read from EPA Envirofacts on 2026-12-07 (2016 and 2017 on 2026-12-09). Also on this site: <a href="${esc(recordPath("tri", "1324222834780", ["St Charles Operations (Taft/Star) Union Carbide Corp", "1,4-Dioxane", "2024"]))}">the 2024 TRI record</a>.</p>
  <div class="box"><p>The quantities shown on this page are reported under the applicable government reporting program. They do not establish the concentration of 1,4-dioxane in nearby outdoor air, surface water, groundwater, or drinking water. They also do not establish whether, or to what extent, nearby residents were exposed or experienced health effects. Chemical hazard classifications describe a chemical's potential to cause harm under certain conditions; they are not evidence of exposure or harm at a particular location.</p></div>

  ${rec ? fitsTable(rec.r, rec.fits) : ""}
  <p>All facilities' reports of this chemical in the parishes this site covers, by year: <a href="/chemicals/1-4-dioxane">1,4-dioxane</a>. For what 1,4-dioxane is and how it is used, see the U.S. Agency for Toxic Substances and Disease Registry's <a href="https://wwwn.cdc.gov/TSP/ToxFAQs/ToxFAQsLanding.aspx" rel="nofollow">ToxFAQs</a>.</p>
  <h2>Timeline of records</h2>
  <ol class="tl">${TIMELINE.map(e => `<li><time datetime="${e.date}">${fmtDate(e.date)}</time>${e.what}<div class="note">Source: ${e.src}</div></li>`).join("")}</ol>
  <p class="note">These entries give each record's date and the description its agency lists. River Watch has not yet read the full text of these documents and has not confirmed which of the enforcement actions or permit changes concern 1,4-dioxane. A notice or order listed here is shown as the agency recorded it; this page does not state whether any violation occurred. This page will be updated as each document is read.</p>

  <h2>All enforcement records for this facility in EPA ECHO</h2>
  <table><thead><tr><th>Date</th><th>Action (as listed)</th><th>Statute</th><th>Lead agency</th><th class="n">Penalty listed</th></tr></thead><tbody>${actRows}</tbody></table>
  <p class="note">From EPA's Enforcement and Compliance History Online for FRS ID ${UC.frs}. ECHO lists dates, statutes and penalties, not what each action concerns, so an action listed here may be unrelated to 1,4-dioxane. ${link(ECHO_DFR, "Open the ECHO facility report")}.</p>

  <h2>Questions</h2>
  ${faq.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${a}</p></details>`).join("")}

  <h2>What these records do not show</h2>
  <div class="box"><p>TRI figures are annual figures reported by the company. They are not monitoring results and do not show concentrations in air, river water or drinking water. This page does not include drinking water test results; River Watch has not yet searched state drinking water records for 1,4-dioxane.</p>
  <p><strong>Drinking water testing (reported Dec. 9, 2026).</strong> The Louisiana Illuminator reported that St. Charles Parish President Matthew Jewell directed the parish Waterworks Department to arrange independent third-party testing for 1,4-dioxane at Dow's expense, and that the Louisiana Department of Health said it is working with LDEQ and local water systems to test parish drinking water systems for 1,4-dioxane. The same report says Louisiana has no drinking water regulation for 1,4-dioxane. As of Dec. 21, 2026, River Watch had not found published results; this page will add them, with their source, when the parish or the Department of Health publishes them. Source: ${link("https://lailluminator.com/2026/12/09/dow-water-toxin/", "Louisiana Illuminator, Dec. 9, 2026")}.</p></div>

  <h2>Source documents</h2><ul>
  ${UC_TRI.filter(t => t.doc).map(t => `<li>${link(envForm(t.doc!), `EPA Envirofacts: TRI release quantities, form ${t.doc} (reporting year ${t.year})`)}</li>`).join("")}
  <li>${link(ECHO_DFR, `EPA ECHO Detailed Facility Report, FRS ID ${UC.frs}`)}</li>
  ${["15208665", "14852192", "14962744", "15029610", "15056691"].map(d => `<li>${link(edms(d), `LDEQ EDMS document ${d}`)}</li>`).join("")}
  <li>${link(IRIS, "EPA IRIS: 1,4-Dioxane")}</li></ul>
  <p>See also: <a href="${REGION_PATH}">1,4-dioxane releases reported by all facilities in the Louisiana river parishes</a>; <a href="${DIOXANE_FILTER_PATH}">do water filters remove 1,4-dioxane? What agencies say</a>.</p>`;
  return page({ title, description: desc, path: DOW_PATH, body, jsonld: [artLd, faqLd], fullTitle: true, shortTitle: "Union Carbide (Dow) Hahnville 1,4-dioxane: the records" });
}

// ---------- region page: every 1,4-dioxane TRI reporter in the river parishes ----------
export function regionPage(rows: any[], years: { lo: number | null; hi: number | null }): string {
  const ys = years.lo && years.hi ? Array.from({ length: Number(years.hi) - Number(years.lo) + 1 }, (_, i) => Number(years.lo) + i) : [...new Set(rows.map(r => Number(r.year)))].sort((a, b) => a - b);
  const facs = new Map<string, any>(); for (const r of rows) facs.set(r.trifd, r);
  const byYear = ys.map(y => { const rs = rows.filter(r => Number(r.year) === y);
    return { y, n: rs.length, air: rs.reduce((s, r) => s + Number(r.air), 0), water: rs.reduce((s, r) => s + Number(r.water), 0), tot: rs.reduce((s, r) => s + Number(r.onsite_total), 0) }; });
  const latest = byYear.filter(b => b.n).pop();
  const title = "1,4-dioxane releases reported in the Louisiana river parishes, by facility and year (EPA TRI)";
  const RIVER_N = N_WORD(RIVER.parishes.length), names = RIVER.parishes.map(p => PARISH_LABEL(p).replace(" Parish", ""));
  const RIVER_LIST = `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  const desc = `Every facility in the ${RIVER_N} Mississippi River parishes from Pointe Coupee and West Feliciana to Plaquemines that reported 1,4-dioxane releases to the EPA Toxics Release Inventory${ys.length ? `, ${ys[0]}–${ys[ys.length - 1]}` : ""}, with source links.`;
  const lede = latest
    ? `${latest.n} ${latest.n === 1 ? "facility" : "facilities"} in the river parishes reported 1,4-dioxane releases to the EPA Toxics Release Inventory for ${latest.y}, totaling ${fmtNum(latest.tot, 0)} pounds released on site, including ${fmtNum(latest.water, 0)} pounds to water. All figures are company-reported. Facilities are listed alphabetically; this page does not rank them.`
    : `No 1,4-dioxane TRI forms are loaded for the river parishes yet.`;
  const facRows = [...facs.values()].sort((a, b) => String(a.facility_name).localeCompare(String(b.facility_name))).map(f => {
    const cells = ys.map(y => { const r = rows.find(x => x.trifd === f.trifd && Number(x.year) === y);
      return r ? `<td class="n"><a href="${esc(recordPath("tri", r.doc_ctrl_num, [softCase(r.facility_name), "1,4-Dioxane", String(y)]))}">${fmtNum(r.onsite_total, 0)}</a><br><span class="note">water ${fmtNum(r.water, 0)}</span></td>` : `<td class="n note">–</td>`; }).join("");
    return `<tr><td>${esc(softCase(f.facility_name))}<br><span class="note">${esc(PARISH_LABEL(f.parish))}</span></td>${cells}</tr>`;
  }).join("");
  const body = `<style>${TOPIC_CSS}</style>
  <h1>1,4-dioxane releases reported in the Louisiana river parishes</h1>
  <p class="lede">${lede}</p>
  <h2>Totals by year</h2>
  <table><thead><tr><th>Year</th><th class="n">Facilities reporting</th><th class="n">Air (lb)</th><th class="n">Water (lb)</th><th class="n">Total on-site (lb)</th></tr></thead><tbody>
  ${byYear.slice().reverse().map(b => !b.n ? `<tr><td>${b.y}</td><td colspan="4" class="note">No 1,4-dioxane forms from river-parish facilities in the TRI data loaded here</td></tr>` : `<tr><td>${b.y}</td><td class="n">${b.n}</td><td class="n">${fmtNum(b.air, 0)}</td><td class="n">${fmtNum(b.water, 0)}</td><td class="n">${fmtNum(b.tot, 0)}</td></tr>`).join("")}</tbody></table>
  <h2>By facility (total on-site release, pounds; water below)</h2>
  <div style="overflow-x:auto"><table><thead><tr><th>Facility</th>${ys.map(y => `<th class="n">${y}</th>`).join("")}</tr></thead><tbody>${facRows}</tbody></table></div>
  <p class="note">Facilities outside the river parishes are not included on this page; see <a href="/chemicals/1-4-dioxane">all 1,4-dioxane reports</a> for every parish this site covers. Method: sum of the 1,4-dioxane TRI forms filed by facilities in ${RIVER_LIST} parishes, from EPA's TRI Basic Data Files for Louisiana${years.lo ? ` (${years.lo}–${years.hi} loaded on this site)` : ""}. Air is fugitive plus stack air. "Total on-site" also includes underground injection and land disposal. A dash means no form from that facility for that year. Each figure links to the form's record page.</p>
  <p>EPA's Integrated Risk Information System classifies 1,4-dioxane as "likely to be carcinogenic to humans" (${link(IRIS, "EPA IRIS")}). This classification is about the chemical in general. It does not describe exposure or health effects from the releases listed on this page.</p>
  <div class="box"><p>The quantities shown on this page are reported by facilities under the applicable government reporting program. They do not establish the concentration of 1,4-dioxane in nearby outdoor air, surface water, groundwater, or drinking water. They also do not establish whether, or to what extent, nearby residents were exposed or experienced health effects. Chemical hazard classifications describe a chemical's potential to cause harm under certain conditions; they are not evidence of exposure or harm at a particular location.</p></div>
  <p>See also: <a href="${DOW_PATH}">the Union Carbide (Dow) Hahnville plant's 1,4-dioxane records</a>; <a href="${DIOXANE_FILTER_PATH}">do water filters remove 1,4-dioxane? What agencies say</a>.</p>`;
  return page({ title, description: desc, path: REGION_PATH, body, fullTitle: true, shortTitle: "1,4-dioxane releases in the Louisiana river parishes (TRI)",
    jsonld: { "@context": "https://schema.org", "@type": "Dataset", name: title, description: desc, url: BASE + REGION_PATH, isAccessibleForFree: true, creator: { "@type": "Organization", name: SITE },
      spatialCoverage: "Mississippi River parishes, Louisiana", temporalCoverage: ys.length ? `${ys[0]}/${ys[ys.length - 1]}` : undefined } });
}

// /reports: the hand-checked records pages, listed in the main menu as "Reports" (Max, 2026-12-16; replaces the
// "Dow 1,4-dioxane" menu item). Newest first.
export const REPORTS_PATH = "/reports";
export function reportsPage(): string {
  const items: [string, string, string][] = [
    [DOW_PATH, "Union Carbide (Dow) plant in Hahnville: 1,4-dioxane releases in the government records", `Each 1,4-dioxane form the plant filed with EPA, a dated timeline of state and federal records, and the enforcement actions EPA lists. Updated ${fmtDate(UPDATED)}.`],
    [REGION_PATH, "1,4-dioxane releases in the Louisiana river parishes", "Every facility that reported 1,4-dioxane to EPA's Toxics Release Inventory in the parishes this site covers, by year."],
  ];
  const body = `<div class="crumb"><a href="/">Home</a></div><h1>Reports</h1>
  <p class="lead">Records pages on a single facility or chemical, with each figure checked against the government source it came from. They collect records; they do not draw conclusions.</p>
  <ul class="godeep" style="grid-template-columns:minmax(0,1fr)">${items.map(([h, t, d]) => `<li><a href="${h}">${esc(t)}</a><span>${esc(d)}</span></li>`).join("")}</ul>`;
  return page({ title: "Reports: records pages on single facilities and chemicals", shortTitle: "Reports", path: REPORTS_PATH, body,
    description: "Louisiana River Watch records pages on single facilities and chemicals, each figure checked against its government source." });
}
