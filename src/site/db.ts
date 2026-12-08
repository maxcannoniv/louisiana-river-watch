// Read-only queries for the site. Reads the tables the collector fills; never writes.
import { sql } from "bun";

export type Filters = { source?: string; parish?: string; year?: number; q?: string; water?: string; page: number };
export type FeedRow = {
  kind: "tri" | "echo" | "nrc"; rid: string; d: Date | null; parish: string | null; subject: string | null;
  a: string | null; b: string | null; c: string | null; e: string | null; waterbody: string | null;
};
export const PAGE_SIZE = 50;
const SCOPE = `(SELECT parish FROM scope_parishes)`;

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
    parts.push(`SELECT 'tri' kind, t.doc_ctrl_num rid, make_date(t.year,12,31) d, t.parish, t.facility_name subject, t.chemical a,
      t.onsite_total::text b, t.unit c, t.year::text e, null::text waterbody FROM tri_releases t WHERE ${w.join(" AND ")}`);
  }
  if (want("echo") && water === "") {
    const w = [`f.parish IN ${SCOPE}`];
    if (f.parish) w.push(`f.parish = ${p(f.parish)}`);
    if (f.year) w.push(`extract(year FROM a.action_date) = ${p(f.year)}`);
    if (f.q) { const q = p(`%${f.q}%`); w.push(`(f.name ILIKE ${q} OR a.action_type ILIKE ${q})`); }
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
  const rows = await sql.unsafe(`SELECT * FROM (${union}) u ORDER BY d DESC NULLS LAST, kind, rid LIMIT ${PAGE_SIZE} OFFSET ${(Math.max(1, f.page) - 1) * PAGE_SIZE}`, params);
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
  return { r, history, range: years[0], sameYear, echo };
}

export async function echoRecord(id: string) {
  const [r] = await sql`SELECT a.*, f.name, f.street, f.city, f.parish, f.programs, f.tri_ids FROM echo_actions a JOIN echo_facilities f USING (registry_id) WHERE a.id=${id}`;
  if (!r) return null;
  const others = await sql`SELECT id, kind, statute, action_type, action_date, penalty FROM echo_actions WHERE registry_id=${r.registry_id} AND id<>${id}
    ORDER BY action_date DESC NULLS LAST LIMIT 60`;
  const tri = await sql`SELECT doc_ctrl_num, year, chemical, onsite_total, unit FROM tri_releases WHERE frs_id=${r.registry_id} ORDER BY year DESC, onsite_total DESC NULLS LAST LIMIT 40`;
  return { r, others, tri };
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
    UNION ALL SELECT 'nrc', seqnos, nearest_city, incident_type, report_year::text FROM nrc_incidents WHERE parish IN (SELECT parish FROM scope_parishes)`;
}

// 1,4-dioxane TRI forms in the river parishes, one row per facility and year (for the topic pages).
export async function dioxaneByFacilityYear() {
  return await sql`SELECT trifd, max(facility_name) facility_name, max(parish) parish, max(parent_co) parent_co, year,
      sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(coalesce(water,0)) water, sum(coalesce(onsite_total,0)) onsite_total,
      min(doc_ctrl_num) doc_ctrl_num, max(unit) unit
    FROM tri_releases WHERE chemical ILIKE '1,4-dioxane' AND parish IN (SELECT parish FROM scope_parishes) AND coalesce(unit,'Pounds') ILIKE 'pound%'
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
