// Louisiana River Watch: records collector.
// Pulls EPA TRI, EPA ECHO and NRC records into Postgres (DATABASE_URL), idempotently.
// Env: SOURCES=tri,echo,nrc[,edms,tri_us,rq,inspections,dmr] (the last four run weekly; see phase3.ts)  TRI_YEARS=2020-2024  NRC_YEARS=2021-2026  ECHO_PARISHES=(default: every parish in scope.ts)
import { BASELINE_YEAR } from "./baseline.ts";
import { AREAS, SCOPE_PARISHES } from "./scope.ts";
import { sql } from "bun";
import { inflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";
import { collectEdms } from "./edms.ts";
import { backup } from "./backup.ts";
import { ensurePhase3Schema, echoExporterLA, collectTriUs, collectRq, collectInspections, collectDmr, collectEchoBulkActions, weekly, cleanupDownloads } from "./phase3.ts";

const env = Bun.env;
const UA = "LouisianaRiverWatch-collector/1.0";
const ALL_PARISHES = ["ACADIA","ALLEN","ASCENSION","ASSUMPTION","AVOYELLES","BEAUREGARD","BIENVILLE","BOSSIER","CADDO","CALCASIEU","CALDWELL","CAMERON","CATAHOULA","CLAIBORNE","CONCORDIA","DE SOTO","EAST BATON ROUGE","EAST CARROLL","EAST FELICIANA","EVANGELINE","FRANKLIN","GRANT","IBERIA","IBERVILLE","JACKSON","JEFFERSON","JEFFERSON DAVIS","LAFAYETTE","LAFOURCHE","LASALLE","LINCOLN","LIVINGSTON","MADISON","MOREHOUSE","NATCHITOCHES","ORLEANS","OUACHITA","PLAQUEMINES","POINTE COUPEE","RAPIDES","RED RIVER","RICHLAND","SABINE","ST BERNARD","ST CHARLES","ST HELENA","ST JAMES","ST JOHN THE BAPTIST","ST LANDRY","ST MARTIN","ST MARY","ST TAMMANY","TANGIPAHOA","TENSAS","TERREBONNE","UNION","VERMILION","VERNON","WASHINGTON","WEBSTER","WEST BATON ROUGE","WEST CARROLL","WEST FELICIANA","WINN"];

// ---------- helpers ----------
export function normParish(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let s = String(raw).toUpperCase().replace(/[.,]/g, " ").replace(/\b(PARISH|PARRISH|PAR|COUNTY|CO)\b/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/^SAINT /, "ST ").replace(/^STE /, "ST ").replace(/^E /, "EAST ").replace(/^W /, "WEST ").replace(/^N /, "NORTH ");
  const alias: Record<string, string> = { "EBR": "EAST BATON ROUGE", "WBR": "WEST BATON ROUGE", "ST JOHN": "ST JOHN THE BAPTIST", "ST JOHN BAPTIST": "ST JOHN THE BAPTIST", "ST JOHN THE BAPTISTE": "ST JOHN THE BAPTIST", "DESOTO": "DE SOTO", "LA SALLE": "LASALLE", "JEFF DAVIS": "JEFFERSON DAVIS", "PLAQUEMINE": "PLAQUEMINES", "NEW ORLEANS": "ORLEANS", "ST BERNARDS": "ST BERNARD", "BATON ROUGE": "EAST BATON ROUGE", "POINT COUPEE": "POINTE COUPEE", "VERMILLION": "VERMILION", "TERREBONE": "TERREBONNE", "LAFOURCHE PARISH": "LAFOURCHE" };
  if (alias[s]) s = alias[s];
  return ALL_PARISHES.includes(s) ? s : null;
}
const num = (v: any) => { if (v === null || v === undefined || v === "") return null; const n = parseFloat(String(v).replace(/[$,]/g, "")); return Number.isFinite(n) ? n : null; };
export function mdy(v: any): string | null { // "07/17/2025" -> "2025-07-17"
  if (!v) return null; const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(v)); if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const d = new Date(String(v)); return isNaN(+d) ? null : d.toISOString().slice(0, 10);
}
export function excelDate(v: any): string | null { // NRC dates may be Excel serials or strings
  if (v === null || v === undefined || v === "") return null;
  if (/^\d+(\.\d+)?$/.test(String(v))) { const ms = Math.round((parseFloat(String(v)) - 25569) * 86400000); return new Date(ms).toISOString().slice(0, 19).replace("T", " "); }
  const d = new Date(String(v)); return isNaN(+d) ? null : d.toISOString().slice(0, 19).replace("T", " ");
}
const hash = (s: string) => createHash("sha1").update(s).digest("hex");
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
function years(spec: string | undefined, def: [number, number]): number[] { const [a, b] = spec ? spec.split("-").map(Number) : def; const out = []; for (let y = a; y <= (b || a); y++) out.push(y); return out; }

async function get(url: string, kind: "text" | "json" | "buf" = "text", tries = 4): Promise<any> {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return kind === "json" ? await r.json() : kind === "buf" ? new Uint8Array(await r.arrayBuffer()) : await r.text();
    } catch (e) { if (i === tries - 1) throw new Error(`${url}: ${e}`); await sleep(1500 * (i + 1)); }
  }
}

export function parseCSV(t: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c; }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

// Minimal XLSX reader (zip + sharedStrings + sheet XML), proven on NRC files.
export function readXlsx(buf: Uint8Array) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let e = buf.byteLength - 22; while (dv.getUint32(e, true) !== 0x06054b50) e--;
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  const files: Record<string, { m: number; cs: number; lo: number }> = {};
  for (let i = 0; i < n; i++) { const m = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), fl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    files[new TextDecoder().decode(buf.subarray(p + 46, p + 46 + fl))] = { m, cs, lo }; p += 46 + fl + xl + cl; }
  const getFile = (name: string): string | null => { const f = files[name]; if (!f) return null; const ln = dv.getUint16(f.lo + 26, true), lx = dv.getUint16(f.lo + 28, true);
    const data = buf.subarray(f.lo + 30 + ln + lx, f.lo + 30 + ln + lx + f.cs); return new TextDecoder().decode(f.m === 0 ? data : inflateRawSync(data)); };
  const dec = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  const ssx = getFile("xl/sharedStrings.xml") || "";
  const ss = [...ssx.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => dec([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join("")));
  const wb = getFile("xl/workbook.xml") || ""; const rels = getFile("xl/_rels/workbook.xml.rels") || "";
  const sheets: Record<string, string> = {};
  for (const m of wb.matchAll(/<sheet\b[^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"/g)) { const rm = new RegExp(`Id="${m[2]}"[^>]*Target="([^"]+)"|Target="([^"]+)"[^>]*Id="${m[2]}"`).exec(rels);
    const tgt = rm ? (rm[1] || rm[2]) : ""; sheets[m[1]] = "xl/" + tgt.replace(/^\/?xl\//, ""); }
  const col = (r: string) => { let k = 0; for (const ch of r) k = k * 26 + ch.charCodeAt(0) - 64; return k - 1; };
  const grid = (name: string): string[][] => {
      const x = sheets[name] && getFile(sheets[name]); if (!x) return [];
      const rows: string[][] = [];
      for (const rm of x.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) { const row: string[] = [];
        for (const cm of rm[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const t = /t="(\w+)"/.exec(cm[2]); const inner = cm[3] || ""; const vm = /<v>([\s\S]*?)<\/v>/.exec(inner); let v = "";
          if (t && t[1] === "s" && vm) v = ss[+vm[1]]; else if (t && t[1] === "inlineStr") { const tm = /<t[^>]*>([\s\S]*?)<\/t>/.exec(inner); v = tm ? dec(tm[1]) : ""; } else if (vm) v = dec(vm[1]);
          row[col(cm[1])] = v; }
        rows.push(row); }
      return rows; };
  return {
    names: Object.keys(sheets),
    grid,
    rows(name: string): Record<string, string>[] {
      const rows = grid(name); const h = rows[0] || []; return rows.slice(1).map(r => { const o: Record<string, string> = {}; h.forEach((k, i) => { if (k) o[k] = r[i] ?? ""; }); return o; });
    },
  };
}

// ---------- schema ----------
export async function ensureSchema() {
  await sql.unsafe(`
  CREATE TABLE IF NOT EXISTS collector_runs (id serial PRIMARY KEY, started_at timestamptz DEFAULT now(), finished_at timestamptz, source text, status text, detail text);
  CREATE TABLE IF NOT EXISTS scope_parishes (parish text PRIMARY KEY);
  ALTER TABLE scope_parishes ADD COLUMN IF NOT EXISTS area text;
  ALTER TABLE scope_parishes ADD COLUMN IF NOT EXISTS added_at timestamptz DEFAULT now();
  CREATE TABLE IF NOT EXISTS tri_releases (
    doc_ctrl_num text PRIMARY KEY, year int, trifd text, frs_id text, facility_name text, city text, parish text, lat double precision, lon double precision,
    parent_co text, industry_sector text, chemical text, cas text, classification text, carcinogen boolean, pbt boolean, pfas boolean, form_type text, unit text,
    fugitive_air double precision, stack_air double precision, water double precision, underground double precision, onsite_total double precision,
    offsite_total double precision, total_releases double precision, raw jsonb, fetched_at timestamptz DEFAULT now());
  CREATE INDEX IF NOT EXISTS tri_parish_year ON tri_releases(parish, year);
  CREATE INDEX IF NOT EXISTS tri_fac ON tri_releases(trifd, chemical, year);
  CREATE TABLE IF NOT EXISTS echo_facilities (
    registry_id text PRIMARY KEY, name text, street text, city text, parish text, lat double precision, lon double precision, programs text,
    formal_action_count int, total_penalties double precision, tri_ids text, raw jsonb, fetched_at timestamptz DEFAULT now());
  ALTER TABLE echo_facilities ADD COLUMN IF NOT EXISTS dfr_key text;
  ALTER TABLE echo_facilities ADD COLUMN IF NOT EXISTS dfr_at timestamptz;
  CREATE TABLE IF NOT EXISTS echo_actions (
    id text PRIMARY KEY, registry_id text, kind text, statute text, lead_agency text, action_type text, action_date date, penalty double precision,
    enf_identifier text, source_id text, raw jsonb, first_seen timestamptz DEFAULT now());
  CREATE INDEX IF NOT EXISTS echo_actions_fac ON echo_actions(registry_id, action_date);
  CREATE TABLE IF NOT EXISTS nrc_incidents (
    seqnos text PRIMARY KEY, report_year int, incident_at timestamp, incident_type text, incident_cause text, raw_county text, parish text, nearest_city text,
    location text, lat double precision, lon double precision, description text, raw jsonb, details jsonb, first_seen timestamptz DEFAULT now());
  CREATE INDEX IF NOT EXISTS nrc_parish ON nrc_incidents(parish, incident_at);
  CREATE TABLE IF NOT EXISTS nrc_materials (
    id text PRIMARY KEY, seqnos text, material text, amount double precision, unit text, reached_water text, amount_in_water double precision, unit_in_water text, raw jsonb);
  CREATE INDEX IF NOT EXISTS nrc_mat_seq ON nrc_materials(seqnos);
  CREATE TABLE IF NOT EXISTS parish_unmatched (source text, raw text, n int, PRIMARY KEY(source, raw));
  `);
  // scope.ts is the source of truth for coverage: add its parishes (with their area) and drop any parish no longer listed.
  const scopeRows = AREAS.flatMap(a => a.parishes.map(p => `('${p}','${a.key}')`)).join(",");
  await sql.unsafe(`INSERT INTO scope_parishes(parish, area) VALUES ${scopeRows} ON CONFLICT (parish) DO UPDATE SET area = EXCLUDED.area;
    DELETE FROM scope_parishes WHERE parish NOT IN (${SCOPE_PARISHES.map(p => `'${p}'`).join(",")});`);
  await sql.unsafe(`
  CREATE OR REPLACE VIEW ts_tri_facility_chem_year AS
    SELECT trifd, max(facility_name) facility_name, max(parish) parish, chemical, year, sum(fugitive_air) fugitive_air, sum(stack_air) stack_air,
           sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(water) water, sum(onsite_total) onsite_total, max(unit) unit
    FROM tri_releases GROUP BY trifd, chemical, year;
  CREATE OR REPLACE VIEW ts_tri_parish_chem_year AS
    SELECT parish, chemical, year, count(DISTINCT trifd) facilities, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(water) water, sum(onsite_total) onsite_total, max(unit) unit
    FROM tri_releases GROUP BY parish, chemical, year;
  CREATE OR REPLACE VIEW ts_tri_area_chem_year AS
    SELECT chemical, year, count(DISTINCT trifd) facilities, sum(coalesce(fugitive_air,0)+coalesce(stack_air,0)) air, sum(water) water, sum(onsite_total) onsite_total, max(unit) unit
    FROM tri_releases WHERE parish IN (SELECT parish FROM scope_parishes) GROUP BY chemical, year;
  CREATE OR REPLACE VIEW ts_nrc_parish_month AS
    SELECT i.parish, date_trunc('month', i.incident_at)::date AS month, count(*) reports,
           count(*) FILTER (WHERE EXISTS (SELECT 1 FROM nrc_materials m WHERE m.seqnos=i.seqnos AND upper(m.reached_water) IN ('Y','YES','TRUE'))) reports_reached_water
    FROM nrc_incidents i WHERE i.incident_at IS NOT NULL GROUP BY 1,2;
  CREATE OR REPLACE VIEW ts_echo_parish_year AS
    SELECT f.parish, extract(year FROM a.action_date)::int AS year, a.kind, a.statute, a.lead_agency, count(*) actions, sum(coalesce(a.penalty,0)) penalties
    FROM echo_actions a JOIN echo_facilities f USING (registry_id) GROUP BY 1,2,3,4,5;
  CREATE OR REPLACE VIEW flags_tri_yoy AS
    WITH t AS (SELECT * FROM ts_tri_facility_chem_year)
    SELECT c.trifd, c.facility_name, c.parish, c.chemical, c.year, p.year prev_year,
           coalesce(p.air,0) prev_air, c.air, coalesce(p.water,0) prev_water, c.water,
           c.air - coalesce(p.air,0) air_change, c.water - coalesce(p.water,0) water_change
    FROM t c LEFT JOIN t p ON p.trifd=c.trifd AND p.chemical=c.chemical AND p.year=c.year-1
    WHERE c.parish IN (SELECT parish FROM scope_parishes)
      AND c.year > (SELECT min(year) FROM tri_releases)
      AND (c.water - coalesce(p.water,0) >= 1000 OR c.air - coalesce(p.air,0) >= 10000)
      AND (coalesce(p.water,0)=0 OR c.water >= 2*p.water OR coalesce(p.air,0)=0 OR c.air >= 2*p.air);
  CREATE OR REPLACE VIEW feed AS
    SELECT 'tri:'||doc_ctrl_num AS record_id, 'EPA TRI' AS source, make_date(year,12,31) AS record_date, parish, facility_name AS subject,
           chemical AS detail, 'Annual release report (company-reported)' AS record_type, null::text AS waterbody FROM tri_releases
    UNION ALL
    SELECT 'echo:'||a.id, 'EPA ECHO', a.action_date, f.parish, f.name, a.statute||' '||a.action_type, CASE a.kind WHEN 'formal' THEN 'Formal enforcement action' ELSE 'Notice' END, null
    FROM echo_actions a JOIN echo_facilities f USING (registry_id)
    UNION ALL
    SELECT 'nrc:'||seqnos, 'NRC', incident_at::date, parish, coalesce(nearest_city, raw_county), incident_type, 'Spill/release report (initial caller report, unverified)', null FROM nrc_incidents;
  `);
}

async function upsert(table: string, rows: any[], key: string, chunk = 500) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const upd = cols.filter(c => c !== key).map(c => `${c}=EXCLUDED.${c}`).join(",");
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    await sql`INSERT INTO ${sql(table)} ${sql(part, ...cols)} ON CONFLICT (${sql(key)}) DO UPDATE SET ${sql.unsafe(upd)}`;
  }
}
async function logUnmatched(source: string, counts: Map<string, number>) {
  for (const [raw, n] of counts) await sql`INSERT INTO parish_unmatched(source, raw, n) VALUES (${source}, ${raw}, ${n}) ON CONFLICT (source, raw) DO UPDATE SET n = EXCLUDED.n`;
}

// ---------- TRI ----------
export function mapTri(rows: string[][]) {
  const hdr = rows[0].map(h => h.replace(/^\d+\.\s*/, "").trim());
  const out: any[] = [];
  for (const r of rows.slice(1)) { if (r.length < 10) continue; const o: Record<string, string> = {}; hdr.forEach((h, i) => (o[h] = r[i]));
    const yn = (v: string) => (v || "").toUpperCase() === "YES";
    out.push({ doc_ctrl_num: o["DOC_CTRL_NUM"], year: +o["YEAR"], trifd: o["TRIFD"], frs_id: o["FRS ID"] || null, facility_name: o["FACILITY NAME"], city: o["CITY"],
      parish: normParish(o["COUNTY"]), lat: num(o["LATITUDE"]), lon: num(o["LONGITUDE"]), parent_co: o["STANDARD PARENT CO NAME"] || o["PARENT CO NAME"] || null,
      industry_sector: o["INDUSTRY SECTOR"] || null, chemical: o["CHEMICAL"], cas: o["CAS#"] || null, classification: o["CLASSIFICATION"] || null,
      carcinogen: yn(o["CARCINOGEN"]), pbt: yn(o["PBT"]), pfas: yn(o["PFAS"]), form_type: o["FORM TYPE"] || null, unit: o["UNIT OF MEASURE"] || null,
      fugitive_air: num(o["5.1 - FUGITIVE AIR"]), stack_air: num(o["5.2 - STACK AIR"]), water: num(o["5.3 - WATER"]), underground: num(o["5.4 - UNDERGROUND"]),
      onsite_total: num(o["ON-SITE RELEASE TOTAL"]), offsite_total: num(o["OFF-SITE RELEASE TOTAL"]), total_releases: num(o["TOTAL RELEASES"]), raw: o }); }
  return out.filter(x => x.doc_ctrl_num);
}
async function collectTri() {
  const ys = years(env.TRI_YEARS, [BASELINE_YEAR, new Date().getFullYear()]);
  let total = 0;
  for (const y of ys) {
    const t = await get(`https://data.epa.gov/efservice/downloads/tri/mv_tri_basic_download/${y}_LA/csv`);
    if (!t || t.length < 1000) { console.log(`TRI ${y}: not available`); continue; }
    const rows = mapTri(parseCSV(t)); await upsert("tri_releases", rows, "doc_ctrl_num"); total += rows.length;
    console.log(`TRI ${y}: ${rows.length} forms (LA)`);
  }
  return `${total} TRI forms for ${ys.join(",")}`;
}

// ---------- ECHO ----------
// The facility list comes from EPA's ECHO Exporter bulk file (one download, statewide). The per-parish REST queries this
// replaced were rate-limited (HTTP 429) for days in a row in Dec 2026. Each facility row keeps the Exporter's own fields in raw.
// Enforcement details (formal actions and notices) still come from ECHO's per-facility report (DFR), but only for facilities
// that are new, whose action counts or dates changed in the Exporter, or whose last fetch is older than ECHO_DFR_REFRESH_DAYS
// (default 30). At most ECHO_DFR_MAX (default 800) are fetched per run, new facilities first; the rest follow on later runs.
const echoIds = (v: string | undefined) => (v || "").split(/[\s,]+/).filter(Boolean);
async function collectEcho() {
  const scope = new Set(env.ECHO_PARISHES ? env.ECHO_PARISHES.split(",") : SCOPE_PARISHES);
  const byId = new Map<string, any>(); const keyOf = new Map<string, string>();
  for await (const f of echoExporterLA()) {
    const parish = normParish(f.FAC_COUNTY); if (!parish || !scope.has(parish) || f.FAC_ACTIVE_FLAG !== "Y") continue;
    const formal = num(f.FAC_FORMAL_ACTION_COUNT) || 0, informal = num(f.FAC_INFORMAL_COUNT) || 0;
    // The Exporter can list one registry ID on more than one row; keep one (the last) so the upsert sees each ID once.
    byId.set(f.REGISTRY_ID, { registry_id: f.REGISTRY_ID, name: f.FAC_NAME, street: f.FAC_STREET || null, city: f.FAC_CITY || null, parish, lat: num(f.FAC_LAT), lon: num(f.FAC_LONG),
      programs: [f.AIR_FLAG === "Y" && "CAA", f.NPDES_FLAG === "Y" && "CWA", f.RCRA_FLAG === "Y" && "RCRA", f.SDWIS_FLAG === "Y" && "SDWA", f.TRI_FLAG === "Y" && "TRI"].filter(Boolean).join("/"),
      formal_action_count: formal, total_penalties: num(f.FAC_TOTAL_PENALTIES), tri_ids: echoIds(f.TRI_IDS).join(", ") || null, raw: f, fetched_at: new Date() });
    if (formal > 0 || informal > 0) keyOf.set(f.REGISTRY_ID, [formal, informal, num(f.FAC_TOTAL_PENALTIES) || 0, f.FAC_DATE_LAST_FORMAL_ACTION, f.FAC_DATE_LAST_INFORMAL_ACTION].join("|"));
  }
  const rows = [...byId.values()];
  if (rows.length < 100) throw new Error(`ECHO Exporter: only ${rows.length} active facilities in covered parishes; file format may have changed`);
  await upsert("echo_facilities", rows, "registry_id");
  console.log(`ECHO Exporter: ${rows.length} active facilities in covered parishes, ${keyOf.size} with actions`);

  // One-time switch from the old daily refetch: facilities whose actions are already stored start from today's counts,
  // with staggered fetch dates so the monthly refresh spreads out instead of landing on one day.
  const state = new Map<string, { key: string | null; at: Date | null }>();
  for (const r of await sql`SELECT registry_id, dfr_key, dfr_at FROM echo_facilities WHERE registry_id IN (SELECT DISTINCT registry_id FROM echo_actions) OR dfr_at IS NOT NULL`)
    state.set(r.registry_id, { key: r.dfr_key, at: r.dfr_at });
  const seed = [...keyOf].filter(([id]) => state.has(id) && !state.get(id)!.at);
  for (const [id, key] of seed) { const at = new Date(Date.now() - Math.random() * 30 * 86400000);
    await sql`UPDATE echo_facilities SET dfr_key = ${key}, dfr_at = ${at} WHERE registry_id = ${id}`; state.set(id, { key, at }); }
  if (seed.length) console.log(`ECHO DFR: ${seed.length} facilities with stored actions seeded from today's Exporter counts`);

  const refreshMs = Number(env.ECHO_DFR_REFRESH_DAYS || 30) * 86400000, max = Number(env.ECHO_DFR_MAX || 800);
  // EPA throttles this service hard (Dec 2026: roughly one request a minute got through after a 429), so each run gets a
  // time budget, ECHO_DFR_MINUTES (default 20), and the rest of the queue waits for the next daily run.
  const deadline = Date.now() + Number(env.ECHO_DFR_MINUTES || 20) * 60000;
  const isNew: string[] = [], changed: string[] = [], stale: string[] = [];
  // Facilities never fetched from DFR get their actions from EPA's bulk files instead (collectEchoBulkActions, weekly),
  // so DFR only refreshes facilities it already covers. ECHO_DFR_NEW=1 restores fetching new facilities here too.
  for (const [id, key] of keyOf) { const s = state.get(id);
    if (!s?.at) { if (env.ECHO_DFR_NEW === "1") isNew.push(id); } else if (s.key !== key) changed.push(id); else if (Date.now() - new Date(s.at).getTime() > refreshMs) stale.push(id); }
  const toFetch = [...isNew, ...changed, ...stale];
  let acts = 0, failed = 0, streak = 0, done = 0;
  for (const id of toFetch.slice(0, max)) {
    // After a run of failures (EPA's 429 rate limit), stop and leave the rest to the next daily run so other sources still load.
    if (streak >= 10) { console.log(`ECHO DFR: ${streak} failures in a row (rate limit?); stopping after ${done}, the rest load on the next run`); break; }
    if (Date.now() > deadline) { console.log(`ECHO DFR: time budget used; stopping after ${done}, the rest load on the next run`); break; }
    done++;
    try {
      await sleep(3000);
      const j = await get(`https://echodata.epa.gov/echo/dfr_rest_services.get_dfr?output=JSON&p_id=${id}`, "json", 1);
      const R = j?.Results || {}; const out: any[] = [];
      for (const [kind, list] of [["formal", R.FormalActions?.Action || []], ["notice", R.Notices?.Notice || []]] as const)
        for (const a of list as any[]) out.push({ id: hash(id + kind + JSON.stringify(a)), registry_id: id, kind, statute: a.Statute || null, lead_agency: a.LeadAgency || null,
          action_type: a.ActionType || null, action_date: mdy(a.ActionDate || a.NoticeDate), penalty: num(a.PenaltyAmount), enf_identifier: a.EnfIdentifier || a.CaseNumber || null,
          source_id: a.SourceID || null, raw: a });
      const seen = new Set<string>(); const uniq = out.filter(r => !seen.has(r.id) && seen.add(r.id));
      await upsert("echo_actions", uniq, "id"); acts += uniq.length; streak = 0;
      await sql`UPDATE echo_facilities SET dfr_key = ${keyOf.get(id)!}, dfr_at = now() WHERE registry_id = ${id}`;
    } catch (e) { failed++; streak++; console.log(`ECHO DFR ${id} failed: ${e}`); if (String(e).includes("HTTP 429")) await sleep(60000); }
  }
  const left = toFetch.length - (done - failed);
  return `${rows.length} ECHO facilities, ${keyOf.size} with actions; DFR queue ${isNew.length} new, ${changed.length} changed, ${stale.length} due for refresh; ${done - failed} fetched, ${failed} failed, ${left} left for later runs; ${acts} actions/notices`;
}

// ---------- NRC ----------
function dms(d: any, m: any, s: any, quad: any) { const D = num(d); if (D === null) return null; const v = D + (num(m) || 0) / 60 + (num(s) || 0) / 3600; return /[SW]/i.test(String(quad || "")) ? -v : v; }
export function mapNrc(x: ReturnType<typeof readXlsx>, yr: number) {
  const ic = x.rows("INCIDENT_COMMONS").filter(o => (o.LOCATION_STATE || "").toUpperCase() === "LA");
  const keep = new Set(ic.map(o => o.SEQNOS));
  const details = new Map<string, any>(); for (const d of x.rows("INCIDENT_DETAILS")) if (keep.has(d.SEQNOS)) details.set(d.SEQNOS, d);
  const unmatched = new Map<string, number>();
  const incidents = ic.map(o => { const parish = normParish(o.LOCATION_COUNTY); if (!parish && o.LOCATION_COUNTY) unmatched.set(o.LOCATION_COUNTY, (unmatched.get(o.LOCATION_COUNTY) || 0) + 1);
    return { seqnos: o.SEQNOS, report_year: yr, incident_at: excelDate(o.INCIDENT_DATE_TIME), incident_type: o.TYPE_OF_INCIDENT || null, incident_cause: o.INCIDENT_CAUSE || null,
      raw_county: o.LOCATION_COUNTY || null, parish, nearest_city: o.LOCATION_NEAREST_CITY || null, location: o.INCIDENT_LOCATION || o.LOCATION_ADDRESS || null,
      lat: dms(o.LAT_DEG, o.LAT_MIN, o.LAT_SEC, o.LAT_QUAD), lon: dms(o.LONG_DEG, o.LONG_MIN, o.LONG_SEC, o.LONG_QUAD ?? "W"),
      description: o.DESCRIPTION_OF_INCIDENT || null, raw: o, details: details.get(o.SEQNOS) || null }; });
  const matSheet = x.names.find(n => /^MATERIAL_INVOLVED$/i.test(n)) || "MATERIAL_INVOLVED";
  const pick = (m: any, ...names: string[]) => { for (const n of names) if (m[n] !== undefined && m[n] !== "") return m[n]; return null; };
  const materials = x.rows(matSheet).filter(m => keep.has(m.SEQNOS)).map(m => ({ id: hash(m.SEQNOS + JSON.stringify(m)), seqnos: m.SEQNOS,
    material: pick(m, "NAME_OF_MATERIAL", "MATERIAL_NAME"), amount: num(pick(m, "AMOUNT_OF_MATERIAL", "AMOUNT")), unit: pick(m, "UNIT_OF_MEASURE"),
    reached_water: pick(m, "IF_REACHED_WATER", "REACHED_WATER"), amount_in_water: num(pick(m, "AMOUNT_IN_WATER")), unit_in_water: pick(m, "UNIT_OF_MEASURE_REACH_WATER", "UNIT_OF_MEASURE_IN_WATER"), raw: m }));
  const seen = new Set<string>();
  return { incidents, materials: materials.filter(r => !seen.has(r.id) && seen.add(r.id)), unmatched };
}
async function collectNrc() {
  const ys = years(env.NRC_YEARS, [BASELINE_YEAR, new Date().getFullYear()]);
  let ti = 0, tm = 0; const allUn = new Map<string, number>();
  for (const y of ys) {
    const buf = await get(`https://nrc.uscg.mil/FOIAFiles/CY${String(y).slice(2)}.xlsx`, "buf");
    if (!buf) { console.log(`NRC ${y}: no file`); continue; }
    const { incidents, materials, unmatched } = mapNrc(readXlsx(buf), y);
    await upsert("nrc_incidents", incidents, "seqnos"); await upsert("nrc_materials", materials, "id");
    for (const [k, v] of unmatched) allUn.set(k, (allUn.get(k) || 0) + v);
    ti += incidents.length; tm += materials.length; console.log(`NRC ${y}: ${incidents.length} LA reports, ${materials.length} materials, ${unmatched.size} unmatched county values`);
  }
  await logUnmatched("nrc", allUn);
  return `${ti} NRC LA reports, ${tm} material rows for ${ys.join(",")}`;
}

// ---------- report (prints summaries to the log) ----------
async function report() {
  const show = (title: string, rows: any[]) => { console.log(`\n== ${title} ==`); for (const r of rows) console.log(Object.values(r).map(v => v instanceof Date ? v.toISOString().slice(0, 10) : v).join(" | ")); };
  show("row counts", await sql`SELECT 'tri' t, count(*) FROM tri_releases UNION ALL SELECT 'echo_fac', count(*) FROM echo_facilities UNION ALL SELECT 'echo_actions', count(*) FROM echo_actions UNION ALL SELECT 'nrc', count(*) FROM nrc_incidents UNION ALL SELECT 'nrc_mat', count(*) FROM nrc_materials`);
  show("NRC unmatched county values (top 40)", await sql`SELECT raw, n FROM parish_unmatched WHERE source='nrc' ORDER BY n DESC LIMIT 40`);
  show("TRI facilities by covered parish and year", await sql`SELECT parish, year, count(DISTINCT trifd) FROM tri_releases WHERE parish IN (SELECT parish FROM scope_parishes) GROUP BY 1,2 ORDER BY 1,2`);
  show("ECHO facilities and EDMS AIs by covered parish", await sql`SELECT s.parish, s.area, (SELECT count(*) FROM echo_facilities f WHERE f.parish=s.parish) echo, (SELECT count(*) FROM edms_ais a WHERE a.parish=s.parish) edms FROM scope_parishes s ORDER BY 2,1`.catch(() => []));
  show("NRC reports by covered parish and year", await sql`SELECT parish, extract(year from incident_at)::int y, count(*) FROM nrc_incidents WHERE parish IN (SELECT parish FROM scope_parishes) GROUP BY 1,2 ORDER BY 1,2`);
  show("NRC top materials in covered parishes (reports)", await sql`SELECT m.material, count(*) FROM nrc_materials m JOIN nrc_incidents i USING (seqnos) WHERE i.parish IN (SELECT parish FROM scope_parishes) GROUP BY 1 ORDER BY 2 DESC LIMIT 15`);
  show("NRC detail columns seen", await sql`SELECT k, count(*) FROM nrc_incidents, jsonb_object_keys(details) k GROUP BY 1 ORDER BY 1`);
  show("TRI flags (latest year)", await sql`SELECT facility_name, parish, chemical, year, round(prev_air) pa, round(air) a, round(prev_water) pw, round(water) w FROM flags_tri_yoy WHERE year = (SELECT max(year) FROM tri_releases) ORDER BY greatest(water_change, air_change/10) DESC LIMIT 25`);
  show("TRI totals by year (covered parishes)", await sql`SELECT year, round(sum(air)) air, round(sum(water)) water, round(sum(onsite_total)) onsite FROM ts_tri_area_chem_year GROUP BY 1 ORDER BY 1`);
  show("TRI top water chemicals, area, latest year", await sql`SELECT chemical, round(water) w, facilities FROM ts_tri_area_chem_year WHERE year=(SELECT max(year) FROM tri_releases) ORDER BY water DESC NULLS LAST LIMIT 12`);
  show("ECHO actions by year and kind", await sql`SELECT year, kind, sum(actions) n, round(sum(penalties)) pen FROM ts_echo_parish_year GROUP BY 1,2 ORDER BY 1,2`);
  show("EDMS documents by year and type (top)", await sql`SELECT extract(year from document_date)::int y, document_type, count(*) FROM edms_documents GROUP BY 1,2 ORDER BY 1 DESC, 3 DESC LIMIT 40`.catch(() => []));
  show("ECHO action types (top 20)", await sql`SELECT kind, action_type, count(*) FROM echo_actions GROUP BY 1,2 ORDER BY 3 DESC LIMIT 20`);
  return "report printed";
}

// ---------- main ----------
// Postgres may be asleep (Railway Serverless); the first connection wakes it, which can take a few seconds.
async function waitForPostgres(tries = 24) {
  for (let i = 1; ; i++) {
    try { await sql`SELECT 1`; return; }
    catch (e) { if (i >= tries) throw e; console.log(`postgres not ready (try ${i}): ${e}`); await Bun.sleep(5000); }
  }
}
// Tells the site to copy the new data into its data file (see src/site/snapshot.ts). Over Railway's private network.
async function notifySite() {
  const url = env.SITE_REFRESH_URL, token = env.REFRESH_TOKEN;
  if (!url || !token) { console.log("site not notified: SITE_REFRESH_URL or REFRESH_TOKEN not set"); return; }
  try { const r = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) }); console.log(`site notified: ${r.status}`); }
  catch (e) { console.log(`site notify failed (the site re-copies within a day anyway): ${e}`); }
}

if (import.meta.main) {
  await waitForPostgres();
  await ensureSchema(); await ensurePhase3Schema();
  const sources = (env.SOURCES || "tri,echo,nrc").split(",").map(s => s.trim());
  // Weekly loads (phase3.ts) are added to every run and skip themselves when they ran in the last 6 days.
  for (const s of (env.WEEKLY_SOURCES ?? "tri_us,rq,echo_bulk,inspections,dmr").split(",").map(s => s.trim()).filter(Boolean)) if (!sources.includes(s)) sources.push(s);
  const fns: Record<string, () => Promise<string>> = { tri: collectTri, echo: collectEcho, nrc: collectNrc, edms: collectEdms, report,
    tri_us: () => weekly("tri_us", collectTriUs), rq: () => weekly("rq", collectRq),
    echo_bulk: () => weekly("echo_bulk", collectEchoBulkActions, true), inspections: () => weekly("inspections", collectInspections, true), dmr: () => weekly("dmr", collectDmr, true) };
  let failures = 0;
  for (const s of sources) {
    const [{ id }] = await sql`INSERT INTO collector_runs(source, status) VALUES (${s}, 'running') RETURNING id`;
    try { const detail = await fns[s](); await sql`UPDATE collector_runs SET finished_at=now(), status='ok', detail=${detail} WHERE id=${id}`; console.log(`DONE ${s}: ${detail}`); }
    catch (e) { failures++; await sql`UPDATE collector_runs SET finished_at=now(), status='error', detail=${String(e)} WHERE id=${id}`; console.log(`ERROR ${s}: ${e}`); }
  }
  await cleanupDownloads();
  // Own backups (Railway does not back up this database): daily small tables, weekly everything. See src/backup.ts.
  try { console.log(`BACKUP ${await backup()}`); } catch (e) { failures++; console.log(`BACKUP ERROR: ${e}`); }
  await sql.close();
  await notifySite();
  process.exit(failures ? 1 : 0);
}
