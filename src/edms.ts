// LDEQ EDMS: agency interests (facilities/sites) in the covered parishes (scope.ts) and the public document listings filed under them.
// Uses the JSON search endpoints that edms.deq.louisiana.gov's own search pages call. Only public documents are stored
// (accessRights "1", confidentialGroup "None"), and staff names in the metadata are never stored.
import { sql } from "bun";
import { normParish } from "./collector.ts";
import { SCOPE_PARISHES, titleParish } from "./scope.ts";
import { BASELINE_DATE } from "./baseline.ts";

const BASE = "https://edms.deq.louisiana.gov/edmsv2";
// "St. James", as EDMS spells it. Two parishes have more than one common spelling; ask EDMS for each (AIs are deduplicated by id).
const SPELLINGS: Record<string, string[]> = { "LASALLE": ["LaSalle", "La Salle"], "DE SOTO": ["De Soto", "DeSoto"] };
const EDMS_PARISHES = SCOPE_PARISHES.flatMap(p => SPELLINGS[p] ?? [titleParish(p)]);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function post(path: string, body: any, tries = 4): Promise<any> {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(BASE + path, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "LouisianaRiverWatch-collector/1.0" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) { if (i === tries - 1) throw new Error(`${path}: ${e}`); await sleep(2000 * (i + 1)); }
  }
}

export async function ensureEdmsSchema() {
  await sql.unsafe(`
  CREATE TABLE IF NOT EXISTS edms_ais (
    ai int PRIMARY KEY, name text, alternate_ids text[], type_name text, parish text, city text, physical_address text,
    lat double precision, lon double precision, fetched_at timestamptz DEFAULT now());
  CREATE INDEX IF NOT EXISTS edms_ais_parish ON edms_ais(parish);
  CREATE INDEX IF NOT EXISTS edms_ais_alt ON edms_ais USING gin(alternate_ids);
  CREATE TABLE IF NOT EXISTS edms_documents (
    id bigint PRIMARY KEY, document_date date, entry_date timestamptz, document_type text, document_subtype text, description text,
    media text[], function text, document_class text, pages int, ai_numbers int[], url text, first_seen timestamptz DEFAULT now());
  CREATE INDEX IF NOT EXISTS edms_docs_date ON edms_documents(document_date);
  CREATE INDEX IF NOT EXISTS edms_docs_ai ON edms_documents USING gin(ai_numbers);
  -- AI <-> ECHO facility links through shared permit IDs (e.g. NPDES LA0000191 appears as an AI alternate ID).
  CREATE OR REPLACE VIEW edms_echo_links AS
    SELECT DISTINCT a.ai, f.registry_id, 'permit id' AS match_on, id AS matched_value
    FROM edms_ais a, unnest(a.alternate_ids) id
    JOIN echo_facilities f ON id = ANY (regexp_split_to_array(coalesce(f.raw->>'CWAIDs', f.raw->>'NPDES_IDS', '') || ' ' || coalesce(f.raw->>'RCRAIDs', f.raw->>'RCRA_IDS', '') || ' ' || coalesce(f.raw->>'CAAIDs', f.raw->>'AIR_IDS', ''), '[[:space:],]+'))
    WHERE id <> '';
  `);
}

export async function collectEdmsAis() {
  let n = 0;
  for (const p of EDMS_PARISHES) {
    for (let start = 0; ; start += 1000) {
      const j = await post("/aiSearch/filter", { filter: { keywordSearchType: "Name", keyword: "", fuzzyMatch: false, exactMatch: false },
        refinerFilter: { regions: [], regionIds: [], parishes: [p], cities: [], typeNames: [], typeCodes: [] }, start, rows: 1000, sort: "name", asc: true, highlight: false });
      const D: any[] = j?.data || [];
      const rows = D.filter(a => /^\d+$/.test(String(a.id))).map(a => ({ ai: +a.id, name: a.name || null, alternate_ids: (a.alternateIds || []).map(String), type_name: a.typeName || null,
        parish: normParish(a.parish) || normParish(p), city: a.city || null, physical_address: a.physicalAddress || null, lat: a.latitude ?? null, lon: a.longitude ?? null }));
      for (let i = 0; i < rows.length; i += 500) { const part = rows.slice(i, i + 500);
        await sql`INSERT INTO edms_ais ${sql(part)} ON CONFLICT (ai) DO UPDATE SET name=EXCLUDED.name, alternate_ids=EXCLUDED.alternate_ids, type_name=EXCLUDED.type_name, parish=EXCLUDED.parish, city=EXCLUDED.city, physical_address=EXCLUDED.physical_address, lat=EXCLUDED.lat, lon=EXCLUDED.lon, fetched_at=now()`; }
      n += rows.length;
      if (D.length < 1000) { console.log(`EDMS AIs ${p}: total ${j?.total}`); break; }
      await sleep(300);
    }
  }
  return n;
}

function docBody(start: number, rows: number, from: string, to: string) {
  return { filter: { numberOfRecordsPerPage: 25, skip: 0, totalCount: 0, filters: [], aiInformation: "", documentIds: [], documentDateRange: { start: from, end: to }, descriptionMode: "Exact",
    descriptionFuzzy: false, entryDateRange: {}, batchNames: [], documentClass: "", submittalIds: [], schemeId: 0, schemeName: "", keywords: [], contentSearchMode: "Exact", keywordValues: [], udlKeywordFilter: [] },
    refinerFilter: { documentDates: [], functions: [], medias: [], documentTypes: [], documentSubtypes: [], ais: [], activities: [], classifications: [], pwsids: [] },
    start, rows, sort: "documentDate", asc: false, highlight: false };
}
const iso = (d: Date) => d.toISOString().slice(0, 10);

// Walks the document index by date window (statewide), keeping public documents filed under AIs in the covered parishes.
export async function collectEdmsDocs(fromDate: Date, toDate: Date) {
  const ais = new Set<number>((await sql`SELECT ai FROM edms_ais`).map((r: any) => r.ai));
  let kept = 0, seen = 0;
  for (let end = new Date(toDate); end >= fromDate; ) {
    const start = new Date(end); start.setUTCDate(start.getUTCDate() - 6); if (start < fromDate) start.setTime(fromDate.getTime());
    const from = iso(start), to = iso(end);
    for (let off = 0; ; off += 2000) {
      const j = await post("/documentSearch/filter", docBody(off, 2000, from, to));
      const D: any[] = j?.data || []; seen += D.length;
      const rows = D.filter(d => String(d.accessRights) === "1" && (d.confidentialGroup || "None") === "None" && (d.aiNumbers || []).some((a: number) => ais.has(+a)))
        .map(d => ({ id: +d.id, document_date: d.documentDate ? String(d.documentDate).slice(0, 10) : null, entry_date: d.entryDate || null, document_type: d.documentType || null,
          document_subtype: d.documentSubtype || null, description: d.description || null, media: d.media || [], function: d.function || null, document_class: d.documentClass || null,
          pages: d.pages ?? null, ai_numbers: (d.aiNumbers || []).map(Number), url: `https://edms.deq.louisiana.gov/app/doc/view?doc=${d.id}` }));
      for (let i = 0; i < rows.length; i += 500) { const part = rows.slice(i, i + 500);
        await sql`INSERT INTO edms_documents ${sql(part)} ON CONFLICT (id) DO UPDATE SET document_date=EXCLUDED.document_date, document_type=EXCLUDED.document_type, document_subtype=EXCLUDED.document_subtype, description=EXCLUDED.description, media=EXCLUDED.media, function=EXCLUDED.function, pages=EXCLUDED.pages, ai_numbers=EXCLUDED.ai_numbers`; }
      kept += rows.length;
      if (D.length < 2000) break;
      if (off > 40000) { console.log(`EDMS window ${from}..${to} unusually large; stopping at ${off}`); break; }
      await sleep(300);
    }
    if (start.getUTCDate() === 1 || end.getUTCDate() <= 7) console.log(`EDMS docs through ${from}: seen ${seen}, kept ${kept}`);
    end = new Date(start); end.setUTCDate(end.getUTCDate() - 1);
    await sleep(300);
  }
  return { seen, kept };
}

export async function collectEdms() {
  await ensureEdmsSchema();
  await sql`CREATE TABLE IF NOT EXISTS edms_backfilled (parish text PRIMARY KEY, from_date date, done_at timestamptz DEFAULT now())`;
  const nAis = await collectEdmsAis();
  const env = Bun.env;
  const to = new Date();
  // A parish in scope with no recorded backfill gets the full history (from BASELINE_DATE) once. The document index is
  // walked statewide by date, so one walk covers every new parish at once; existing documents are simply upserted.
  const missing = (await sql`SELECT parish FROM scope_parishes WHERE parish NOT IN (SELECT parish FROM edms_backfilled WHERE from_date <= ${BASELINE_DATE}::date)`).map((r: any) => r.parish);
  const from = env.EDMS_START ? new Date(env.EDMS_START) : missing.length ? new Date(BASELINE_DATE) : new Date(Date.now() - (Number(env.EDMS_DAYS || 45)) * 86400000);
  if (missing.length && !env.EDMS_START) console.log(`EDMS backfill from ${BASELINE_DATE} for parishes without history: ${missing.join(", ")}`);
  const { seen, kept } = await collectEdmsDocs(from, to);
  if (iso(from) <= BASELINE_DATE) await sql`INSERT INTO edms_backfilled ${sql(SCOPE_PARISHES.map(parish => ({ parish, from_date: iso(from) })))} ON CONFLICT (parish) DO UPDATE SET from_date = EXCLUDED.from_date, done_at = now()`;
  return `${nAis} EDMS AIs in covered parishes; ${seen} documents scanned ${iso(from)}..${iso(to)}, ${kept} public documents for covered parishes stored${missing.length ? ` (backfill for ${missing.length} parishes)` : ""}`;
}
