// Formatting helpers for the River Watch site. Presentation only: never changes what a record says.

export const esc = (v: unknown): string =>
  v === null || v === undefined ? "" : String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// Names in the source files are often ALL CAPS. Soften the case for reading, keep acronyms.
const KEEP = new Set(["MHP", "RV", "WWTF", "LLC", "LP", "LLP", "USA", "US", "LA", "II", "III", "IV", "DBA", "NOLA", "BP", "ExxonMobil", "NRC", "EPA", "LDEQ", "WWTP", "WTP", "STP", "POTW", "LNG", "PVC", "MTBE", "HCL", "TX", "MS", "NA", "UOP", "CF", "BASF", "IMTT", "CITGO", "LSU", "UNO", "PCS", "SDWA", "CAA", "CWA", "RCRA"]);
// Company names with their own capitals, as the companies write them (looked up by the all-caps word).
const BRAND: Record<string, string> = { EXXONMOBIL: "ExxonMobil", TOTALENERGIES: "TotalEnergies", CITGO: "CITGO", BASF: "BASF", OXYCHEM: "OxyChem", LYONDELLBASELL: "LyondellBasell",
  CHEVRONPHILLIPS: "ChevronPhillips", AIRGAS: "Airgas", NUTRIEN: "Nutrien", SHINTECH: "Shintech", MCDERMOTT: "McDermott", MCKESSON: "McKesson" };
export function softCase(s: string | null | undefined): string {
  if (!s) return "";
  if (/[a-z]/.test(s)) return s; // already mixed case: leave as the record has it
  return s.replace(/[A-Z][A-Z']*/g, w => BRAND[w] ?? (KEEP.has(w) ? w : w[0] + w.slice(1).toLowerCase()));
}
// A name without its legal suffix (LLC, Inc, Corp...), for short titles. Spelling otherwise as the record has it.
export const bareName = (name: string) => name.replace(/,?\s+(LLC|L\.?L\.?C\.?|Inc\.?|Corp\.?|Co\.?|LP|L\.?P\.?|Corporation|Company)(?=\s|$|\s*-)/g, "").replace(/\s{2,}/g, " ").trim();

export const PARISH_LABEL = (p: string | null | undefined): string => {
  if (!p) return "Parish not identified";
  const t = p === "LASALLE" ? "LaSalle" : p.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).replace(/^St /, "St. ").replace(/ The /, " the ");
  return `${t} Parish`;
};
export const parishSlug = (p: string) => p.toLowerCase().replace(/\s+/g, "-");
export const slugParish = (s: string) => s.toUpperCase().replace(/-/g, " ");
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
// Facility page URL. The slug uses the facility's TRI name (max over its forms) so every link to it is the same.
export const facilityPath = (trifd: string, name: string) => `/facilities/${trifd}-${slugify(softCase(name))}`;
// Page for a place EPA ECHO lists with enforcement actions but that files no TRI reports (water systems, small plants,
// shops), keyed by its ECHO / FRS registry ID.
// A facility's TRI page for one chemical: every year's form for that chemical.
export const facilityChemPath = (trifd: string, name: string, chemical: string) => `${facilityPath(trifd, name)}/${slugify(chemical)}`;
export const sitePath = (registryId: string, name: string) => `/sites/${registryId}-${slugify(softCase(name))}`;
// Town name for reading and search: "SAINT JAMES" -> "St. James" (as people write it), "LA PLACE" -> "LaPlace".
export function town(c: string | null | undefined): string {
  const t = softCase(c).trim();
  return /^la ?place$/i.test(t) ? "LaPlace" : t.replace(/^Saint\b/, "St.").replace(/^St\b(?!\.)/, "St.");
}

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "Date not listed";
  const x = d instanceof Date ? d : new Date(String(d).length === 10 ? String(d) + "T00:00:00Z" : String(d));
  if (isNaN(+x)) return String(d);
  return x.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}
export const isoDate = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const x = d instanceof Date ? d : new Date(String(d));
  return isNaN(+x) ? "" : x.toISOString().slice(0, 10);
};

export function fmtNum(n: number | string | null | undefined, digits = 2): string {
  if (n === null || n === undefined || n === "") return "not reported";
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString("en-US", { maximumFractionDigits: digits }) : String(n);
}
export const fmtMoney = (n: number | string | null | undefined) =>
  n === null || n === undefined || n === "" ? "none listed" : "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 });

export const unitWord = (u: string | null | undefined, n?: number | null) => {
  const s = (u || "pounds").toLowerCase();
  if (s.startsWith("pound")) return n === 1 ? "pound" : "pounds";
  if (s.startsWith("gram")) return n === 1 ? "gram" : "grams";
  return s;
};

export const STATUTES: Record<string, string> = {
  CAA: "Clean Air Act", CWA: "Clean Water Act", SDWA: "Safe Drinking Water Act", RCRA: "Resource Conservation and Recovery Act",
  EPCRA: "Emergency Planning and Community Right-to-Know Act", CERCLA: "Comprehensive Environmental Response, Compensation, and Liability Act",
  TSCA: "Toxic Substances Control Act", FIFRA: "Federal Insecticide, Fungicide, and Rodenticide Act",
};
export const statuteName = (s: string | null | undefined) => (s ? (STATUTES[s.toUpperCase()] ? `${STATUTES[s.toUpperCase()]} (${s.toUpperCase()})` : s) : "Statute not listed");
