// Builds the site's read-only data file (SQLite) from the collector's Postgres.
// The site reads only this file, so Postgres is needed just while the collector runs and while this copy is made,
// and can sleep the rest of the day (Railway Serverless). Only the tables and columns the site shows are copied:
// raw API payloads stay in Postgres, which keeps the full archive.
import { SQL } from "bun";
import { Database } from "bun:sqlite";
import { rmSync, renameSync } from "fs";

// LDEQ EDMS document kinds the site lists (about a facility's conduct or permits). Kept in one place for the copy and the queries.
export const LDEQ_KEEP = `((d.document_type='Reports' AND d.document_subtype IN ('Incident','Inspection','Noncompliance','Below Reportable Quantity Event','Assessment/Investigation'))
  OR (d.document_type='Permits' AND d.document_subtype IN ('Final Permit','Draft Permit','Public Notice','Application'))
  OR d.document_type='Compliance' OR (d.document_type='Legal' AND d.document_subtype IN ('Settlement','Order')))`;
// Reference numbers (enforcement tracking and incident numbers) pulled from LDEQ's free-text descriptions.
// The descriptions themselves are not copied: they can name people.
const REF = /\b(?:[A-Z]{2}(?:-[A-Z]{1,3}(?:\/[A-Z]{1,3})?)+-\d{2}-\d{3,5}[A-Z]?|T[ #-]*\d{6})\b/g;
export function ldeqRefs(desc: string | null): string[] {
  return [...new Set([...(desc || "").toUpperCase().matchAll(REF)].map(m => m[0].replace(/^T[ #-]*(\d{6})$/, "T-$1")))].slice(0, 3);
}

// LDEQ site numbers (AIs) that list a TRI facility ID among their alternate IDs: the only LDEQ sites the site shows.
const TRI_AIS = `(SELECT array_agg(DISTINCT a.ai) FROM edms_ais a, unnest(a.alternate_ids) id WHERE id IN (SELECT DISTINCT trifd FROM tri_releases))`;
// Each copied table: the Postgres SELECT (aliased to the SQLite column names) and a unique key for paging through it.
type Copy = { name: string; select: string; key: string; optional?: boolean; map?: (r: any) => any };
const COPIES: Copy[] = [
  { name: "scope_parishes", select: `SELECT parish FROM scope_parishes`, key: "parish" },
  { name: "collector_runs", select: `SELECT DISTINCT ON (source) source, finished_at, status FROM collector_runs WHERE status='ok' ORDER BY source, finished_at DESC`, key: "source" },
  { name: "tri_releases", key: "doc_ctrl_num", select: `SELECT doc_ctrl_num, year, trifd, frs_id, facility_name, city, parish, lat, lon, parent_co, industry_sector, chemical, cas,
      classification, carcinogen, pbt, pfas, form_type, unit, fugitive_air, stack_air, water, underground, onsite_total,
      offsite_total, total_releases FROM tri_releases` },
  { name: "flags_tri_yoy", key: "k", select: `SELECT DISTINCT trifd || '|' || chemical || '|' || year k, trifd, chemical, year FROM flags_tri_yoy` },
  { name: "echo_facilities", key: "registry_id", select: `SELECT registry_id, name, street, city, parish, lat, lon, programs, tri_ids FROM echo_facilities` },
  { name: "echo_actions", key: "id", select: `SELECT id, registry_id, kind, statute, lead_agency, action_type, action_date, penalty, enf_identifier FROM echo_actions` },
  { name: "nrc_incidents", key: "seqnos", select: `SELECT seqnos, report_year, incident_at, incident_type, incident_cause, raw_county, parish, nearest_city, lat, lon,
      details->>'BODY_OF_WATER' waterbody_raw FROM nrc_incidents` },
  { name: "nrc_materials", key: "id", select: `SELECT id, seqnos, material, amount, unit, reached_water, amount_in_water, unit_in_water FROM nrc_materials` },
  { name: "tri_us_chem_year", key: "k", optional: true, select: `SELECT year || '|' || chemical || '|' || unit k, year, chemical, unit, facilities, states, air, water, onsite_total FROM tri_us_chem_year` },
  { name: "rq_list", key: "k", optional: true, select: `SELECT name || '|' || cas k, name, cas, cercla_rq, epcra_ehs_rq, caa_112r_tq, version FROM rq_list` },
  { name: "echo_inspections", key: "id", optional: true, select: `SELECT id, registry_id, parish, program, source_id, insp_type, agency, insp_date, outcome FROM echo_inspections` },
  { name: "dmr_permits", key: "npdes_id", optional: true, select: `SELECT npdes_id, registry_id, parish, major_minor, start_date, end_date FROM dmr_permits` },
  { name: "dmr_permit_year", key: "k", optional: true, select: `SELECT npdes_id || '|' || year k, npdes_id, year, values_with_limit, exceedances FROM dmr_permit_year` },
  { name: "dmr_exceedances", key: "id", optional: true, select: `SELECT id, npdes_id, registry_id, outfall, parameter, location_desc, period_end, limit_value, limit_unit, stat_base, value_type, dmr_value,
      exceedance_pct FROM dmr_exceedances` },
  // LDEQ sites (AIs) linked to a TRI facility through their alternate IDs, one row per link: the only way the site looks them up.
  { name: "edms_ai_tri", key: "k", optional: true, select: `SELECT a.ai || '|' || id k, a.ai, a.name, id trifd FROM edms_ais a, unnest(a.alternate_ids) id
      WHERE id IN (SELECT DISTINCT trifd FROM tri_releases)` },
  // Their documents of the kinds the site lists, with reference numbers instead of the description.
  { name: "edms_docs", key: "id", optional: true, select: `SELECT d.id, d.document_date, d.document_type, d.document_subtype, d.description, d.pages, d.url FROM edms_documents d
      WHERE d.ai_numbers && ${TRI_AIS} AND ${LDEQ_KEEP}`,
    map: r => { const { description, ...rest } = r; return { ...rest, refs: JSON.stringify(ldeqRefs(description)) }; } },
  { name: "edms_doc_ai", key: "k", optional: true, select: `SELECT d.id || '|' || ai k, d.id doc_id, ai FROM edms_documents d, unnest(d.ai_numbers) ai
      WHERE d.ai_numbers && ${TRI_AIS} AND ai = ANY (${TRI_AIS}::int[]) AND ${LDEQ_KEEP}` },
];
const INDEXES = [
  "CREATE INDEX tri_parish_year ON tri_releases(parish, year)", "CREATE INDEX tri_fac ON tri_releases(trifd, chemical, year)",
  "CREATE INDEX tri_chem ON tri_releases(chemical, year)", "CREATE INDEX tri_frs ON tri_releases(frs_id)", "CREATE INDEX tri_ll ON tri_releases(lat, lon)",
  "CREATE UNIQUE INDEX tri_doc ON tri_releases(doc_ctrl_num)", "CREATE INDEX flags_k ON flags_tri_yoy(trifd, chemical, year)",
  "CREATE UNIQUE INDEX echo_fac_id ON echo_facilities(registry_id)", "CREATE INDEX echo_fac_parish ON echo_facilities(parish)",
  "CREATE UNIQUE INDEX echo_act_id ON echo_actions(id)", "CREATE INDEX echo_act_fac ON echo_actions(registry_id, action_date)",
  "CREATE UNIQUE INDEX nrc_id ON nrc_incidents(seqnos)", "CREATE INDEX nrc_parish ON nrc_incidents(parish, incident_at)", "CREATE INDEX nrc_ll ON nrc_incidents(lat, lon)",
  "CREATE INDEX nrc_mat_seq ON nrc_materials(seqnos)", "CREATE INDEX us_chem ON tri_us_chem_year(chemical, year)", "CREATE INDEX rq_cas ON rq_list(cas)",
  "CREATE INDEX insp_reg ON echo_inspections(registry_id, insp_date)", "CREATE INDEX insp_parish ON echo_inspections(parish, insp_date)",
  "CREATE INDEX dmrp_reg ON dmr_permits(registry_id)", "CREATE UNIQUE INDEX dmrp_id ON dmr_permits(npdes_id)", "CREATE INDEX dmry_id ON dmr_permit_year(npdes_id, year)",
  "CREATE INDEX dmrx_reg ON dmr_exceedances(registry_id, period_end)", "CREATE INDEX ai_tri ON edms_ai_tri(trifd)",
  "CREATE UNIQUE INDEX docs_id ON edms_docs(id)", "CREATE INDEX doc_ai ON edms_doc_ai(ai, doc_id)",
];

// Values as SQLite stores them: dates as ISO text (UTC), booleans as 1/0, everything else as is.
const val = (v: unknown) => v instanceof Date ? v.toISOString() : typeof v === "boolean" ? (v ? 1 : 0) : typeof v === "bigint" ? Number(v)
  : v !== null && typeof v === "object" ? JSON.stringify(v) : v;

// Postgres may be asleep (Railway Serverless): the first connection wakes it, so retry for a while.
export async function connectPg(url: string, tries = 12): Promise<SQL> {
  for (let i = 1; ; i++) {
    const pg = new SQL(url, { max: 2, idleTimeout: 30 });
    try { await pg`SELECT 1`; return pg; }
    catch (e) { await pg.close().catch(() => {}); if (i >= tries) throw e; console.log(new Date().toISOString(), `postgres not ready (try ${i}), waiting`); await Bun.sleep(5000); }
  }
}

export async function buildSnapshot(pgUrl: string, path: string, batch = 5000): Promise<Record<string, number>> {
  const tmp = `${path}.building`; rmSync(tmp, { force: true });
  const out = new Database(tmp, { create: true });
  out.exec("PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; PRAGMA page_size=8192;");
  const pg = await connectPg(pgUrl);
  const counts: Record<string, number> = {};
  try {
    for (const c of COPIES) {
      let n = 0, last: unknown = null, insert: ReturnType<Database["prepare"]> | null = null, cols: string[] = [];
      try {
        for (;;) {
          const rows: any[] = await pg.unsafe(`SELECT * FROM (${c.select}) q ${last === null ? "" : "WHERE q." + c.key + " > $1"} ORDER BY q.${c.key} LIMIT ${batch}`, last === null ? [] : [last]);
          if (!insert) {
            if (!rows.length) { // empty table: create it from the column names alone
              const probe: any[] = await pg.unsafe(`SELECT * FROM (${c.select}) q LIMIT 0`);
              cols = (probe as any).columns?.map((x: any) => x.name) ?? [];
            } else cols = Object.keys(c.map ? c.map(rows[0]) : rows[0]);
            if (!cols.length) cols = [c.key];
            out.exec(`CREATE TABLE ${c.name} (${cols.map(x => `"${x}"`).join(", ")})`);
            insert = out.prepare(`INSERT INTO ${c.name} VALUES (${cols.map(() => "?").join(", ")})`);
          }
          if (!rows.length) break;
          out.transaction((rs: any[]) => { for (const r of rs) { const m = c.map ? c.map(r) : r; insert!.run(...cols.map(x => val(m[x]) as any)); } })(rows);
          n += rows.length; last = rows[rows.length - 1][c.key];
          if (rows.length < batch) break;
        }
      } catch (e) {
        if (!c.optional) throw e;
        console.log(new Date().toISOString(), `snapshot: skipped ${c.name}: ${e}`);
        if (!insert) out.exec(`CREATE TABLE IF NOT EXISTS ${c.name} (${(cols.length ? cols : [c.key]).map(x => `"${x}"`).join(", ")})`);
      }
      counts[c.name] = n;
    }
  } finally { await pg.close().catch(() => {}); }
  // Indexes whose columns a skipped table lacks are left out; the queries still work, only slower.
  for (const ix of INDEXES) { try { out.exec(ix); } catch {} }
  // Derived columns the queries filter on, computed once here instead of on every page view.
  out.exec(`ALTER TABLE nrc_incidents ADD COLUMN waterbody TEXT; UPDATE nrc_incidents SET waterbody = nullif(upper(trim(waterbody_raw)), '');
    CREATE INDEX nrc_water ON nrc_incidents(waterbody);
    ALTER TABLE nrc_incidents ADD COLUMN reached_water INT; UPDATE nrc_incidents SET reached_water = EXISTS (SELECT 1 FROM nrc_materials m WHERE m.seqnos = nrc_incidents.seqnos AND upper(m.reached_water) IN ('Y','YES','TRUE'));
    ANALYZE;`);
  out.close();
  renameSync(tmp, path);
  return counts;
}

if (import.meta.main) {
  const t = Date.now();
  console.log(await buildSnapshot(Bun.env.DATABASE_URL!, Bun.argv[2] || "site-data.sqlite"), `${Date.now() - t} ms`);
}
