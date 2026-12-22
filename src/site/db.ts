// Read-only queries for the site. They read the site's data file (SQLite, built from the collector's Postgres by
// snapshot.ts after each collector run), never Postgres itself, so Postgres can sleep between runs.
import { Database } from "bun:sqlite";
import { RIVER, SCOPE_PARISHES } from "../scope.ts";
import { LDEQ_KEEP as KEEP, ldeqRefs } from "./snapshot.ts";
import { slugify } from "./format.ts";
export { ldeqRefs };
// SQL list from the fixed parish names in scope.ts (constants, never user input).
const inList = (ps: string[]) => `(${ps.map(p => `'${p.replace(/'/g, "")}'`).join(",")})`;

// ---------- the data file ----------
let file: Database | null = null;
let loadedAt: Date | null = null;
const memo = new Map<string, unknown>();
// Swap in a freshly built data file. Pages already rendering finish on the old one.
export function open(path: string) {
  const next = new Database(path, { readonly: true });
  next.exec("PRAGMA cache_size=-8000"); // 8 MB page cache
  const old = file; file = next; loadedAt = new Date(); memo.clear(); triIdx = null;
  if (old) setTimeout(() => old.close(false), 30_000);
}
export const isOpen = () => file !== null;
export const dataLoadedAt = () => loadedAt;

// Columns returned as dates (ISO text in the file) and as JSON.
const DATES = new Set(["d", "action_date", "incident_at", "insp_date", "period_end", "document_date", "finished_at", "last", "start_date", "end_date"]);
const JSONS = new Set(["hist", "refs"]);
function fix(r: any) {
  for (const k in r) {
    const v = r[k];
    if (typeof v !== "string") continue;
    if (DATES.has(k)) r[k] = new Date(v.length === 10 ? v + "T00:00:00Z" : v);
    else if (JSONS.has(k)) r[k] = JSON.parse(v);
  }
  return r;
}
// Runs one query. Parameters are $1, $2 ... as in the Postgres version; every user value goes through them.
function q(text: string, params: unknown[] = []): any[] {
  if (!file) throw new Error("site data not loaded yet");
  const st = file.prepare(text.replace(/\$(\d+)/g, "?$1"));
  try { return (st.all(...(params as any[])) as any[]).map(fix); } finally { st.finalize(); }
}
// Results are kept until the next data file: the data only changes once a day. Bounded so odd URLs can't grow it.
function cached<T>(key: string, fn: () => T): T {
  if (memo.has(key)) return memo.get(key) as T;
  const v = fn();
  if (memo.size >= 3000) memo.delete(memo.keys().next().value!);
  memo.set(key, v);
  return v;
}
const c = <A extends unknown[], T>(name: string, fn: (...a: A) => T) => async (...a: A): Promise<T> => structuredClone(cached(name + JSON.stringify(a), () => fn(...a))); // a copy, so callers can't change the cached result

export type Filters = { source?: string; parish?: string; year?: number; q?: string; water?: string; notable?: boolean; page: number; limit?: number };
export type FeedRow = {
  kind: "tri" | "echo" | "nrc"; rid: string; d: Date | null; parish: string | null; subject: string | null;
  a: string | null; b: string | null; c: string | null; e: string | null; waterbody: string | null;
};
export const PAGE_SIZE = 50;
const SCOPE = `(SELECT parish FROM scope_parishes)`;
const YEAR = (col: string) => `CAST(substr(${col},1,4) AS INTEGER)`;
const MATERIALS = `(SELECT group_concat(material, '; ') FROM (SELECT DISTINCT m.material FROM nrc_materials m WHERE m.seqnos=i.seqnos AND m.material IS NOT NULL ORDER BY m.material))`;
// "Notable" rules. Shown on /about; keep the two in step.
export const NOTABLE = {
  tri: `EXISTS (SELECT 1 FROM flags_tri_yoy fl WHERE fl.trifd=t.trifd AND fl.chemical=t.chemical AND fl.year=t.year)`,
  echo: `(a.kind='formal' AND coalesce(a.penalty,0) >= 10000)`,
  nrc: `EXISTS (SELECT 1 FROM nrc_materials m WHERE m.seqnos=i.seqnos AND upper(m.reached_water) IN ('Y','YES','TRUE') AND (
          (coalesce(m.unit_in_water,m.unit) LIKE 'GALLON%' AND m.amount_in_water >= 100) OR (coalesce(m.unit_in_water,m.unit) LIKE 'BARREL%' AND m.amount_in_water >= 3)
          OR (coalesce(m.unit_in_water,m.unit) LIKE 'POUND%' AND m.amount_in_water >= 1000)))`,
};

// Builds the feed UNION with positional parameters. Every user value goes through params, never into the text.
function feedParts(f: Filters, params: unknown[]) {
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  const want = (k: string) => !f.source || f.source === k;
  const water = f.water || "";
  const parts: string[] = [];
  if (want("tri") && (water === "" || water === "any")) {
    const w = [`t.parish IN ${SCOPE}`];
    if (f.parish) w.push(`t.parish = ${p(f.parish)}`);
    if (f.year) w.push(`t.year = ${p(f.year)}`);
    if (f.q) { const q = p(`%${f.q}%`); w.push(`(t.facility_name LIKE ${q} OR t.chemical LIKE ${q} OR t.parent_co LIKE ${q})`); }
    if (water === "any") w.push(`coalesce(t.water,0) > 0`);
    if (f.notable) w.push(NOTABLE.tri);
    parts.push(`SELECT 'tri' kind, t.doc_ctrl_num rid, (t.year || '-12-31') d, t.parish, t.facility_name subject, t.chemical a,
      CAST(t.onsite_total AS TEXT) b, t.unit c, CAST(t.year AS TEXT) e, null waterbody FROM tri_releases t WHERE ${w.join(" AND ")}`);
  }
  if (want("echo") && water === "") {
    const w = [`f.parish IN ${SCOPE}`];
    if (f.parish) w.push(`f.parish = ${p(f.parish)}`);
    if (f.year) w.push(`${YEAR("a.action_date")} = ${p(f.year)}`);
    if (f.q) { const q = p(`%${f.q}%`); w.push(`(f.name LIKE ${q} OR a.action_type LIKE ${q})`); }
    if (f.notable) w.push(NOTABLE.echo);
    parts.push(`SELECT 'echo' kind, a.id rid, substr(a.action_date,1,10) d, f.parish, f.name subject, a.action_type a, a.statute b, a.kind c, CAST(a.penalty AS TEXT) e, null waterbody
      FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE ${w.join(" AND ")}`);
  }
  if (want("nrc")) {
    const w = [`i.parish IN ${SCOPE}`];
    if (f.parish) w.push(`i.parish = ${p(f.parish)}`);
    if (f.year) w.push(`${YEAR("i.incident_at")} = ${p(f.year)}`);
    if (f.q) { const q = p(`%${f.q}%`); w.push(`(i.nearest_city LIKE ${q} OR i.incident_type LIKE ${q} OR EXISTS (SELECT 1 FROM nrc_materials m WHERE m.seqnos=i.seqnos AND m.material LIKE ${q}))`); }
    if (water === "any") w.push(`i.reached_water = 1`);
    else if (water) w.push(`i.waterbody = ${p(water)}`);
    if (f.notable) w.push(NOTABLE.nrc);
    parts.push(`SELECT 'nrc' kind, i.seqnos rid, substr(i.incident_at,1,10) d, i.parish, i.nearest_city subject, i.incident_type a,
      ${MATERIALS} b, i.incident_cause c, null e, i.waterbody waterbody FROM nrc_incidents i WHERE ${w.join(" AND ")}`);
  }
  return parts;
}
// Penalty amounts as Postgres printed them (no ".0" on whole numbers), so feed lines read the same.
const numText = (v: string | null) => v === null ? null : v.replace(/\.0$/, "");

export const feed = c("feed", (f: Filters): { rows: FeedRow[]; total: number } => {
  const params: unknown[] = [];
  const parts = feedParts(f, params);
  if (!parts.length) return { rows: [], total: 0 };
  const union = parts.join("\nUNION ALL\n");
  const [{ n }] = q(`SELECT count(*) n FROM (${union}) u`, params);
  const rows = q(`SELECT * FROM (${union}) u ORDER BY d DESC NULLS LAST, kind, rid LIMIT ${Math.floor(f.limit ?? PAGE_SIZE)} OFFSET ${(Math.max(1, Math.floor(f.page)) - 1) * PAGE_SIZE}`, params)
    .map(r => ({ ...r, b: r.kind === "tri" ? numText(r.b) : r.b, e: numText(r.e) }));
  return { rows: rows as FeedRow[], total: n };
});

export const scopeParishes = c("scope", (): string[] => q(`SELECT parish FROM scope_parishes ORDER BY parish`).map(r => r.parish));

// Bodies of water named in NRC reports in scope, most frequent first.
export const waterbodies = c("water", (): { name: string; n: number }[] =>
  q(`SELECT waterbody name, count(*) n FROM nrc_incidents WHERE parish IN ${SCOPE} AND waterbody IS NOT NULL
    GROUP BY 1 HAVING count(*) >= 3 ORDER BY n DESC LIMIT 40`));

export const parishSummary = c("psum", (parish: string) => {
  const tri = q(`SELECT year, count(*) forms, count(DISTINCT trifd) facilities, sum(onsite_total) FILTER (WHERE coalesce(unit,'Pounds') LIKE 'pound%') onsite, sum(water) FILTER (WHERE coalesce(unit,'Pounds') LIKE 'pound%') water
    FROM tri_releases WHERE parish=$1 GROUP BY year ORDER BY year`, [parish]);
  const echo = q(`SELECT ${YEAR("a.action_date")} AS year, count(*) FILTER (WHERE a.kind='formal') formal,
    count(*) FILTER (WHERE a.kind<>'formal') notices, sum(coalesce(a.penalty,0)) FILTER (WHERE a.kind='formal') penalties
    FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE f.parish=$1 AND a.action_date IS NOT NULL GROUP BY 1 ORDER BY 1`, [parish]);
  const nrc = q(`SELECT ${YEAR("incident_at")} AS year, count(*) reports FROM nrc_incidents WHERE parish=$1 AND incident_at IS NOT NULL GROUP BY 1 ORDER BY 1`, [parish]);
  return { tri, echo, nrc };
});

export const triRecord = c("tri", (id: string) => {
  const [r] = q(`SELECT * FROM tri_releases WHERE doc_ctrl_num=$1`, [id]);
  if (!r) return null;
  const history = q(`SELECT year, sum(fugitive_air) fugitive_air, sum(stack_air) stack_air, sum(water) water, sum(onsite_total) onsite_total,
    group_concat(doc_ctrl_num, ', ') docs FROM tri_releases WHERE trifd=$1 AND chemical=$2 GROUP BY year ORDER BY year`, [r.trifd, r.chemical]);
  const years = q(`SELECT min(year) lo, max(year) hi FROM tri_releases`);
  const sameYear = q(`SELECT doc_ctrl_num, chemical, onsite_total, unit FROM tri_releases WHERE trifd=$1 AND year=$2 AND doc_ctrl_num<>$3 ORDER BY onsite_total DESC NULLS LAST LIMIT 60`, [r.trifd, r.year, id]);
  const echo = r.frs_id ? q(`SELECT a.id, a.kind, a.statute, a.action_type, a.action_date, a.penalty, f.name FROM echo_actions a JOIN echo_facilities f USING (registry_id)
    WHERE a.registry_id=$1 ORDER BY a.action_date DESC NULLS LAST LIMIT 40`, [r.frs_id]) : [];
  const fits = triFitsNow(r.chemical, r.year, r.parish);
  const [fac] = q(`SELECT max(facility_name) n FROM tri_releases WHERE trifd=$1`, [r.trifd]); // the name the facility page URL uses
  return { r: bools(r), history, range: years[0], sameYear, echo, fits, facName: fac?.n || r.facility_name };
});
// TRI yes/no fields as true/false, as Postgres returned them.
const bools = (r: any) => { for (const k of ["carcinogen", "pbt", "pfas"]) if (k in r && r[k] !== null) r[k] = !!r[k]; return r; };

export const echoRecord = c("echo", (id: string) => {
  const [r] = q(`SELECT a.*, f.name, f.street, f.city, f.parish, f.programs, f.tri_ids FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE a.id=$1`, [id]);
  if (!r) return null;
  const others = q(`SELECT id, kind, statute, action_type, action_date, penalty FROM echo_actions WHERE registry_id=$1 AND id<>$2
    ORDER BY action_date DESC NULLS LAST LIMIT 60`, [r.registry_id, id]);
  const tri = q(`SELECT doc_ctrl_num, year, chemical, onsite_total, unit FROM tri_releases WHERE frs_id=$1 ORDER BY year DESC, onsite_total DESC NULLS LAST LIMIT 40`, [r.registry_id]);
  const facs = q(`SELECT trifd, max(facility_name) n FROM tri_releases WHERE frs_id=$1 GROUP BY trifd ORDER BY max(year) DESC LIMIT 3`, [r.registry_id]); // facility pages on this site
  return { r, others, tri, facs };
});

export const nrcRecord = c("nrc", (id: string) => {
  const [r] = q(`SELECT seqnos, report_year, incident_at, incident_type, incident_cause, raw_county, parish, nearest_city, waterbody_raw waterbody
    FROM nrc_incidents WHERE seqnos=$1`, [id]);
  if (!r) return null;
  const materials = q(`SELECT material, amount, unit, reached_water, amount_in_water, unit_in_water FROM nrc_materials WHERE seqnos=$1 ORDER BY material`, [id]);
  return { r, materials };
});

export const lastRuns = c("runs", () => q(`SELECT source, finished_at, status FROM collector_runs ORDER BY source`));

export const sitemapIds = c("sitemap", () => q(`SELECT 'tri' kind, doc_ctrl_num rid, facility_name s, chemical a, CAST(year AS TEXT) e FROM tri_releases WHERE parish IN ${SCOPE}
    UNION ALL SELECT 'echo', a.id, f.name, a.action_type, substr(a.action_date,1,10) FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE f.parish IN ${SCOPE}
    UNION ALL SELECT 'nrc', seqnos, nearest_city, incident_type, substr(incident_at,1,10) FROM nrc_incidents WHERE parish IN ${SCOPE}`)
  .map(r => ({ ...r, e: r.e === null ? null : String(r.e) })));

// 1,4-dioxane TRI forms in the Mississippi River parishes, one row per facility and year (for the topic pages,
// which are about the river parishes; forms from the other areas are on the chemical page).
export const dioxaneByFacilityYear = c("dioxane", () => q(`SELECT trifd, max(facility_name) facility_name, max(parish) parish, max(parent_co) parent_co, year,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(coalesce(water,0)) water, sum(coalesce(onsite_total,0)) onsite_total,
      min(doc_ctrl_num) doc_ctrl_num, max(unit) unit
    FROM tri_releases WHERE chemical LIKE '1,4-dioxane' AND parish IN ${inList(RIVER.parishes)} AND coalesce(unit,'Pounds') LIKE 'pound%'
    GROUP BY trifd, year ORDER BY year, trifd`));
export const triYears = c("triyears", () => q(`SELECT min(year) lo, max(year) hi FROM tri_releases`)[0] as { lo: number | null; hi: number | null });
export const facilityActions = c("facacts", (registryId: string) => q(`SELECT a.id, a.kind, a.statute, a.lead_agency, a.action_type, a.action_date, a.penalty, a.enf_identifier, f.name
    FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE a.registry_id=$1 ORDER BY a.action_date DESC NULLS LAST`, [registryId]));

// ---------- big picture ----------
const LB = `coalesce(unit,'Pounds') LIKE 'pound%'`;
export const triTrend = c("tritrend", (parish?: string) => q(`SELECT year, count(DISTINCT trifd) facilities, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE ${LB}) air,
    sum(water) FILTER (WHERE ${LB}) water, sum(onsite_total) FILTER (WHERE ${LB}) onsite FROM tri_releases
    WHERE ${parish ? "parish = $1" : `parish IN ${SCOPE}`} GROUP BY year ORDER BY year`, parish ? [parish] : []));
export const nrcTrend = c("nrctrend", (parish?: string) => q(`SELECT ${YEAR("incident_at")} AS year, count(*) reports, count(*) FILTER (WHERE ${NOTABLE.nrc}) notable, max(incident_at) last
    FROM nrc_incidents i WHERE incident_at IS NOT NULL AND ${parish ? "parish = $1" : `parish IN ${SCOPE}`} GROUP BY 1 ORDER BY 1`, parish ? [parish] : []));
export const echoTrend = c("echotrend", (parish?: string) => q(`SELECT ${YEAR("a.action_date")} AS year, count(*) FILTER (WHERE a.kind='formal') formal,
    sum(coalesce(a.penalty,0)) FILTER (WHERE a.kind='formal') penalties, count(*) FILTER (WHERE ${NOTABLE.echo}) notable, max(a.action_date) last
    FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE a.action_date IS NOT NULL AND a.action_date >= '2022-01-01'
    AND ${parish ? "f.parish = $1" : `f.parish IN ${SCOPE}`} GROUP BY 1 ORDER BY 1`, parish ? [parish] : []));
// Largest increases in air + water releases between the two latest TRI years, by facility and chemical.
export const topIncreases = c("topinc", (limit = 6, parish?: string, medium: "water" | "air" | "both" = "both") => {
  const m = (a: string) => (medium === "both" ? `(${a}.air + ${a}.water)` : `${a}.${medium}`);
  return q(`WITH yrs AS (SELECT max(year) y FROM tri_releases),
    fc AS (SELECT trifd, max(facility_name) facility_name, max(parish) parish, max(frs_id) frs_id, chemical, year, max(unit) unit,
             sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(coalesce(water,0)) water, max(doc_ctrl_num) doc
           FROM tri_releases WHERE ${parish ? "parish = $2" : `parish IN ${SCOPE}`} AND ${LB} GROUP BY trifd, chemical, year)
    SELECT c.trifd, c.facility_name, c.parish, c.chemical, c.year, c.doc, c.air, c.water, coalesce(p.air,0) prev_air, coalesce(p.water,0) prev_water, p.year IS NULL no_prev,
      ${m('c')} - coalesce(${m('p')}, 0) change,
      (SELECT json_group_array(json_object('year', h.year, 'v', ${m('h')}) ORDER BY h.year) FROM fc h WHERE h.trifd=c.trifd AND h.chemical=c.chemical) hist
    FROM fc c LEFT JOIN fc p ON p.trifd=c.trifd AND p.chemical=c.chemical AND p.year=c.year-1
    WHERE c.year = (SELECT y FROM yrs) AND ${m('c')} - coalesce(${m('p')}, 0) > 0 ORDER BY change DESC NULLS LAST LIMIT $1`, parish ? [limit, parish] : [limit])
    .map(r => ({ ...r, no_prev: !!r.no_prev }));
});
export const topFacilities = c("topfac", (limit = 25, parish?: string) => q(`WITH y AS (SELECT max(year) y FROM tri_releases)
    SELECT trifd, max(facility_name) facility_name, max(parish) parish, max(parent_co) parent_co, year,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(coalesce(water,0)) water, sum(coalesce(onsite_total,0)) onsite, count(*) forms
    FROM tri_releases WHERE year=(SELECT y FROM y) AND ${LB} AND ${parish ? "parish = $2" : `parish IN ${SCOPE}`}
    GROUP BY trifd, year ORDER BY sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)+coalesce(water,0)) DESC LIMIT $1`, parish ? [limit, parish] : [limit]));
export const facility = c("facility", (trifd: string) => {
  const info = q(`SELECT trifd, max(facility_name) facility_name, max(city) city, max(parish) parish, max(parent_co) parent_co, max(frs_id) frs_id, max(industry_sector) sector,
    avg(lat) lat, avg(lon) lon, min(year) first_year, max(year) last_year FROM tri_releases WHERE trifd=$1 GROUP BY trifd`, [trifd]);
  if (!info.length) return null;
  const years = q(`SELECT year, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE ${LB}) air,
    sum(coalesce(water,0)) FILTER (WHERE ${LB}) water, sum(coalesce(onsite_total,0)) FILTER (WHERE ${LB}) onsite, count(*) forms
    FROM tri_releases WHERE trifd=$1 GROUP BY year ORDER BY year`, [trifd]);
  const range = q(`SELECT min(year) lo, max(year) hi FROM tri_releases`)[0];
  const chems = q(`SELECT chemical, max(unit) unit, json_group_array(json_object('year',year,'air',coalesce(fugitive_air,0)+coalesce(stack_air,0),'water',coalesce(water,0),'doc',doc_ctrl_num) ORDER BY year) hist,
    sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)+coalesce(water,0)) tot FROM tri_releases WHERE trifd=$1 GROUP BY chemical ORDER BY tot DESC NULLS LAST`, [trifd]);
  const frs = info[0].frs_id;
  const echo = frs ? q(`SELECT a.id, a.kind, a.statute, a.lead_agency, a.action_type, a.action_date, a.penalty, f.name FROM echo_actions a JOIN echo_facilities f USING (registry_id)
    WHERE a.registry_id=$1 ORDER BY a.action_date DESC NULLS LAST`, [frs]) : [];
  // Every name the facility appears under in the records (TRI forms by year, and its ECHO listing), so a reader
  // searching by the name they know finds the page. Shown with the source of each name.
  const names = q(`SELECT facility_name n, min(year) lo, max(year) hi FROM tri_releases WHERE trifd=$1 GROUP BY facility_name ORDER BY max(year) DESC, facility_name`, [trifd]);
  const echoFac = frs ? q(`SELECT name, street, city FROM echo_facilities WHERE registry_id=$1`, [frs]) : [];
  return { info: info[0], years, range, chems, echo, names, echoFac: echoFac[0] || null };
});
export const facilityIdsForSitemap = c("facids", () => q(`SELECT trifd, max(facility_name) n FROM tri_releases WHERE parish IN ${SCOPE} GROUP BY trifd ORDER BY trifd`));
// Alphabetical ignoring case (as ORDER BY lower(...) did in Postgres).
const alpha = (k: string) => (a: any, b: any) => { const x = String(a[k] ?? "").toLowerCase(), y = String(b[k] ?? "").toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; };
// Facility directory: every TRI facility in scope, alphabetical. No quantities, so the list is not a ranking.
export const facilityDirectory = c("facdir", (parish?: string) => q(`SELECT trifd, max(facility_name) facility_name, max(parish) parish, max(city) city, max(parent_co) parent_co,
      min(year) first_year, max(year) last_year, count(*) forms, count(DISTINCT chemical) chems
    FROM tri_releases WHERE ${parish ? "parish = $1" : `parish IN ${SCOPE}`} GROUP BY trifd`, parish ? [parish] : []).sort(alpha("facility_name")));

// ---------- context ----------
// The same chemical and year at wider areas: the record's parish, every parish this site covers, and all of Louisiana (pounds only).
function triFitsNow(chemical: string, year: number, parish: string | null) {
  const A = inList(SCOPE_PARISHES);
  const [r] = q(`SELECT
      count(DISTINCT trifd) FILTER (WHERE parish = $3) p_fac, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE parish = $3) p_air,
      sum(coalesce(water,0)) FILTER (WHERE parish = $3) p_water, sum(coalesce(onsite_total,0)) FILTER (WHERE parish = $3) p_tot,
      count(DISTINCT trifd) FILTER (WHERE parish IN ${A}) r_fac, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE parish IN ${A}) r_air,
      sum(coalesce(water,0)) FILTER (WHERE parish IN ${A}) r_water, sum(coalesce(onsite_total,0)) FILTER (WHERE parish IN ${A}) r_tot,
      count(DISTINCT trifd) s_fac, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) s_air, sum(coalesce(water,0)) s_water, sum(coalesce(onsite_total,0)) s_tot
    FROM tri_releases WHERE chemical = $1 AND year = $2 AND coalesce(unit,'Pounds') LIKE 'pound%'`, [chemical, year, parish]);
  const [us] = q(`SELECT facilities u_fac, states u_states, air u_air, water u_water, onsite_total u_tot FROM tri_us_chem_year
    WHERE chemical = $1 AND year = $2 AND unit LIKE 'pound%'`, [chemical, year]);
  return { ...r, ...(us || {}), area_name: null, area_n: SCOPE_PARISHES.length };
}
export const triFits = c("fits", triFitsNow);

// The fixed set of measures, by year, for all covered parishes or one parish (see the plan: same measures at every level).
export const measures = c("measures", (parish?: string) => {
  const where = parish ? "parish = $1" : `parish IN ${SCOPE}`, args = parish ? [parish] : [];
  const tri = q(`SELECT year, count(DISTINCT trifd) facilities, count(*) forms,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE ${LB}) air, sum(coalesce(water,0)) FILTER (WHERE ${LB}) water,
      sum(max(coalesce(onsite_total,0)-coalesce(fugitive_air,0)-coalesce(stack_air,0)-coalesce(water,0),0)) FILTER (WHERE ${LB}) land,
      sum(coalesce(offsite_total,0)) FILTER (WHERE ${LB}) offsite, sum(coalesce(onsite_total,0)) FILTER (WHERE ${LB} AND carcinogen) carc
    FROM tri_releases WHERE ${where} GROUP BY year ORDER BY year`, args);
  const nrc = q(`SELECT ${YEAR("incident_at")} AS year, count(*) reports, max(incident_at) last, count(*) FILTER (WHERE i.reached_water = 1) water
    FROM nrc_incidents i WHERE incident_at IS NOT NULL AND ${where} GROUP BY 1 ORDER BY 1`, args);
  const echo = q(`SELECT ${YEAR("a.action_date")} AS year, count(*) FILTER (WHERE a.kind='formal') formal,
      count(*) FILTER (WHERE a.kind<>'formal') notices, sum(coalesce(a.penalty,0)) FILTER (WHERE a.kind='formal') penalties, max(a.action_date) last
    FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE a.action_date IS NOT NULL AND a.action_date >= '2022-01-01' AND f.${where} GROUP BY 1 ORDER BY 1`, args);
  const insp = q(`SELECT ${YEAR("insp_date")} AS year, count(*) n, max(insp_date) last
    FROM echo_inspections WHERE insp_date >= '2022-01-01' AND ${where} GROUP BY 1 ORDER BY 1`, args);
  const dmr = q(`SELECT y.year, sum(y.exceedances) ex, sum(y.values_with_limit) vals, (SELECT max(period_end) FROM dmr_exceedances) last
    FROM dmr_permit_year y JOIN dmr_permits p USING (npdes_id) WHERE y.year >= 2022 AND p.${where} GROUP BY 1 ORDER BY 1`, args);
  return { tri, nrc, echo, insp, dmr };
});

// ---------- inspections and permit limits (ECHO) ----------
export const facilityInspections = c("insp", (frs: string) =>
  q(`SELECT insp_date, program, insp_type, agency, source_id, outcome FROM echo_inspections WHERE registry_id = $1 ORDER BY insp_date DESC, program`, [frs]));
// LDEQ EDMS document listings for a facility: LDEQ sites (AIs) whose alternate IDs include the facility's TRI ID.
// Only document kinds that are about the facility's conduct or permits (no manifests, DMRs, mail, fees); the data file holds only those.
// LDEQ's free-text descriptions are not in the data file: they can name people. Only reference numbers extracted from them are.
export const LDEQ_KEEP = KEEP;
export const facilityLdeqDocs = c("ldeq", (trifd: string) => {
  const ais = q(`SELECT ai, max(name) name FROM edms_ai_tri WHERE trifd = $1 GROUP BY ai ORDER BY ai`, [trifd]);
  if (!ais.length) return { ais: [], docs: [], total: 0 };
  const inAis = `d.id IN (SELECT doc_id FROM edms_doc_ai WHERE ai IN (SELECT ai FROM edms_ai_tri WHERE trifd = $1))`;
  const docs = q(`SELECT d.id, d.document_date, d.document_type, d.document_subtype, d.pages, d.url, d.refs FROM edms_docs d
    WHERE ${inAis} ORDER BY d.document_date DESC NULLS LAST, CAST(d.id AS INTEGER) DESC LIMIT 60`, [trifd]);
  const [n] = q(`SELECT count(*) n FROM edms_docs d WHERE ${inAis}`, [trifd]);
  return { ais, docs: docs.map(r => ({ ...r, description: undefined })), total: n?.n || 0 };
});
export const facilityDmr = c("dmr", (frs: string) => {
  const ex = q(`SELECT npdes_id, outfall, parameter, location_desc, period_end, limit_value, limit_unit, stat_base, value_type, dmr_value, exceedance_pct
    FROM dmr_exceedances WHERE registry_id = $1 ORDER BY period_end DESC, parameter`, [frs]);
  const permits = q(`SELECT p.npdes_id, p.major_minor, p.start_date, p.end_date, coalesce(sum(y.values_with_limit),0) vals, coalesce(sum(y.exceedances),0) ex
    FROM dmr_permits p LEFT JOIN dmr_permit_year y USING (npdes_id) WHERE p.registry_id = $1 GROUP BY 1,2,3,4 ORDER BY 1`, [frs]);
  return { ex, permits };
});
// EPA's List of Lists entries for a CAS number (reportable quantities and other thresholds).
export const rqFor = c("rq", (cas: string | null) => cas
  ? q(`SELECT name, cas, cercla_rq, epcra_ehs_rq, caa_112r_tq, version FROM rq_list WHERE cas = $1 ORDER BY name`, [cas]) : []);

// ---------- chemicals ----------
export const chemicalIndex = c("chemidx", () => q(`WITH y AS (SELECT max(year) y FROM tri_releases)
    SELECT chemical, max(cas) cas, max(carcinogen) carcinogen, max(pbt) pbt, max(pfas) pfas, count(DISTINCT trifd) facilities,
      min(year) first_year, max(year) last_year,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)+coalesce(water,0)) FILTER (WHERE year=(SELECT y FROM y) AND ${LB}) aw_latest
    FROM tri_releases WHERE parish IN ${SCOPE} GROUP BY chemical`).map(bools).sort(alpha("chemical")));
export const chemical = c("chem", (name: string) => {
  const years = q(`SELECT year, count(DISTINCT trifd) facilities,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE ${LB}) air, sum(coalesce(water,0)) FILTER (WHERE ${LB}) water,
      sum(max(coalesce(onsite_total,0)-coalesce(fugitive_air,0)-coalesce(stack_air,0)-coalesce(water,0),0)) FILTER (WHERE ${LB}) land,
      sum(coalesce(offsite_total,0)) FILTER (WHERE ${LB}) offsite, min(${LB}) all_lb
    FROM tri_releases WHERE chemical = $1 AND parish IN ${SCOPE} GROUP BY year ORDER BY year`, [name]).map(r => ({ ...r, all_lb: r.all_lb === null ? null : !!r.all_lb }));
  const state = q(`SELECT year, count(DISTINCT trifd) facilities, sum(coalesce(onsite_total,0)) FILTER (WHERE ${LB}) onsite,
      sum(coalesce(onsite_total,0)) FILTER (WHERE ${LB} AND parish IN ${SCOPE}) scope_onsite
    FROM tri_releases WHERE chemical = $1 GROUP BY year ORDER BY year`, [name]);
  const facs = q(`SELECT trifd, facility_name, parish, year, doc_ctrl_num, air, water, unit FROM (
      SELECT trifd, facility_name, parish, year, doc_ctrl_num, coalesce(fugitive_air,0)+coalesce(stack_air,0) air, coalesce(water,0) water, unit,
        row_number() OVER (PARTITION BY trifd ORDER BY year DESC) rn
      FROM tri_releases WHERE chemical = $1 AND parish IN ${SCOPE}) WHERE rn = 1 ORDER BY trifd`, [name]);
  const [info] = q(`SELECT max(cas) cas, max(carcinogen) carcinogen, max(pbt) pbt, max(pfas) pfas, min(year) lo, max(year) hi FROM tri_releases WHERE chemical = $1`, [name]).map(bools);
  const range = q(`SELECT min(year) lo, max(year) hi FROM tri_releases`)[0];
  const us = q(`SELECT year, facilities, states, onsite_total FROM tri_us_chem_year WHERE chemical = $1 AND unit LIKE 'pound%' ORDER BY year`, [name]);
  const rq = info?.cas ? q(`SELECT name, cas, cercla_rq, epcra_ehs_rq, caa_112r_tq, version FROM rq_list WHERE cas = $1 ORDER BY name`, [info.cas]) : [];
  return { years, state, us, rq, facs: facs.sort((a: any, b: any) => String(a.facility_name).localeCompare(String(b.facility_name), "en", { numeric: true })), info, range };
});

// ---------- map and near me ----------
export const mapPoints = c("map", (nrcYear: number, parish?: string) => {
  const w = parish ? "parish = $2" : `parish IN ${SCOPE}`, args: unknown[] = parish ? [nrcYear, parish] : [nrcYear];
  const fac = q(`SELECT trifd, max(facility_name) facility_name, avg(lat) lat, avg(lon) lon FROM tri_releases
    WHERE lat IS NOT NULL AND lon IS NOT NULL AND ${w} AND $1 IS NOT NULL GROUP BY trifd ORDER BY trifd`, args);
  const nrc = q(`SELECT seqnos, incident_at, incident_type, nearest_city, lat, lon FROM nrc_incidents
    WHERE lat IS NOT NULL AND lon IS NOT NULL AND ${YEAR("incident_at")} = $1 AND ${w} ORDER BY seqnos`, args);
  return { fac, nrc };
});
// Everything with a location within `radius` miles of a point (rough box filter here; exact distance in JS).
export const nearby = c("near", (lat: number, lon: number, radius: number, since: string, echoSince = since) => {
  const dLat = radius / 69, dLon = radius / (69 * Math.cos(lat * Math.PI / 180));
  const box = [lat - dLat, lat + dLat, lon - dLon, lon + dLon];
  const fac = q(`SELECT trifd, max(facility_name) facility_name, max(parish) parish, avg(lat) lat, avg(lon) lon, max(year) last_year, count(DISTINCT chemical) chems, max(frs_id) frs_id
    FROM tri_releases WHERE lat BETWEEN $1 AND $2 AND lon BETWEEN $3 AND $4 GROUP BY trifd`, box);
  const echo = q(`SELECT f.registry_id, f.name, f.parish, f.lat, f.lon, count(*) FILTER (WHERE a.kind='formal') formal, count(*) FILTER (WHERE a.kind<>'formal') notices
    FROM echo_facilities f JOIN echo_actions a USING (registry_id) WHERE f.lat BETWEEN $1 AND $2 AND f.lon BETWEEN $3 AND $4 AND a.action_date >= $5
    GROUP BY f.registry_id, f.name, f.parish, f.lat, f.lon`, [...box, echoSince]);
  const nrc = q(`SELECT seqnos, incident_at, incident_type, nearest_city, parish, lat, lon, ${MATERIALS} materials
    FROM nrc_incidents i WHERE lat BETWEEN $1 AND $2 AND lon BETWEEN $3 AND $4 AND incident_at >= $5 ORDER BY incident_at DESC`, [...box, since]);
  return { fac, echo, nrc };
});
// Facility-level measures by year (TRI for this facility; ECHO for its FRS registry ID).
export const facilityMeasures = c("facmeasures", (trifd: string, frs: string | null) => {
  const tri = q(`SELECT year, 1 facilities, count(*) forms,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE ${LB}) air, sum(coalesce(water,0)) FILTER (WHERE ${LB}) water,
      sum(max(coalesce(onsite_total,0)-coalesce(fugitive_air,0)-coalesce(stack_air,0)-coalesce(water,0),0)) FILTER (WHERE ${LB}) land,
      sum(coalesce(offsite_total,0)) FILTER (WHERE ${LB}) offsite, coalesce(sum(coalesce(onsite_total,0)) FILTER (WHERE ${LB} AND carcinogen),0) carc
    FROM tri_releases WHERE trifd = $1 GROUP BY year ORDER BY year`, [trifd]);
  const echo = frs ? q(`SELECT ${YEAR("action_date")} AS year, count(*) FILTER (WHERE kind='formal') formal,
      count(*) FILTER (WHERE kind<>'formal') notices, coalesce(sum(coalesce(penalty,0)) FILTER (WHERE kind='formal'),0) penalties, max(action_date) last
    FROM echo_actions WHERE registry_id = $1 AND action_date >= '2022-01-01' GROUP BY 1 ORDER BY 1`, [frs]) : [];
  const insp = frs ? q(`SELECT ${YEAR("insp_date")} AS year, count(*) n, (SELECT max(insp_date) FROM echo_inspections) last
    FROM echo_inspections WHERE registry_id = $1 AND insp_date >= '2022-01-01' GROUP BY 1 ORDER BY 1`, [frs]) : [];
  const dmr = frs ? q(`SELECT y.year, sum(y.exceedances) ex, sum(y.values_with_limit) vals, (SELECT max(period_end) FROM dmr_exceedances) last
    FROM dmr_permit_year y JOIN dmr_permits p USING (npdes_id) WHERE p.registry_id = $1 AND y.year >= 2022 GROUP BY 1 ORDER BY 1`, [frs]) : [];
  return { tri, echo, insp, dmr, hasDmr: frs ? q(`SELECT 1 FROM dmr_permits WHERE registry_id = $1 LIMIT 1`, [frs]).length > 0 : false };
});

// ---------- ECHO sites without a TRI facility page ----------
// Places EPA ECHO lists with enforcement actions that file no TRI reports (drinking water systems, small plants,
// shops). Searches for these places by name land on single records; each gets one page that gathers them.
const NO_TRI = `NOT EXISTS (SELECT 1 FROM tri_releases t WHERE t.frs_id = f.registry_id)`;
const HAS_ACTION = `EXISTS (SELECT 1 FROM echo_actions a WHERE a.registry_id = f.registry_id)`;
// Index gate (Earn the Answer W13, Dec 21, 2026): a site page is offered to search engines only when ECHO lists at
// least 2 formal enforcement actions, any penalty, or 10+ listings of any kind (a long run of notices, as for small
// water systems people search by name). A 200-page sample passed 71 (about 1,800 of 5,114 pages). The rest stay live
// for visitors and links, as noindex,follow and out of the sitemap.
const SITE_GATE = `((SELECT count(*) FROM echo_actions a WHERE a.registry_id = f.registry_id AND a.kind = 'formal') >= 2
    OR EXISTS (SELECT 1 FROM echo_actions a WHERE a.registry_id = f.registry_id AND a.kind = 'formal' AND a.penalty > 0)
    OR (SELECT count(*) FROM echo_actions a WHERE a.registry_id = f.registry_id) >= 10)`;
const siteGateSql = `SELECT f.registry_id, f.name FROM echo_facilities f
    WHERE f.parish IN ${SCOPE} AND ${HAS_ACTION} AND ${NO_TRI} AND ${SITE_GATE} ORDER BY f.registry_id`;
export const siteIdsForSitemap = c("siteids", () => q(siteGateSql));
// Sync check for robots tags: true when /sites/{id} passes the gate. Before data loads, nothing is indexable anyway.
export function siteIndexed(id: string): boolean {
  if (!file) return false;
  return cached("siteidx", () => new Set(q(siteGateSql).map((r: any) => String(r.registry_id)))).has(id);
}
export const parishSites = c("psites", (parish: string) => q(`SELECT f.registry_id, f.name, f.city, f.programs, count(a.id) n
    FROM echo_facilities f JOIN echo_actions a ON a.registry_id = f.registry_id WHERE f.parish = $1 AND ${NO_TRI} GROUP BY f.registry_id`, [parish]).sort(alpha("name")));
export const site = c("site", (id: string) => {
  const [f] = q(`SELECT registry_id, name, street, city, parish, lat, lon, programs FROM echo_facilities WHERE registry_id = $1`, [id]);
  if (!f) return null;
  const tri = q(`SELECT trifd, max(facility_name) n FROM tri_releases WHERE frs_id = $1 GROUP BY trifd ORDER BY max(year) DESC LIMIT 1`, [id]);
  const actions = q(`SELECT id, kind, statute, lead_agency, action_type, action_date, penalty, enf_identifier FROM echo_actions WHERE registry_id = $1
    ORDER BY action_date DESC NULLS LAST`, [id]);
  return { f, tri: tri[0] || null, actions };
});

// ---------- TRI: one page per facility and chemical ----------
// Each TRI form (document control number) is shown on its facility's page for that chemical, which lists every year.
// The index maps a form to that page, for links and for redirects from the old one-page-per-form URLs.
type TriTarget = { trifd: string; fac: string; chem: string; year: number };
let triIdx: Map<string, TriTarget> | null = null;
export function triTarget(doc: string): TriTarget | null {
  if (!file) return null;
  if (!triIdx) {
    const names = new Map(q(`SELECT trifd, max(facility_name) n FROM tri_releases GROUP BY trifd`).map(r => [r.trifd, r.n]));
    triIdx = new Map(q(`SELECT doc_ctrl_num doc, trifd, chemical, year FROM tri_releases`).map(r => [r.doc, { trifd: r.trifd, fac: names.get(r.trifd), chem: r.chemical, year: Number(r.year) }]));
  }
  return triIdx.get(doc) || null;
}
// Facility and chemical pairs in scope, for the sitemap.
export const triChemsForSitemap = c("trichems", () => q(`SELECT trifd, max(facility_name) OVER (PARTITION BY trifd) n, chemical FROM tri_releases WHERE parish IN ${SCOPE}`)
  .reduce((m: Map<string, any>, r: any) => m.set(r.trifd + "|" + r.chemical, r), new Map()).values().toArray().sort((a: any, b: any) => a.trifd < b.trifd ? -1 : a.trifd > b.trifd ? 1 : a.chemical < b.chemical ? -1 : 1));
export const triChem = c("trichem", (trifd: string, chemSlug: string) => {
  const chems = q(`SELECT chemical, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)+coalesce(water,0)) tot, max(year) last, max(unit) unit FROM tri_releases WHERE trifd=$1 GROUP BY chemical ORDER BY tot DESC`, [trifd]);
  const chem = chems.find(r => slugify(r.chemical) === chemSlug)?.chemical;
  if (!chem) return null;
  const forms = q(`SELECT * FROM tri_releases WHERE trifd=$1 AND chemical=$2 ORDER BY year DESC, doc_ctrl_num`, [trifd, chem]).map(bools);
  const [fac] = q(`SELECT max(facility_name) n FROM tri_releases WHERE trifd=$1`, [trifd]);
  const range = q(`SELECT min(year) lo, max(year) hi FROM tri_releases`)[0];
  const r = forms[0];
  const fits = triFitsNow(chem, Number(r.year), r.parish);
  const echoN = r.frs_id ? q(`SELECT count(*) n FROM echo_actions WHERE registry_id=$1`, [r.frs_id])[0].n : 0;
  return { chem, forms, facName: fac.n, range, fits, others: chems.filter(x => x.chemical !== chem), echoN };
});
