// Backups of the collector's Postgres. Railway does not back up or support this database (it sleeps between runs,
// which takes it out of Railway's support), so the collector makes its own copies at the end of each run, while Postgres is awake.
//   Daily:  the tables that cannot be downloaded again (contact form messages, run history, coverage bookkeeping).
//   Weekly: every table (also when no full copy is younger than 7 days).
// Format: one folder per backup with schema.json and one gzipped JSON-lines file per table; src/restore.ts loads it back.
// Written to BACKUP_DIR (a Railway volume on the collector). Also uploaded to an S3-compatible bucket such as Cloudflare R2
// when S3_BUCKET, S3_ENDPOINT, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY are set.
import { sql, S3Client } from "bun";
import { appendFileSync, mkdirSync, readdirSync, rmSync, existsSync, statSync, writeFileSync } from "fs";
import { join } from "path";

const env = Bun.env;
export const DAILY_TABLES = ["contact_messages", "collector_runs", "scope_parishes", "edms_backfilled", "parish_unmatched"];
const KEEP = { daily: 14, weekly: 6 };

async function tables(): Promise<string[]> {
  return (await sql`SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY 1`).map((r: any) => r.table_name);
}
// Columns, primary key and indexes of each table, so restore can recreate a table the code no longer creates.
async function schemaOf(t: string) {
  const cols = await sql`SELECT a.attname name, format_type(a.atttypid, a.atttypmod) type, a.attnotnull notnull, pg_get_expr(d.adbin, d.adrelid) "default"
    FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE a.attrelid = ${"public." + t}::regclass AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`;
  const pk = await sql`SELECT pg_get_constraintdef(oid) def FROM pg_constraint WHERE conrelid = ${"public." + t}::regclass AND contype = 'p'`;
  const idx = await sql`SELECT indexdef FROM pg_indexes WHERE schemaname='public' AND tablename=${t} AND indexname NOT IN
    (SELECT conname FROM pg_constraint WHERE conrelid = ${"public." + t}::regclass)`;
  return { columns: [...cols], primaryKey: pk[0]?.def ?? null, indexes: idx.map((r: any) => r.indexdef) };
}

// Dumps one table in batches (by physical row id, so any table works), appending gzip members to the file.
// Postgres writes each row's JSON itself, so timestamps, numbers and arrays keep their exact values.
async function dumpTable(t: string, file: string, batch = 5000) {
  writeFileSync(file, ""); let last = "(0,0)", n = 0;
  for (;;) {
    const rows: any[] = await sql.unsafe(`SELECT x.ctid::text c, row_to_json(x)::text j FROM "${t}" x WHERE x.ctid > $1::tid ORDER BY x.ctid LIMIT ${batch}`, [last]);
    if (!rows.length) break;
    last = rows[rows.length - 1].c;
    const lines = rows.map(r => r.j).join("\n") + "\n";
    appendFileSync(file, Bun.gzipSync(lines));
    n += rows.length;
    if (rows.length < batch) break;
  }
  return n;
}

function s3(): S3Client | null {
  if (!env.S3_BUCKET || !env.S3_ENDPOINT || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) return null;
  return new S3Client({ bucket: env.S3_BUCKET, endpoint: env.S3_ENDPOINT, accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY });
}

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
function prune(dir: string, kind: "daily" | "weekly") {
  const all = readdirSync(dir).filter(d => d.startsWith(kind + "-")).sort();
  for (const d of all.slice(0, Math.max(0, all.length - KEEP[kind]))) rmSync(join(dir, d), { recursive: true, force: true });
}
function lastFullAgeDays(dir: string) {
  const w = readdirSync(dir).filter(d => d.startsWith("weekly-") && existsSync(join(dir, d, "DONE"))).sort().at(-1);
  return w ? (Date.now() - statSync(join(dir, w, "DONE")).mtimeMs) / 86400_000 : Infinity;
}

export async function backup(): Promise<string> {
  const root = env.BACKUP_DIR;
  if (!root) return "skipped: BACKUP_DIR not set";
  mkdirSync(root, { recursive: true });
  const all = await tables();
  const full = new Date().getUTCDay() === 0 || lastFullAgeDays(root) >= 7;
  const kind = full ? "weekly" : "daily";
  const list = full ? all : all.filter(t => DAILY_TABLES.includes(t));
  const name = `${kind}-${stamp()}`, dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  const schema: Record<string, unknown> = {}, counts: Record<string, number> = {};
  for (const t of list) { schema[t] = await schemaOf(t); counts[t] = await dumpTable(t, join(dir, `${t}.jsonl.gz`)); }
  writeFileSync(join(dir, "schema.json"), JSON.stringify({ made: new Date().toISOString(), kind, counts, tables: schema }, null, 1));
  writeFileSync(join(dir, "DONE"), new Date().toISOString());
  let bytes = 0; for (const f of readdirSync(dir)) bytes += statSync(join(dir, f)).size;
  prune(root, kind);
  let uploaded = "not uploaded (no S3_* settings)";
  const bucket = s3();
  if (bucket) {
    try { for (const f of readdirSync(dir)) await bucket.write(`river-watch/${name}/${f}`, Bun.file(join(dir, f))); uploaded = `uploaded to ${env.S3_BUCKET}/river-watch/${name}`; }
    catch (e) { uploaded = `upload failed: ${e}`; }
  }
  return `${name}: ${list.length} tables, ${Object.values(counts).reduce((a, b) => a + b, 0)} rows, ${(bytes / 1e6).toFixed(1)} MB; ${uploaded}`;
}

if (import.meta.main) { console.log(await backup()); await sql.close(); }
