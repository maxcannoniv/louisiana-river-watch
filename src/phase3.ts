// Phase 3 loads: U.S. TRI totals by chemical, EPA's List of Lists (reportable quantities), ECHO inspections
// (Clean Air Act, Clean Water Act, RCRA) and Clean Water Act DMR values above permit limits.
// These are heavier than the daily loads, so each runs at most once a week unless FORCE=1.
// Env: TRI_US_YEARS=2016-2024  P3_SINCE=YYYY-MM-DD (default: BASELINE_DATE, 2016-01-01)
import { sql } from "bun";
import { createInflateRaw } from "node:zlib";
import { createReadStream } from "node:fs";
import { open, unlink } from "node:fs/promises";
import { normParish, readXlsx } from "./collector.ts";
import { BASELINE_YEAR, BASELINE_DATE } from "./baseline.ts";

const env = Bun.env;
const UA = "LouisianaRiverWatch-collector/1.0";
const ECHO_FILES = env.ECHO_FILES_URL || "https://echo.epa.gov/files/echodownloads/"; // override only for local tests
const LOL_PAGE = "https://www.epa.gov/epcra/consolidated-list-lists";
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const num = (v: any) => { if (v === null || v === undefined || v === "") return null; const n = parseFloat(String(v).replace(/[$,]/g, "")); return Number.isFinite(n) ? n : null; };
const MON: Record<string, string> = { JAN: "01", FEB: "02", MAR: "03", APR: "04", MAY: "05", JUN: "06", JUL: "07", AUG: "08", SEP: "09", OCT: "10", NOV: "11", DEC: "12" };
export function anyDate(v: any): string | null { // "03/03/2004", "05-04-2004", "31-DEC-21", "2024-01-31"
  if (!v) return null; const s = String(v).trim();
  let m = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/.exec(s); if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  m = /^(\d{1,2})-([A-Z]{3})-(\d{2,4})$/i.exec(s); if (m) { const y = m[3].length === 2 ? (Number(m[3]) > 70 ? "19" : "20") + m[3] : m[3]; return `${y}-${MON[m[2].toUpperCase()]}-${m[1].padStart(2, "0")}`; }
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? m[0] : null;
}
export const since = () => env.P3_SINCE || BASELINE_DATE;

// ---------- schema ----------
export async function ensurePhase3Schema() {
  await sql.unsafe(`
  CREATE TABLE IF NOT EXISTS tri_us_chem_year (year int, chemical text, cas text, unit text, forms int, facilities int, states int,
    air double precision, water double precision, onsite_total double precision, PRIMARY KEY (year, chemical, unit));
  CREATE TABLE IF NOT EXISTS tri_us_year (year int, unit text, forms int, facilities int, air double precision, water double precision, onsite_total double precision, PRIMARY KEY (year, unit));
  CREATE TABLE IF NOT EXISTS rq_list (name text, cas text, cercla_rq text, epcra_ehs_rq text, epcra_tpq text, caa_112r_tq text, tri_313 text, rcra_code text, version text, PRIMARY KEY (name, cas));
  CREATE INDEX IF NOT EXISTS rq_cas ON rq_list(cas);
  CREATE TABLE IF NOT EXISTS echo_inspections (id text PRIMARY KEY, registry_id text, facility_name text, parish text, lat double precision, lon double precision,
    program text, source_id text, insp_type text, agency text, insp_date date, outcome text, fetched_at timestamptz DEFAULT now());
  CREATE INDEX IF NOT EXISTS echo_insp_reg ON echo_inspections(registry_id, insp_date);
  CREATE INDEX IF NOT EXISTS echo_insp_parish ON echo_inspections(parish, insp_date);
  CREATE TABLE IF NOT EXISTS dmr_permits (npdes_id text PRIMARY KEY, registry_id text, facility_name text, parish text, major_minor text, permit_status text,
    start_date date, end_date date, fetched_at timestamptz DEFAULT now());
  CREATE TABLE IF NOT EXISTS dmr_permit_year (npdes_id text, year int, values_with_limit int, exceedances int, PRIMARY KEY (npdes_id, year));
  CREATE TABLE IF NOT EXISTS dmr_exceedances (id text PRIMARY KEY, npdes_id text, registry_id text, facility_name text, parish text, outfall text, parameter text,
    location_desc text, period_end date, limit_value double precision, limit_unit text, stat_base text, value_type text, dmr_value double precision,
    exceedance_pct double precision, received date, fetched_at timestamptz DEFAULT now());
  CREATE INDEX IF NOT EXISTS dmr_ex_reg ON dmr_exceedances(registry_id, period_end);
  CREATE INDEX IF NOT EXISTS dmr_ex_parish ON dmr_exceedances(parish, period_end);
  `);
}

async function upsert(table: string, rows: any[], key: string | string[], chunk = 500) {
  if (!rows.length) return; const keys = Array.isArray(key) ? key : [key];
  const cols = Object.keys(rows[0]); const upd = cols.filter(c => !keys.includes(c)).map(c => `${c}=EXCLUDED.${c}`).join(",");
  for (let i = 0; i < rows.length; i += chunk)
    await sql`INSERT INTO ${sql(table)} ${sql(rows.slice(i, i + chunk), ...cols)} ON CONFLICT (${sql.unsafe(keys.join(","))}) DO ${upd ? sql.unsafe("UPDATE SET " + upd) : sql.unsafe("NOTHING")}`;
}

// ---------- streaming CSV ----------
// Splits one CSV line (quote-aware). Returns null when a quoted field continues on the next line.
function splitLine(line: string): string[] | null {
  const out: string[] = []; let f = "", q = false;
  for (let i = 0; i < line.length; i++) { const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ",") { out.push(f); f = ""; } else if (c !== "\r") f += c; }
  if (q) return null; out.push(f); return out;
}
async function* csvRecords(chunks: AsyncIterable<Uint8Array | string>): AsyncGenerator<Record<string, string>> {
  const dec = new TextDecoder("latin1"); let buf = "", hdr: string[] | null = null, pending = "";
  const emit = function* (line: string) {
    const full = pending ? pending + "\n" + line : line; const parts = splitLine(full);
    if (!parts) { pending = full; return; } pending = "";
    if (!hdr) { hdr = parts.map(h => h.trim()); return; }
    const o: Record<string, string> = {}; hdr.forEach((h, i) => (o[h] = parts[i] ?? "")); yield o; };
  for await (const c of chunks) { buf += typeof c === "string" ? c : dec.decode(c, { stream: true });
    let nl; while ((nl = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, nl); buf = buf.slice(nl + 1); yield* emit(line); } }
  if (buf) yield* emit(buf);
}

// Download a file to /tmp (kept for the run), then stream one CSV entry out of the zip without loading it whole.
const downloaded = new Map<string, string>();
async function download(url: string): Promise<string> {
  if (downloaded.has(url)) return downloaded.get(url)!;
  const path = `/tmp/lrw-${url.split("/").pop()}`;
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url, { headers: { "User-Agent": UA } }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await Bun.write(path, r); downloaded.set(url, path); console.log(`downloaded ${url} (${(Bun.file(path).size / 1e6).toFixed(0)} MB)`); return path; }
    catch (e) { if (i === 3) throw new Error(`${url}: ${e}`); await sleep(5000 * (i + 1)); }
  }
  throw new Error("unreachable");
}
async function zipEntry(path: string, name: string): Promise<AsyncIterable<Uint8Array>> {
  const fh = await open(path, "r"); const size = (await fh.stat()).size;
  const tailLen = Math.min(size, 65557 + 22); const tail = Buffer.alloc(tailLen); await fh.read(tail, 0, tailLen, size - tailLen);
  let e = tailLen - 22; while (e >= 0 && tail.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error(`${path}: not a zip`);
  let cdOff = tail.readUInt32LE(e + 16), cdSize = tail.readUInt32LE(e + 12), n = tail.readUInt16LE(e + 10);
  if (cdOff === 0xffffffff || n === 0xffff) { // zip64: read the zip64 end record via its locator
    const loc = e - 20; const z64 = Number(tail.readBigUInt64LE(loc + 8)); const r = Buffer.alloc(56); await fh.read(r, 0, 56, z64);
    n = Number(r.readBigUInt64LE(32)); cdSize = Number(r.readBigUInt64LE(40)); cdOff = Number(r.readBigUInt64LE(48)); }
  const cd = Buffer.alloc(cdSize); await fh.read(cd, 0, cdSize, cdOff);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const method = cd.readUInt16LE(p + 10); let cs = cd.readUInt32LE(p + 20); const fl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32);
    let lo = cd.readUInt32LE(p + 42); const fname = cd.toString("utf8", p + 46, p + 46 + fl);
    if (fname === name) {
      if (cs === 0xffffffff || lo === 0xffffffff) { let x = p + 46 + fl; const end = x + xl; // zip64 extra field
        while (x < end) { const id = cd.readUInt16LE(x), sz = cd.readUInt16LE(x + 2); if (id === 1) { let k = x + 4;
            if (cd.readUInt32LE(p + 24) === 0xffffffff) k += 8; if (cs === 0xffffffff) { cs = Number(cd.readBigUInt64LE(k)); k += 8; } if (lo === 0xffffffff) lo = Number(cd.readBigUInt64LE(k)); }
          x += 4 + sz; } }
      const lh = Buffer.alloc(30); await fh.read(lh, 0, 30, lo); await fh.close();
      const start = lo + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
      const raw = createReadStream(path, { start, end: start + cs - 1, highWaterMark: 1 << 20 });
      return method === 0 ? raw : raw.pipe(createInflateRaw());
    }
    p += 46 + fl + xl + cl;
  }
  await fh.close(); throw new Error(`${name} not in ${path}`);
}
async function* httpChunks(url: string): AsyncGenerator<Uint8Array> {
  const r = await fetch(url, { headers: { "User-Agent": UA } }); if (!r.ok || !r.body) throw new Error(`${url}: HTTP ${r.status}`);
  for await (const c of r.body as any) yield c as Uint8Array;
}

// ---------- U.S. TRI totals ----------
// EPA's national TRI Basic Data File, summed by chemical and year (no facility detail is stored).
export async function collectTriUs() {
  const [a, b] = (env.TRI_US_YEARS || `${BASELINE_YEAR}-${new Date().getUTCFullYear() - 1}`).split("-").map(Number);
  const done: string[] = [];
  for (let y = a; y <= b; y++) {
    const url = `https://data.epa.gov/efservice/downloads/tri/mv_tri_basic_download/${y}_US/csv`;
    let rows = 0; const agg = new Map<string, any>(); const tot = new Map<string, any>();
    try {
      for await (const o0 of csvRecords(httpChunks(url))) {
        const o: Record<string, string> = {}; for (const k in o0) o[k.replace(/^\d+\.\s*/, "").trim()] = o0[k];
        if (!o["CHEMICAL"] || !o["YEAR"]) continue; rows++;
        const unit = o["UNIT OF MEASURE"] || "Pounds"; const air = (num(o["5.1 - FUGITIVE AIR"]) || 0) + (num(o["5.2 - STACK AIR"]) || 0);
        const water = num(o["5.3 - WATER"]) || 0, onsite = num(o["ON-SITE RELEASE TOTAL"]) || 0;
        const k = o["CHEMICAL"] + "\u0001" + unit; let g = agg.get(k);
        if (!g) agg.set(k, g = { year: y, chemical: o["CHEMICAL"], cas: o["CAS#"] || null, unit, forms: 0, fac: new Set<string>(), st: new Set<string>(), air: 0, water: 0, onsite_total: 0 });
        g.forms++; g.fac.add(o["TRIFD"]); g.st.add(o["ST"]); g.air += air; g.water += water; g.onsite_total += onsite;
        let t = tot.get(unit); if (!t) tot.set(unit, t = { year: y, unit, forms: 0, fac: new Set<string>(), air: 0, water: 0, onsite_total: 0 });
        t.forms++; t.fac.add(o["TRIFD"]); t.air += air; t.water += water; t.onsite_total += onsite;
      }
    } catch (e) { console.log(`TRI US ${y}: ${e}`); continue; }
    if (rows < 1000) { console.log(`TRI US ${y}: not available (${rows} rows)`); continue; }
    await upsert("tri_us_chem_year", [...agg.values()].map(g => ({ year: g.year, chemical: g.chemical, cas: g.cas, unit: g.unit, forms: g.forms, facilities: g.fac.size, states: g.st.size, air: g.air, water: g.water, onsite_total: g.onsite_total })), ["year", "chemical", "unit"]);
    await upsert("tri_us_year", [...tot.values()].map(t => ({ year: t.year, unit: t.unit, forms: t.forms, facilities: t.fac.size, air: t.air, water: t.water, onsite_total: t.onsite_total })), ["year", "unit"]);
    console.log(`TRI US ${y}: ${rows} forms, ${agg.size} chemical/unit totals`); done.push(String(y));
  }
  return `U.S. TRI totals for ${done.join(",") || "no years"}`;
}

// ---------- EPA List of Lists (reportable quantities) ----------
export async function collectRq() {
  const page = await (await fetch(LOL_PAGE, { headers: { "User-Agent": "Mozilla/5.0 (compatible; LouisianaRiverWatch)" } })).text();
  const m = /href="([^"]+list-of-lists[^"]*\.xlsx)"/i.exec(page) || /href="([^"]+\.xlsx)"/i.exec(page);
  if (!m) throw new Error("List of Lists spreadsheet link not found on EPA page");
  const url = new URL(m[1], LOL_PAGE).toString();
  const buf = new Uint8Array(await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; LouisianaRiverWatch)" } })).arrayBuffer());
  const x = readXlsx(buf); const sheet = x.names.find(n => /^list of lists$/i.test(n)) || x.names[0];
  const grid = x.grid(sheet);
  const version = (grid.find(r => /^Version:/i.test(r[0] || ""))?.[0] || "").replace(/^Version:\s*/i, "") || url.split("/").pop()!;
  const h = grid.findIndex(r => (r[0] || "").trim() === "Name" && /CAS/i.test(r[1] || ""));
  if (h < 0) throw new Error("List of Lists header row not found");
  const H = grid[h].map(c => (c || "").replace(/\s+/g, " ").trim()); const col = (re: RegExp) => H.findIndex(c => re.test(c));
  const ci = { cas: col(/^CAS/), cercla: col(/CERCLA.*RQ/), ehsRq: col(/304.*RQ/), tpq: col(/302.*TPQ/), tq: col(/112\(r\)/), tri: col(/313/), rcra: col(/RCRA/) };
  const seen = new Set<string>(); const rows: any[] = [];
  for (const r of grid.slice(h + 1)) { const name = (r[0] || "").trim(), cas = (r[ci.cas] || "").trim(); if (!name || !cas) continue;
    const k = name + "|" + cas; if (seen.has(k)) continue; seen.add(k);
    const v = (i: number) => { const s = i >= 0 ? String(r[i] ?? "").trim() : ""; return s || null; };
    rows.push({ name, cas, cercla_rq: v(ci.cercla), epcra_ehs_rq: v(ci.ehsRq), epcra_tpq: v(ci.tpq), caa_112r_tq: v(ci.tq), tri_313: v(ci.tri), rcra_code: v(ci.rcra), version }); }
  await upsert("rq_list", rows, ["name", "cas"]);
  return `${rows.length} List of Lists rows (${version})`;
}

// ---------- ECHO inspections ----------
// River-parish facilities come from ECHO's facility file (ECHO Exporter), which maps each program ID to its FRS registry ID.
type Fac = { registry_id: string; name: string; parish: string; lat: number | null; lon: number | null };
let facCache: Awaited<ReturnType<typeof loadRiverFacilities>> | null = null;
const riverFacilities = async () => (facCache ??= await loadRiverFacilities());
async function loadRiverFacilities() {
  const scope = new Set((await sql`SELECT parish FROM scope_parishes`).map((r: any) => r.parish));
  const path = await download(ECHO_FILES + "echo_exporter.zip");
  const byAir = new Map<string, Fac>(), byNpdes = new Map<string, Fac>(), byRcra = new Map<string, Fac>(), byReg = new Map<string, Fac>();
  for await (const o of csvRecords(await zipEntry(path, "ECHO_EXPORTER.csv"))) {
    if (o.FAC_STATE !== "LA") continue; const parish = normParish(o.FAC_COUNTY); if (!parish || !scope.has(parish)) continue;
    const f: Fac = { registry_id: o.REGISTRY_ID, name: o.FAC_NAME, parish, lat: num(o.FAC_LAT), lon: num(o.FAC_LONG) }; byReg.set(f.registry_id, f);
    for (const id of (o.AIR_IDS || "").split(/\s+/)) if (id) byAir.set(id, f);
    for (const id of (o.NPDES_IDS || "").split(/\s+/)) if (id) byNpdes.set(id, f);
    for (const id of (o.RCRA_IDS || "").split(/\s+/)) if (id) byRcra.set(id, f);
  }
  console.log(`ECHO Exporter: ${byReg.size} covered-parish facilities; ${byAir.size} air, ${byNpdes.size} NPDES, ${byRcra.size} RCRA IDs`);
  return { byAir, byNpdes, byRcra, byReg };
}
// Every Louisiana row of the ECHO Exporter facility file (bulk download, not rate-limited like the REST services).
export async function* echoExporterLA(): AsyncGenerator<Record<string, string>> {
  const path = await download(ECHO_FILES + "echo_exporter.zip");
  for await (const o of csvRecords(await zipEntry(path, "ECHO_EXPORTER.csv"))) if (o.FAC_STATE === "LA") yield o;
}
const agencyOf = (flag: string) => { const s = (flag || "").trim().toUpperCase(); return s === "B" ? "EPA and State" : s.startsWith("E") ? "EPA" : s.startsWith("S") ? "State" : s.startsWith("L") ? "Local" : s || null; };

export async function collectInspections() {
  const from = since(); const { byAir, byNpdes, byRcra } = await riverFacilities(); let n = 0; const counts: Record<string, number> = {};
  const put = async (rows: any[]) => { const seen = new Set<string>(); const u = rows.filter(r => !seen.has(r.id) && seen.add(r.id)); await upsert("echo_inspections", u, "id"); n += u.length; };
  const row = (f: Fac, program: string, id: string, src: string, type: string, agency: string | null, date: string, outcome: string | null) =>
    ({ id: `${program}:${id}`, registry_id: f.registry_id, facility_name: f.name, parish: f.parish, lat: f.lat, lon: f.lon, program, source_id: src, insp_type: type || null, agency, insp_date: date, outcome });

  let batch: any[] = [];
  for await (const o of csvRecords(await zipEntry(await download(ECHO_FILES + "ICIS-AIR_downloads.zip"), "ICIS-AIR_FCES_PCES.csv"))) {
    const f = byAir.get(o.PGM_SYS_ID); const d = anyDate(o.ACTUAL_END_DATE); if (!f || !d || d < from) continue;
    batch.push(row(f, "CAA", o.ACTIVITY_ID, o.PGM_SYS_ID, o.COMP_MONITOR_TYPE_DESC || o.ACTIVITY_TYPE_DESC, agencyOf(o.STATE_EPA_FLAG), d, null)); }
  counts.CAA = batch.length; await put(batch); batch = [];
  for await (const o of csvRecords(await zipEntry(await download(ECHO_FILES + "npdes_downloads.zip"), "NPDES_INSPECTIONS.csv"))) {
    const f = byNpdes.get(o.NPDES_ID); const d = anyDate(o.ACTUAL_END_DATE || o.ACTUAL_BEGIN_DATE); if (!f || !d || d < from) continue;
    batch.push(row(f, "CWA", o.ACTIVITY_ID, o.NPDES_ID, o.COMP_MONITOR_TYPE_DESC, agencyOf(o.STATE_EPA_FLAG), d, o.ACTIVITY_OUTCOME_DESC || null)); }
  counts.CWA = batch.length; await put(batch); batch = [];
  for await (const o of csvRecords(await zipEntry(await download(ECHO_FILES + "rcra_downloads.zip"), "RCRA_EVALUATIONS.csv"))) {
    const f = byRcra.get(o.ID_NUMBER); const d = anyDate(o.EVALUATION_START_DATE); if (!f || !d || d < from) continue;
    batch.push(row(f, "RCRA", `${o.ID_NUMBER}:${o.EVALUATION_IDENTIFIER}:${o.EVALUATION_TYPE}:${d}`, o.ID_NUMBER, o.EVALUATION_DESC, agencyOf(o.EVALUATION_AGENCY), d, null)); }
  counts.RCRA = batch.length; await put(batch);
  return `${n} inspections since ${from} (CAA ${counts.CAA}, CWA ${counts.CWA}, RCRA ${counts.RCRA})`;
}

// ---------- ECHO enforcement actions from EPA's bulk files ----------
// ECHO's per-facility report service (DFR, collector.ts) is throttled to roughly one request a minute, too slow for the
// ~2,500 facilities added when coverage went statewide. The same enforcement records are in EPA's bulk downloads, already
// fetched for inspections: Clean Air Act (ICIS-Air) and Clean Water Act (NPDES) formal and informal actions, and RCRA
// enforcements. They load here for every facility whose actions were never fetched from DFR (echo_facilities.dfr_at IS NULL),
// so a facility's actions come from one source only and existing record pages keep their IDs. Since BASELINE_DATE.
export async function collectEchoBulkActions() {
  const from = since(); const { byAir, byNpdes, byRcra } = await riverFacilities();
  const bulk = new Set((await sql`SELECT registry_id FROM echo_facilities WHERE dfr_at IS NULL`).map((r: any) => r.registry_id));
  let n = 0; const counts: Record<string, number> = {}; let batch: any[] = [];
  const add = (f: Fac | undefined, file: string, id: string, kind: "formal" | "notice", statute: string, agency: string | null, type: string, date: string | null, penalty: number | null, enfId: string, src: string, o: any) => {
    if (!f || !bulk.has(f.registry_id) || !date || date < from) return;
    batch.push({ id: `bulk:${statute}:${kind}:${id}`, registry_id: f.registry_id, kind, statute, lead_agency: agency, action_type: type || null, action_date: date,
      penalty, enf_identifier: enfId || null, source_id: src || null, raw: { source_file: file, ...o } }); };
  const flush = async (label: string) => { const seen = new Set<string>(); const u = batch.filter(r => !seen.has(r.id) && seen.add(r.id));
    await upsert("echo_actions", u, "id"); counts[label] = u.length; n += u.length; batch = []; };
  const files: [string, string][] = [["ICIS-AIR_downloads.zip", "ICIS-AIR_FORMAL_ACTIONS.csv"], ["ICIS-AIR_downloads.zip", "ICIS-AIR_INFORMAL_ACTIONS.csv"],
    ["npdes_downloads.zip", "NPDES_FORMAL_ENFORCEMENT_ACTIONS.csv"], ["npdes_downloads.zip", "NPDES_INFORMAL_ENFORCEMENT_ACTIONS.csv"], ["rcra_downloads.zip", "RCRA_ENFORCEMENTS.csv"]];
  const missing: string[] = [];
  for (const [zip, file] of files) {
    let rows: AsyncGenerator<Record<string, string>>;
    try { rows = csvRecords(await zipEntry(await download(ECHO_FILES + zip), file)); } catch (e) { console.log(`ECHO bulk actions: ${file}: ${e}`); missing.push(file); continue; }
    if (file.startsWith("ICIS-AIR")) { const formal = file.includes("_FORMAL");
      for await (const o of rows) add(byAir.get(o.PGM_SYS_ID), file, o.ACTIVITY_ID, formal ? "formal" : "notice", "CAA", agencyOf(o.STATE_EPA_FLAG), o.ENF_TYPE_DESC || o.ACTIVITY_TYPE_DESC,
        anyDate(formal ? o.SETTLEMENT_ENTERED_DATE : o.ACHIEVED_DATE), formal ? num(o.PENALTY_AMOUNT) : null, o.ENF_IDENTIFIER, o.PGM_SYS_ID, o); }
    else if (file.startsWith("NPDES")) { const formal = file.includes("_FORMAL");
      for await (const o of rows) add(byNpdes.get(o.NPDES_ID), file, o.ACTIVITY_ID, formal ? "formal" : "notice", "CWA", agencyOf(o.AGENCY), o.ENF_TYPE_DESC || o.ACTIVITY_TYPE_DESC,
        anyDate(formal ? o.SETTLEMENT_ENTERED_DATE : o.ACHIEVED_DATE), formal ? (num(o.FED_PENALTY_ASSESSED_AMT) || 0) + (num(o.STATE_LOCAL_PENALTY_AMT) || 0) : null, o.ENF_IDENTIFIER, o.NPDES_ID, o); }
    else for await (const o of rows) { // RCRAInfo enforcement types: 1xx are informal (warning letters, notices of violation), 2xx and up formal
      const d = anyDate(o.ENFORCEMENT_ACTION_DATE), formal = !/^1/.test(o.ENFORCEMENT_TYPE || "");
      add(byRcra.get(o.ID_NUMBER), file, `${o.ID_NUMBER}:${o.ENFORCEMENT_IDENTIFIER}:${o.ENFORCEMENT_TYPE}:${d}`, formal ? "formal" : "notice", "RCRA", agencyOf(o.ENFORCEMENT_AGENCY),
        o.ENFORCEMENT_DESC, d, formal ? num(o.FMP_AMOUNT) ?? num(o.PMP_AMOUNT) : null, o.ENFORCEMENT_IDENTIFIER, o.ID_NUMBER, o); }
    await flush(file.replace(".csv", ""));
  }
  if (missing.length) throw new Error(`ECHO bulk actions: could not read ${missing.join(", ")}; ${n} rows loaded from the other files`);
  if (!n && bulk.size > 1000) throw new Error(`ECHO bulk actions: 0 rows for ${bulk.size} facilities; file columns may have changed`);
  return `${n} enforcement actions/notices since ${from} for ${bulk.size} facilities without DFR history (${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")})`;
}

// ---------- DMR values above permit limits ----------
// Individual NPDES permits (LA0...) at covered-parish facilities, from ECHO's effluent chart service, which returns every
// DMR value with its limit; ECHO marks a value over its limit with an exceedance percentage.
export async function collectDmr() {
  const from = since(); const { byNpdes } = await riverFacilities();
  const zip = await download(ECHO_FILES + "npdes_downloads.zip");
  const permits = new Map<string, { mm: string; status: string }>();
  for await (const o of csvRecords(await zipEntry(zip, "ICIS_PERMITS.csv"))) {
    const id = o.EXTERNAL_PERMIT_NMBR; if (!id || !id.startsWith("LA0") || !byNpdes.has(id)) continue;
    if (env.DMR_ONLY && !env.DMR_ONLY.split(",").includes(id)) continue; // for testing a few permits
    if (!["EFF", "ADC", "EXP"].includes(o.PERMIT_STATUS_CODE) && !(o.TERMINATION_DATE && (anyDate(o.TERMINATION_DATE) || "") >= from)) continue;
    permits.set(id, { mm: o.MAJOR_MINOR_STATUS_FLAG, status: o.PERMIT_STATUS_CODE }); }
  // Permits loaded within the last 6 days are skipped and the rest go oldest first, so a run cut short by the time budget
  // (DMR_MINUTES, default 60; ECHO rate-limits this service) is picked up by the next daily run instead of starting over.
  const loaded = new Map<string, string>((await sql`SELECT npdes_id, end_date::text e FROM dmr_permits`).map((r: any) => [r.npdes_id, r.e]));
  const fresh = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  for (const id of [...permits.keys()]) if ((loaded.get(id) || "") >= fresh) permits.delete(id);
  const deadline = Date.now() + Number(env.DMR_MINUTES || 60) * 60000; let cut = 0;
  console.log(`DMR: ${permits.size} individual permits to check`);
  const fmt = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}`; const today = new Date().toISOString().slice(0, 10);
  let ex = 0, failed = 0, i = 0;
  const queue = [...permits].sort(([a], [b]) => (loaded.get(a) || "").localeCompare(loaded.get(b) || "")); // never loaded first
  // three at a time: ECHO throttles above about four parallel requests
  const worker = async () => { for (let next = queue.shift(); next; next = queue.shift()) { if (Date.now() > deadline) { cut++; continue; } await one(...next); } };
  const one = async (id: string, p: { mm: string; status: string }) => {
    i++; await sleep(400);
    try {
      let j: any = null;
      for (let t = 0; t < 4 && !j; t++) { try { const r = await fetch(`https://echodata.epa.gov/echo/eff_rest_services.get_effluent_chart?output=JSON&p_id=${id}&start_date=${fmt(from)}&end_date=${fmt(today)}`, { headers: { "User-Agent": UA } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`); j = await r.json(); } catch (e) { if (t === 3) throw e; await sleep(3000 * (t + 1)); } }
      const R = j?.Results || {}; const f = byNpdes.get(id)!; const reg = R.RegistryId || f.registry_id, name = R.CWPName || f.name;
      const perYear = new Map<number, { v: number; x: number }>(); const rows: any[] = []; const seen = new Set<string>();
      for (const pf of R.PermFeatures || []) for (const pa of pf.Parameters || []) for (const d of pa.DischargeMonitoringReports || []) {
        const end = anyDate(d.MonitoringPeriodEndDate); if (!end || end < from) continue;
        const key = d.DMRValueId || `${pf.PermFeatureNmbr}:${pa.ParameterCode}:${d.LimitValueTypeCode}:${d.StatisticalBaseCode}:${end}`; if (seen.has(key)) continue; seen.add(key);
        const hasLimit = d.LimitValueStdUnits !== null && d.LimitValueStdUnits !== undefined && d.LimitValueStdUnits !== "" && d.DMRValueStdUnits !== null && d.DMRValueStdUnits !== undefined && d.DMRValueStdUnits !== "";
        const y = Number(end.slice(0, 4)); const c = perYear.get(y) || { v: 0, x: 0 }; if (hasLimit) c.v++;
        const pct = num(d.ExceedencePct);
        if (pct !== null && pct > 0) { c.x++;
          rows.push({ id: `${id}:${key}`, npdes_id: id, registry_id: reg, facility_name: name, parish: f.parish, outfall: pf.PermFeatureNmbr || null, parameter: pa.ParameterDesc || pa.ParameterCode || null,
            location_desc: pa.MonitoringLocationDesc || null, period_end: end, limit_value: num(d.LimitValueStdUnits), limit_unit: d.StdUnitDesc || d.LimitUnitDesc || null,
            stat_base: d.StatisticalBaseDesc || null, value_type: d.ValueTypeDesc || null, dmr_value: num(d.DMRValueStdUnits), exceedance_pct: pct, received: anyDate(d.ValueReceivedDate) }); }
        perYear.set(y, c); }
      await sql`DELETE FROM dmr_exceedances WHERE npdes_id = ${id} AND period_end >= ${from}::date`;
      await upsert("dmr_exceedances", rows, "id"); ex += rows.length;
      await upsert("dmr_permit_year", [...perYear].map(([year, c]) => ({ npdes_id: id, year, values_with_limit: c.v, exceedances: c.x })), ["npdes_id", "year"]);
      await upsert("dmr_permits", [{ npdes_id: id, registry_id: reg, facility_name: name, parish: f.parish, major_minor: p.mm || null, permit_status: p.status || null, start_date: from, end_date: today }], "npdes_id");
    } catch (e) { failed++; console.log(`DMR ${id} failed: ${e}`); }
    if (i % 50 === 0) console.log(`DMR: ${i}/${permits.size} permits, ${ex} values above limits so far`);
  };
  await Promise.all([worker(), worker(), worker()]);
  // Not marked ok while permits remain, so the next daily run continues where this one stopped.
  if (cut) throw new Error(`partial: time budget used with ${cut} of ${permits.size} permits left (${ex} values above limits stored); continues on the next run`);
  return `${permits.size} permits, ${ex} DMR values above limits since ${from}, ${failed} failed`;
}

// Runs a weekly load only if it has not succeeded in the last 6 days (FORCE=1 overrides). A parish-scoped load
// (inspections, DMR) also runs when a parish was added to scope_parishes after its last success, so new parishes
// get their full history on the next run.
export async function weekly(name: string, fn: () => Promise<string>, scoped = false) {
  if (env.FORCE !== "1") {
    const [r] = await sql`SELECT max(finished_at) t FROM collector_runs WHERE source = ${name} AND status = 'ok'`;
    const [n] = scoped && r?.t ? await sql`SELECT count(*)::int n FROM scope_parishes WHERE added_at > ${r.t}` : [{ n: 0 }];
    if (r?.t && !n.n && Date.now() - new Date(r.t).getTime() < 6 * 86400000) return `skipped (last ok ${new Date(r.t).toISOString().slice(0, 10)})`;
  }
  return await fn();
}
export async function cleanupDownloads() { facCache = null; for (const p of downloaded.values()) await unlink(p).catch(() => {}); downloaded.clear(); }
