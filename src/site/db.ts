// Read-only queries for the site. Reads the tables the collector fills; never writes.
import { sql } from "bun";
import { RIVER, areaOf, SCOPE_PARISHES } from "../scope.ts";
// SQL list from the fixed parish names in scope.ts (constants, never user input).
const inList = (ps: string[]) => `(${ps.map(p => `'${p.replace(/'/g, "")}'`).join(",")})`;

export type Filters = { source?: string; parish?: string; year?: number; q?: string; water?: string; notable?: boolean; page: number; limit?: number };
export type FeedRow = {
  kind: "tri" | "echo" | "nrc"; rid: string; d: Date | null; parish: string | null; subject: string | null;
  a: string | null; b: string | null; c: string | null; e: string | null; waterbody: string | null;
};
export const PAGE_SIZE = 50;
const SCOPE = `(SELECT parish FROM scope_parishes)`;
// "Notable" rules. Shown on /about; keep the two in step.
export const NOTABLE = {
  tri: `EXISTS (SELECT 1 FROM flags_tri_yoy fl WHERE fl.trifd=t.trifd AND fl.chemical=t.chemical AND fl.year=t.year)`,
  echo: `(a.kind='formal' AND coalesce(a.penalty,0) >= 10000)`,
  nrc: `EXISTS (SELECT 1 FROM nrc_materials m WHERE m.seqnos=i.seqnos AND upper(m.reached_water) IN ('Y','YES','TRUE') AND (
          (coalesce(m.unit_in_water,m.unit) ILIKE 'GALLON%' AND m.amount_in_water >= 100) OR (coalesce(m.unit_in_water,m.unit) ILIKE 'BARREL%' AND m.amount_in_water >= 3)
          OR (coalesce(m.unit_in_water,m.unit) ILIKE 'POUND%' AND m.amount_in_water >= 1000)))`,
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
    if (f.q) { const q = p(`%${f.q}%`); w.push(`(t.facility_name ILIKE ${q} OR t.chemical ILIKE ${q} OR t.parent_co ILIKE ${q})`); }
    if (water === "any") w.push(`coalesce(t.water,0) > 0`);
    if (f.notable) w.push(NOTABLE.tri);
    parts.push(`SELECT 'tri' kind, t.doc_ctrl_num rid, make_date(t.year,12,31) d, t.parish, t.facility_name subject, t.chemical a,
      t.onsite_total::text b, t.unit c, t.year::text e, null::text waterbody FROM tri_releases t WHERE ${w.join(" AND ")}`);
  }
  if (want("echo") && water === "") {
    const w = [`f.parish IN ${SCOPE}`];
    if (f.parish) w.push(`f.parish = ${p(f.parish)}`);
    if (f.year) w.push(`extract(year FROM a.action_date) = ${p(f.year)}`);
    if (f.q) { const q = p(`%${f.q}%`); w.push(`(f.name ILIKE ${q} OR a.action_type ILIKE ${q})`); }
    if (f.notable) w.push(NOTABLE.echo);
    parts.push(`SELECT 'echo' kind, a.id rid, a.action_date d, f.parish, f.name subject, a.action_type a, a.statute b, a.kind c, a.penalty::text e, null::text waterbody
      FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE ${w.join(" AND ")}`);
  }
  if (want("nrc")) {
    const w = [`i.parish IN ${SCOPE}`];
    if (f.parish) w.push(`i.parish = ${p(f.parish)}`);
    if (f.year) w.push(`extract(year FROM i.incident_at) = ${p(f.year)}`);
    if (f.q) { const q = p(`%${f.q}%`); w.push(`(i.nearest_city ILIKE ${q} OR i.incident_type ILIKE ${q} OR EXISTS (SELECT 1 FROM nrc_materials m WHERE m.seqnos=i.seqnos AND m.material ILIKE ${q}))`); }
    if (water === "any") w.push(`EXISTS (SELECT 1 FROM nrc_materials m WHERE m.seqnos=i.seqnos AND upper(m.reached_water) IN ('Y','YES','TRUE'))`);
    else if (water) w.push(`upper(trim(i.details->>'BODY_OF_WATER')) = ${p(water)}`);
    if (f.notable) w.push(NOTABLE.nrc);
    parts.push(`SELECT 'nrc' kind, i.seqnos rid, i.incident_at::date d, i.parish, i.nearest_city subject, i.incident_type a,
      (SELECT string_agg(DISTINCT m.material, '; ') FROM nrc_materials m WHERE m.seqnos=i.seqnos) b, i.incident_cause c, null::text e,
      nullif(upper(trim(i.details->>'BODY_OF_WATER')),'') waterbody FROM nrc_incidents i WHERE ${w.join(" AND ")}`);
  }
  return parts;
}

export async function feed(f: Filters): Promise<{ rows: FeedRow[]; total: number }> {
  const params: unknown[] = [];
  const parts = feedParts(f, params);
  if (!parts.length) return { rows: [], total: 0 };
  const union = parts.join("\nUNION ALL\n");
  const [{ n }] = await sql.unsafe(`SELECT count(*)::int n FROM (${union}) u`, params);
  const rows = await sql.unsafe(`SELECT * FROM (${union}) u ORDER BY d DESC NULLS LAST, kind, rid LIMIT ${f.limit ?? PAGE_SIZE} OFFSET ${(Math.max(1, f.page) - 1) * PAGE_SIZE}`, params);
  return { rows: rows as FeedRow[], total: n };
}

export async function scopeParishes(): Promise<string[]> {
  return (await sql`SELECT parish FROM scope_parishes ORDER BY parish`).map((r: any) => r.parish);
}

// Bodies of water named in NRC reports in scope, most frequent first.
export async function waterbodies(): Promise<{ name: string; n: number }[]> {
  return await sql`SELECT upper(trim(details->>'BODY_OF_WATER')) name, count(*)::int n FROM nrc_incidents
    WHERE parish IN (SELECT parish FROM scope_parishes) AND coalesce(trim(details->>'BODY_OF_WATER'),'') <> ''
    GROUP BY 1 HAVING count(*) >= 3 ORDER BY n DESC LIMIT 40`;
}

export async function parishSummary(parish: string) {
  const tri = await sql`SELECT year, count(*)::int forms, count(DISTINCT trifd)::int facilities, sum(onsite_total) FILTER (WHERE coalesce(unit,'Pounds') ILIKE 'pound%') onsite, sum(water) FILTER (WHERE coalesce(unit,'Pounds') ILIKE 'pound%') water
    FROM tri_releases WHERE parish=${parish} GROUP BY year ORDER BY year`;
  const echo = await sql`SELECT extract(year FROM a.action_date)::int AS year, count(*) FILTER (WHERE a.kind='formal')::int formal,
    count(*) FILTER (WHERE a.kind<>'formal')::int notices, sum(coalesce(a.penalty,0)) FILTER (WHERE a.kind='formal') penalties
    FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE f.parish=${parish} AND a.action_date IS NOT NULL GROUP BY 1 ORDER BY 1`;
  const nrc = await sql`SELECT extract(year FROM incident_at)::int AS year, count(*)::int reports FROM nrc_incidents
    WHERE parish=${parish} AND incident_at IS NOT NULL GROUP BY 1 ORDER BY 1`;
  return { tri, echo, nrc };
}

export async function triRecord(id: string) {
  const [r] = await sql`SELECT * FROM tri_releases WHERE doc_ctrl_num=${id}`;
  if (!r) return null;
  const history = await sql`SELECT year, sum(fugitive_air) fugitive_air, sum(stack_air) stack_air, sum(water) water, sum(onsite_total) onsite_total,
    string_agg(doc_ctrl_num, ', ') docs FROM tri_releases WHERE trifd=${r.trifd} AND chemical=${r.chemical} GROUP BY year ORDER BY year`;
  const years = await sql`SELECT min(year) lo, max(year) hi FROM tri_releases`;
  const sameYear = await sql`SELECT doc_ctrl_num, chemical, onsite_total, unit FROM tri_releases WHERE trifd=${r.trifd} AND year=${r.year} AND doc_ctrl_num<>${id} ORDER BY onsite_total DESC NULLS LAST LIMIT 60`;
  const echo = r.frs_id ? await sql`SELECT a.id, a.kind, a.statute, a.action_type, a.action_date, a.penalty, f.name FROM echo_actions a JOIN echo_facilities f USING (registry_id)
    WHERE a.registry_id=${r.frs_id} ORDER BY a.action_date DESC NULLS LAST LIMIT 40` : [];
  const fits = await triFits(r.chemical, r.year, r.parish);
  const [fac] = await sql`SELECT max(facility_name) n FROM tri_releases WHERE trifd=${r.trifd}`; // the name the facility page URL uses
  return { r, history, range: years[0], sameYear, echo, fits, facName: fac?.n || r.facility_name };
}

export async function echoRecord(id: string) {
  const [r] = await sql`SELECT a.*, f.name, f.street, f.city, f.parish, f.programs, f.tri_ids FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE a.id=${id}`;
  if (!r) return null;
  const others = await sql`SELECT id, kind, statute, action_type, action_date, penalty FROM echo_actions WHERE registry_id=${r.registry_id} AND id<>${id}
    ORDER BY action_date DESC NULLS LAST LIMIT 60`;
  const tri = await sql`SELECT doc_ctrl_num, year, chemical, onsite_total, unit FROM tri_releases WHERE frs_id=${r.registry_id} ORDER BY year DESC, onsite_total DESC NULLS LAST LIMIT 40`;
  const facs = await sql`SELECT trifd, max(facility_name) n FROM tri_releases WHERE frs_id=${r.registry_id} GROUP BY trifd ORDER BY max(year) DESC LIMIT 3`; // facility pages on this site
  return { r, others, tri, facs };
}

export async function nrcRecord(id: string) {
  const [r] = await sql`SELECT seqnos, report_year, incident_at, incident_type, incident_cause, raw_county, parish, nearest_city, details->>'BODY_OF_WATER' waterbody
    FROM nrc_incidents WHERE seqnos=${id}`;
  if (!r) return null;
  const materials = await sql`SELECT material, amount, unit, reached_water, amount_in_water, unit_in_water FROM nrc_materials WHERE seqnos=${id} ORDER BY material`;
  return { r, materials };
}

export async function lastRuns() {
  return await sql`SELECT DISTINCT ON (source) source, finished_at, status FROM collector_runs WHERE status='ok' ORDER BY source, finished_at DESC`;
}

export async function sitemapIds() {
  return await sql`SELECT 'tri' kind, doc_ctrl_num rid, facility_name s, chemical a, year::text e FROM tri_releases WHERE parish IN (SELECT parish FROM scope_parishes)
    UNION ALL SELECT 'echo', a.id, f.name, a.action_type, a.action_date::text FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE f.parish IN (SELECT parish FROM scope_parishes)
    UNION ALL SELECT 'nrc', seqnos, nearest_city, incident_type, incident_at::date::text FROM nrc_incidents WHERE parish IN (SELECT parish FROM scope_parishes)`;
}

// 1,4-dioxane TRI forms in the Mississippi River parishes, one row per facility and year (for the topic pages,
// which are about the river parishes; forms from the other areas are on the chemical page).
export async function dioxaneByFacilityYear() {
  return await sql`SELECT trifd, max(facility_name) facility_name, max(parish) parish, max(parent_co) parent_co, year,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(coalesce(water,0)) water, sum(coalesce(onsite_total,0)) onsite_total,
      min(doc_ctrl_num) doc_ctrl_num, max(unit) unit
    FROM tri_releases WHERE chemical ILIKE '1,4-dioxane' AND parish IN ${sql.unsafe(inList(RIVER.parishes))} AND coalesce(unit,'Pounds') ILIKE 'pound%'
    GROUP BY trifd, year ORDER BY year, trifd`;
}
export async function triYears() {
  const [r] = await sql`SELECT min(year) lo, max(year) hi FROM tri_releases`;
  return r as { lo: number | null; hi: number | null };
}
export async function facilityActions(registryId: string) {
  return await sql`SELECT a.id, a.kind, a.statute, a.lead_agency, a.action_type, a.action_date, a.penalty, a.enf_identifier, f.name
    FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE a.registry_id=${registryId} ORDER BY a.action_date DESC NULLS LAST`;
}
// ---------- big picture ----------
const LB = `coalesce(unit,'Pounds') ILIKE 'pound%'`;
export async function triTrend(parish?: string) {
  return await sql.unsafe(`SELECT year, count(DISTINCT trifd)::int facilities, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE ${LB}) air,
    sum(water) FILTER (WHERE ${LB}) water, sum(onsite_total) FILTER (WHERE ${LB}) onsite FROM tri_releases
    WHERE ${parish ? "parish = $1" : `parish IN ${SCOPE}`} GROUP BY year ORDER BY year`, parish ? [parish] : []);
}
export async function nrcTrend(parish?: string) {
  return await sql.unsafe(`SELECT extract(year FROM incident_at)::int AS year, count(*)::int reports, count(*) FILTER (WHERE ${NOTABLE.nrc})::int notable, max(incident_at) last
    FROM nrc_incidents i WHERE incident_at IS NOT NULL AND ${parish ? "parish = $1" : `parish IN ${SCOPE}`} GROUP BY 1 ORDER BY 1`, parish ? [parish] : []);
}
export async function echoTrend(parish?: string) {
  return await sql.unsafe(`SELECT extract(year FROM a.action_date)::int AS year, count(*) FILTER (WHERE a.kind='formal')::int formal,
    sum(coalesce(a.penalty,0)) FILTER (WHERE a.kind='formal') penalties, count(*) FILTER (WHERE ${NOTABLE.echo})::int notable, max(a.action_date) last
    FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE a.action_date IS NOT NULL AND a.action_date >= date '2022-01-01'
    AND ${parish ? "f.parish = $1" : `f.parish IN ${SCOPE}`} GROUP BY 1 ORDER BY 1`, parish ? [parish] : []);
}
// Largest increases in air + water releases between the two latest TRI years, by facility and chemical.
export async function topIncreases(limit = 6, parish?: string, medium: "water" | "air" | "both" = "both") {
  const m = (a: string) => (medium === "both" ? `(${a}.air + ${a}.water)` : `${a}.${medium}`);
  return await sql.unsafe(`WITH yrs AS (SELECT max(year) y FROM tri_releases),
    fc AS (SELECT trifd, max(facility_name) facility_name, max(parish) parish, max(frs_id) frs_id, chemical, year, max(unit) unit,
             sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(coalesce(water,0)) water, max(doc_ctrl_num) doc
           FROM tri_releases WHERE ${parish ? "parish = $2" : `parish IN ${SCOPE}`} AND ${LB} GROUP BY trifd, chemical, year)
    SELECT c.trifd, c.facility_name, c.parish, c.chemical, c.year, c.doc, c.air, c.water, coalesce(p.air,0) prev_air, coalesce(p.water,0) prev_water, p.year IS NULL no_prev,
      ${m('c')} - coalesce(${m('p')}, 0) change,
      (SELECT json_agg(json_build_object('year', h.year, 'v', ${m('h')}) ORDER BY h.year) FROM fc h WHERE h.trifd=c.trifd AND h.chemical=c.chemical) hist
    FROM fc c LEFT JOIN fc p ON p.trifd=c.trifd AND p.chemical=c.chemical AND p.year=c.year-1
    WHERE c.year = (SELECT y FROM yrs) AND ${m('c')} - coalesce(${m('p')}, 0) > 0 ORDER BY change DESC NULLS LAST LIMIT $1`, parish ? [limit, parish] : [limit]);
}
export async function topFacilities(limit = 25, parish?: string) {
  return await sql.unsafe(`WITH y AS (SELECT max(year) y FROM tri_releases)
    SELECT trifd, max(facility_name) facility_name, max(parish) parish, max(parent_co) parent_co, year,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(coalesce(water,0)) water, sum(coalesce(onsite_total,0)) onsite, count(*)::int forms
    FROM tri_releases WHERE year=(SELECT y FROM y) AND ${LB} AND ${parish ? "parish = $2" : `parish IN ${SCOPE}`}
    GROUP BY trifd, year ORDER BY sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)+coalesce(water,0)) DESC LIMIT $1`, parish ? [limit, parish] : [limit]);
}
export async function facility(trifd: string) {
  const info = await sql`SELECT trifd, max(facility_name) facility_name, max(city) city, max(parish) parish, max(parent_co) parent_co, max(frs_id) frs_id, max(industry_sector) sector,
    avg(lat) lat, avg(lon) lon, min(year) first_year, max(year) last_year FROM tri_releases WHERE trifd=${trifd} GROUP BY trifd`;
  if (!info.length) return null;
  const years = await sql`SELECT year, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE coalesce(unit,'Pounds') ILIKE 'pound%') air,
    sum(coalesce(water,0)) FILTER (WHERE coalesce(unit,'Pounds') ILIKE 'pound%') water, sum(coalesce(onsite_total,0)) FILTER (WHERE coalesce(unit,'Pounds') ILIKE 'pound%') onsite, count(*)::int forms
    FROM tri_releases WHERE trifd=${trifd} GROUP BY year ORDER BY year`;
  const range = (await sql`SELECT min(year) lo, max(year) hi FROM tri_releases`)[0];
  const chems = await sql`SELECT chemical, max(unit) unit, json_agg(json_build_object('year',year,'air',coalesce(fugitive_air,0)+coalesce(stack_air,0),'water',coalesce(water,0),'doc',doc_ctrl_num) ORDER BY year) hist,
    sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)+coalesce(water,0)) tot FROM tri_releases WHERE trifd=${trifd} GROUP BY chemical ORDER BY tot DESC NULLS LAST`;
  const frs = info[0].frs_id;
  const echo = frs ? await sql`SELECT a.id, a.kind, a.statute, a.lead_agency, a.action_type, a.action_date, a.penalty, f.name FROM echo_actions a JOIN echo_facilities f USING (registry_id)
    WHERE a.registry_id=${frs} ORDER BY a.action_date DESC NULLS LAST` : [];
  // Every name the facility appears under in the records (TRI forms by year, and its ECHO listing), so a reader
  // searching by the name they know finds the page. Shown with the source of each name.
  const names = await sql`SELECT facility_name n, min(year) lo, max(year) hi FROM tri_releases WHERE trifd=${trifd} GROUP BY facility_name ORDER BY max(year) DESC, facility_name`;
  const echoFac = frs ? await sql`SELECT name, street, city FROM echo_facilities WHERE registry_id=${frs}` : [];
  return { info: info[0], years, range, chems, echo, names, echoFac: echoFac[0] || null };
}
export async function facilityIdsForSitemap() {
  return await sql`SELECT trifd, max(facility_name) n FROM tri_releases WHERE parish IN (SELECT parish FROM scope_parishes) GROUP BY trifd`;
}
// Facility directory: every TRI facility in scope, alphabetical. No quantities, so the list is not a ranking.
export async function facilityDirectory(parish?: string) {
  return await sql.unsafe(`SELECT trifd, max(facility_name) facility_name, max(parish) parish, max(city) city, max(parent_co) parent_co,
      min(year) first_year, max(year) last_year, count(*)::int forms, count(DISTINCT chemical)::int chems
    FROM tri_releases WHERE ${parish ? "parish = $1" : `parish IN ${SCOPE}`} GROUP BY trifd ORDER BY lower(max(facility_name))`, parish ? [parish] : []);
}

// ---------- context ----------
// The same chemical and year at wider areas: the record's parish, its area (scope.ts), and all of Louisiana (pounds only).
export async function triFits(chemical: string, year: number, parish: string | null) {
  const area = areaOf(parish); const A = sql.unsafe(inList(area ? area.parishes : SCOPE_PARISHES));
  const [r] = await sql`SELECT
      count(DISTINCT trifd) FILTER (WHERE parish = ${parish})::int p_fac, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE parish = ${parish}) p_air,
      sum(coalesce(water,0)) FILTER (WHERE parish = ${parish}) p_water, sum(coalesce(onsite_total,0)) FILTER (WHERE parish = ${parish}) p_tot,
      count(DISTINCT trifd) FILTER (WHERE parish IN ${A})::int r_fac, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE parish IN ${A}) r_air,
      sum(coalesce(water,0)) FILTER (WHERE parish IN ${A}) r_water, sum(coalesce(onsite_total,0)) FILTER (WHERE parish IN ${A}) r_tot,
      count(DISTINCT trifd)::int s_fac, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) s_air, sum(coalesce(water,0)) s_water, sum(coalesce(onsite_total,0)) s_tot
    FROM tri_releases WHERE chemical = ${chemical} AND year = ${year} AND coalesce(unit,'Pounds') ILIKE 'pound%'`;
  const [us] = await sql`SELECT facilities u_fac, states u_states, air u_air, water u_water, onsite_total u_tot FROM tri_us_chem_year
    WHERE chemical = ${chemical} AND year = ${year} AND unit ILIKE 'pound%'`.catch(() => []);
  return { ...r, ...(us || {}), area_name: area ? area.name : null, area_n: area ? area.parishes.length : SCOPE_PARISHES.length };
}

// The fixed set of measures, by year, for all covered parishes or one parish (see the plan: same measures at every level).
export async function measures(parish?: string) {
  const where = parish ? "parish = $1" : `parish IN ${SCOPE}`, args = parish ? [parish] : [];
  const tri = await sql.unsafe(`SELECT year, count(DISTINCT trifd)::int facilities, count(*)::int forms,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE ${LB}) air, sum(coalesce(water,0)) FILTER (WHERE ${LB}) water,
      sum(greatest(coalesce(onsite_total,0)-coalesce(fugitive_air,0)-coalesce(stack_air,0)-coalesce(water,0),0)) FILTER (WHERE ${LB}) land,
      sum(coalesce(offsite_total,0)) FILTER (WHERE ${LB}) offsite, sum(coalesce(onsite_total,0)) FILTER (WHERE ${LB} AND carcinogen) carc
    FROM tri_releases WHERE ${where} GROUP BY year ORDER BY year`, args);
  const nrc = await sql.unsafe(`SELECT extract(year FROM incident_at)::int AS year, count(*)::int reports, max(incident_at) last,
      count(*) FILTER (WHERE EXISTS (SELECT 1 FROM nrc_materials m WHERE m.seqnos=i.seqnos AND upper(m.reached_water) IN ('Y','YES','TRUE')))::int water
    FROM nrc_incidents i WHERE incident_at IS NOT NULL AND ${where} GROUP BY 1 ORDER BY 1`, args);
  const echo = await sql.unsafe(`SELECT extract(year FROM a.action_date)::int AS year, count(*) FILTER (WHERE a.kind='formal')::int formal,
      count(*) FILTER (WHERE a.kind<>'formal')::int notices, sum(coalesce(a.penalty,0)) FILTER (WHERE a.kind='formal') penalties, max(a.action_date) last
    FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE a.action_date IS NOT NULL AND a.action_date >= date '2022-01-01' AND f.${where} GROUP BY 1 ORDER BY 1`, args);
  const insp = await sql.unsafe(`SELECT extract(year FROM insp_date)::int AS year, count(*)::int n, max(insp_date) last
    FROM echo_inspections WHERE insp_date >= date '2022-01-01' AND ${where} GROUP BY 1 ORDER BY 1`, args).catch(() => []);
  const dmr = await sql.unsafe(`SELECT y.year, sum(y.exceedances)::int ex, sum(y.values_with_limit)::int vals, (SELECT max(period_end) FROM dmr_exceedances) last
    FROM dmr_permit_year y JOIN dmr_permits p USING (npdes_id) WHERE y.year >= 2022 AND p.${where} GROUP BY 1 ORDER BY 1`, args).catch(() => []);
  return { tri, nrc, echo, insp, dmr };
}

// ---------- inspections and permit limits (ECHO) ----------
export async function facilityInspections(frs: string) {
  return await sql`SELECT insp_date, program, insp_type, agency, source_id, outcome FROM echo_inspections WHERE registry_id = ${frs} ORDER BY insp_date DESC, program`.catch(() => []);
}
// LDEQ EDMS document listings for a facility: LDEQ sites (AIs) whose alternate IDs include the facility's TRI ID.
// Only document kinds that are about the facility's conduct or permits (no manifests, DMRs, mail, fees).
// LDEQ's free-text descriptions are NOT returned: they can name people. Only reference numbers are extracted from them.
export const LDEQ_KEEP = `((d.document_type='Reports' AND d.document_subtype IN ('Incident','Inspection','Noncompliance','Below Reportable Quantity Event','Assessment/Investigation'))
  OR (d.document_type='Permits' AND d.document_subtype IN ('Final Permit','Draft Permit','Public Notice','Application'))
  OR d.document_type='Compliance' OR (d.document_type='Legal' AND d.document_subtype IN ('Settlement','Order')))`;
const ldeqCache = new Map<string, { at: number; v: any }>();
export async function facilityLdeqDocs(trifd: string) {
  const hit = ldeqCache.get(trifd); if (hit && Date.now() - hit.at < 3600_000) return hit.v;
  const v = await facilityLdeqDocsRaw(trifd); ldeqCache.set(trifd, { at: Date.now(), v }); return v;
}
const REF = /\b(?:[A-Z]{2}(?:-[A-Z]{1,3}(?:\/[A-Z]{1,3})?)+-\d{2}-\d{3,5}[A-Z]?|T[ #-]*\d{6})\b/g;
export function ldeqRefs(desc: string | null): string[] {
  return [...new Set([...(desc || "").toUpperCase().matchAll(REF)].map(m => m[0].replace(/^T[ #-]*(\d{6})$/, "T-$1")))].slice(0, 3);
}
async function facilityLdeqDocsRaw(trifd: string) {
  const ais = await sql`SELECT ai, name FROM edms_ais WHERE ${trifd} = ANY(alternate_ids) ORDER BY ai`.catch(() => []);
  if (!ais.length) return { ais: [], docs: [], total: 0 };
  const list = ais.map((a: any) => Number(a.ai));
  const docs = await sql.unsafe(`SELECT d.id, d.document_date, d.document_type, d.document_subtype, d.description, d.pages, d.url FROM edms_documents d
    WHERE d.ai_numbers && $1::int[] AND ${LDEQ_KEEP} ORDER BY d.document_date DESC NULLS LAST, d.id DESC LIMIT 60`, [list]).catch(() => []);
  const [c] = await sql.unsafe(`SELECT count(*)::int n FROM edms_documents d WHERE d.ai_numbers && $1::int[] AND ${LDEQ_KEEP}`, [list]).catch(() => [{ n: 0 }]);
  return { ais, docs: docs.map((r: any) => ({ ...r, refs: ldeqRefs(r.description), description: undefined })), total: c?.n || 0 };
}
export async function facilityDmr(frs: string) {
  const ex = await sql`SELECT npdes_id, outfall, parameter, location_desc, period_end, limit_value, limit_unit, stat_base, value_type, dmr_value, exceedance_pct
    FROM dmr_exceedances WHERE registry_id = ${frs} ORDER BY period_end DESC, parameter`.catch(() => []);
  const permits = await sql`SELECT p.npdes_id, p.major_minor, p.start_date, p.end_date, coalesce(sum(y.values_with_limit),0)::int vals, coalesce(sum(y.exceedances),0)::int ex
    FROM dmr_permits p LEFT JOIN dmr_permit_year y USING (npdes_id) WHERE p.registry_id = ${frs} GROUP BY 1,2,3,4 ORDER BY 1`.catch(() => []);
  return { ex, permits };
}
// EPA's List of Lists entries for a CAS number (reportable quantities and other thresholds).
export async function rqFor(cas: string | null) {
  if (!cas) return [];
  return await sql`SELECT name, cas, cercla_rq, epcra_ehs_rq, caa_112r_tq, version FROM rq_list WHERE cas = ${cas} ORDER BY name`.catch(() => []);
}

// ---------- chemicals ----------
export async function chemicalIndex() {
  return await sql.unsafe(`WITH y AS (SELECT max(year) y FROM tri_releases)
    SELECT chemical, max(cas) cas, bool_or(carcinogen) carcinogen, bool_or(pbt) pbt, bool_or(pfas) pfas, count(DISTINCT trifd)::int facilities,
      min(year) first_year, max(year) last_year,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)+coalesce(water,0)) FILTER (WHERE year=(SELECT y FROM y) AND ${LB}) aw_latest
    FROM tri_releases WHERE parish IN ${SCOPE} GROUP BY chemical ORDER BY lower(chemical)`);
}
export async function chemical(name: string) {
  const years = await sql.unsafe(`SELECT year, count(DISTINCT trifd)::int facilities,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE ${LB}) air, sum(coalesce(water,0)) FILTER (WHERE ${LB}) water,
      sum(greatest(coalesce(onsite_total,0)-coalesce(fugitive_air,0)-coalesce(stack_air,0)-coalesce(water,0),0)) FILTER (WHERE ${LB}) land,
      sum(coalesce(offsite_total,0)) FILTER (WHERE ${LB}) offsite, bool_and(${LB}) all_lb
    FROM tri_releases WHERE chemical = $1 AND parish IN ${SCOPE} GROUP BY year ORDER BY year`, [name]);
  const state = await sql.unsafe(`SELECT year, count(DISTINCT trifd)::int facilities, sum(coalesce(onsite_total,0)) FILTER (WHERE ${LB}) onsite,
      sum(coalesce(onsite_total,0)) FILTER (WHERE ${LB} AND parish IN ${SCOPE}) scope_onsite
    FROM tri_releases WHERE chemical = $1 GROUP BY year ORDER BY year`, [name]);
  const facs = await sql.unsafe(`SELECT DISTINCT ON (trifd) trifd, facility_name, parish, year, doc_ctrl_num,
      coalesce(fugitive_air,0)+coalesce(stack_air,0) air, coalesce(water,0) water, unit
    FROM tri_releases WHERE chemical = $1 AND parish IN ${SCOPE} ORDER BY trifd, year DESC`, [name]);
  const [info] = await sql.unsafe(`SELECT max(cas) cas, bool_or(carcinogen) carcinogen, bool_or(pbt) pbt, bool_or(pfas) pfas, min(year) lo, max(year) hi FROM tri_releases WHERE chemical = $1`, [name]);
  const range = (await sql`SELECT min(year) lo, max(year) hi FROM tri_releases`)[0];
  const us = await sql`SELECT year, facilities, states, onsite_total FROM tri_us_chem_year WHERE chemical = ${name} AND unit ILIKE 'pound%' ORDER BY year`.catch(() => []);
  const rq = await rqFor(info?.cas || null);
  return { years, state, us, rq, facs: facs.sort((a: any, b: any) => String(a.facility_name).localeCompare(String(b.facility_name), "en", { numeric: true })), info, range };
}

// ---------- map and near me ----------
export async function mapPoints(nrcYear: number, parish?: string) {
  const w = parish ? "parish = $2" : `parish IN ${SCOPE}`, args: unknown[] = parish ? [nrcYear, parish] : [nrcYear];
  const fac = await sql.unsafe(`SELECT trifd, max(facility_name) facility_name, avg(lat) lat, avg(lon) lon FROM tri_releases
    WHERE lat IS NOT NULL AND lon IS NOT NULL AND ${w} AND $1::int IS NOT NULL GROUP BY trifd`, args);
  const nrc = await sql.unsafe(`SELECT seqnos, incident_at, incident_type, nearest_city, lat, lon FROM nrc_incidents
    WHERE lat IS NOT NULL AND lon IS NOT NULL AND extract(year FROM incident_at) = $1 AND ${w}`, args);
  return { fac, nrc };
}
// Everything with a location within `radius` miles of a point (rough box filter here; exact distance in JS).
export async function nearby(lat: number, lon: number, radius: number, since: string, echoSince = since) {
  const dLat = radius / 69, dLon = radius / (69 * Math.cos(lat * Math.PI / 180));
  const box = [lat - dLat, lat + dLat, lon - dLon, lon + dLon];
  const fac = await sql`SELECT trifd, max(facility_name) facility_name, max(parish) parish, avg(lat) lat, avg(lon) lon, max(year) last_year, count(DISTINCT chemical)::int chems, max(frs_id) frs_id
    FROM tri_releases WHERE lat BETWEEN ${box[0]} AND ${box[1]} AND lon BETWEEN ${box[2]} AND ${box[3]} GROUP BY trifd`;
  const echo = await sql`SELECT f.registry_id, f.name, f.parish, f.lat, f.lon, count(*) FILTER (WHERE a.kind='formal')::int formal, count(*) FILTER (WHERE a.kind<>'formal')::int notices
    FROM echo_facilities f JOIN echo_actions a USING (registry_id) WHERE f.lat BETWEEN ${box[0]} AND ${box[1]} AND f.lon BETWEEN ${box[2]} AND ${box[3]} AND a.action_date >= ${echoSince}::date
    GROUP BY f.registry_id, f.name, f.parish, f.lat, f.lon`;
  const nrc = await sql`SELECT seqnos, incident_at, incident_type, nearest_city, parish, lat, lon,
      (SELECT string_agg(DISTINCT m.material, '; ') FROM nrc_materials m WHERE m.seqnos=i.seqnos) materials
    FROM nrc_incidents i WHERE lat BETWEEN ${box[0]} AND ${box[1]} AND lon BETWEEN ${box[2]} AND ${box[3]} AND incident_at >= ${since}::date ORDER BY incident_at DESC`;
  return { fac, echo, nrc };
}
// Facility-level measures by year (TRI for this facility; ECHO for its FRS registry ID).
export async function facilityMeasures(trifd: string, frs: string | null) {
  const tri = await sql.unsafe(`SELECT year, 1 facilities, count(*)::int forms,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) FILTER (WHERE ${LB}) air, sum(coalesce(water,0)) FILTER (WHERE ${LB}) water,
      sum(greatest(coalesce(onsite_total,0)-coalesce(fugitive_air,0)-coalesce(stack_air,0)-coalesce(water,0),0)) FILTER (WHERE ${LB}) land,
      sum(coalesce(offsite_total,0)) FILTER (WHERE ${LB}) offsite, coalesce(sum(coalesce(onsite_total,0)) FILTER (WHERE ${LB} AND carcinogen),0) carc
    FROM tri_releases WHERE trifd = $1 GROUP BY year ORDER BY year`, [trifd]);
  const echo = frs ? await sql`SELECT extract(year FROM action_date)::int AS year, count(*) FILTER (WHERE kind='formal')::int formal,
      count(*) FILTER (WHERE kind<>'formal')::int notices, coalesce(sum(coalesce(penalty,0)) FILTER (WHERE kind='formal'),0) penalties, max(action_date) last
    FROM echo_actions WHERE registry_id = ${frs} AND action_date >= date '2022-01-01' GROUP BY 1 ORDER BY 1` : [];
  const insp = frs ? await sql`SELECT extract(year FROM insp_date)::int AS year, count(*)::int n, (SELECT max(insp_date) FROM echo_inspections) last
    FROM echo_inspections WHERE registry_id = ${frs} AND insp_date >= date '2022-01-01' GROUP BY 1 ORDER BY 1`.catch(() => []) : [];
  const dmr = frs ? await sql`SELECT y.year, sum(y.exceedances)::int ex, sum(y.values_with_limit)::int vals, (SELECT max(period_end) FROM dmr_exceedances) last
    FROM dmr_permit_year y JOIN dmr_permits p USING (npdes_id) WHERE p.registry_id = ${frs} AND y.year >= 2022 GROUP BY 1 ORDER BY 1`.catch(() => []) : [];
  return { tri, echo, insp, dmr, hasDmr: frs ? (await sql`SELECT 1 FROM dmr_permits WHERE registry_id = ${frs} LIMIT 1`.catch(() => [])).length > 0 : false };
}
