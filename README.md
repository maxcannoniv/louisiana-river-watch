# Louisiana River Watch

Public-records collector and website for louisianariverwatch.com.

## Collector
`src/collector.ts` runs on Bun and loads government records into Postgres (`DATABASE_URL`). Every load is an idempotent upsert, so it can run on a schedule.

| Source | What | Where from |
|---|---|---|
| EPA TRI | Annual company-reported releases, per facility and chemical (all of Louisiana) | TRI Basic Data Files, data.epa.gov |
| EPA ECHO | Facilities, notices and formal enforcement actions (covered parishes) | ECHO Exporter bulk file (facilities); echodata.epa.gov DFR REST service (actions) |
| NRC | Initial spill/release caller reports (all of Louisiana) | nrc.uscg.mil annual spreadsheets |
| LDEQ EDMS | Agency interests (sites) and public document listings: permits, incident reports, enforcement, correspondence (covered parishes) | JSON search used by edms.deq.louisiana.gov |

Environment variables: `SOURCES` (default `tri,echo,nrc`; also `edms`, `report`), `EDMS_START` (first document date for a backfill, e.g. `2021-12-01`) or `EDMS_DAYS` (rolling window, default 45), `TRI_YEARS` (e.g. `2020-2026`; years EPA has not published yet are skipped), `NRC_YEARS` (e.g. `2021-2026`), `ECHO_PARISHES` (comma list), `ECHO_DFR_MAX` (enforcement reports fetched per run, default 800), `ECHO_DFR_REFRESH_DAYS` (default 30).

### Tables and views
- `tri_releases`, `echo_facilities`, `echo_actions`, `nrc_incidents`, `nrc_materials`: one row per source record, with the original fields in `raw`.
- `ts_tri_facility_chem_year`, `ts_tri_parish_chem_year`, `ts_tri_area_chem_year`, `ts_nrc_parish_month`, `ts_echo_parish_year`: time series for charts.
- `flags_tri_yoy`: year-over-year jumps worth a human look (not conclusions).
- `feed`: one row per record across sources, for the site's feed.
- `edms_ais`, `edms_documents`: LDEQ sites and their public document listings (links to the PDFs; staff names are not stored). `edms_echo_links` joins EDMS sites to ECHO facilities by shared permit IDs.
- `parish_unmatched`: county strings that could not be mapped to a parish, for cleanup.

Parish names are normalized to the 64 Louisiana parishes (`normParish`).

### Coverage (`src/scope.ts`)
`src/scope.ts` is the one list of covered parishes: all 64 Louisiana parishes since Dec 2026. They are grouped into internal areas: the Mississippi River parishes (13), the Lake Charles area, Houma-Thibodaux, Alexandria, Monroe, Shreveport-Bossier City, the northeast delta, and the rest of the state. The groups are used for wording only and are never shown as sections. Once all 64 are listed, `STATEWIDE` is true, and site copy says "across Louisiana" instead of naming areas, without the "not covered yet" shading. The collector writes it to `scope_parishes` (with `area` and `added_at`) on every run and drops parishes no longer listed; the site reads it for wording and totals. The site draws one map of Louisiana with every parish; parishes not in scope.ts are shaded "not covered yet".

To add a parish: add it to an area in `scope.ts`, run `bun scripts/geodata.ts` (see the script header for the three boundary files) to redraw the state map (only needed if outlines or rivers change; adding a parish to scope.ts unshades it automatically), and deploy. No manual backfill is needed:
- TRI and NRC already load all of Louisiana, so the new parish's history shows at once.
- ECHO reads every covered parish from the ECHO Exporter file on each daily run. Enforcement actions come from one of two sources per facility. Facilities that already had actions from ECHO's per-facility report (DFR) keep that source and are refreshed when their Exporter counts change, within `ECHO_DFR_MINUTES` a run, since EPA throttles DFR to about one request a minute. Every other facility, including all newly covered ones, gets its actions weekly from EPA's bulk files (`echo_bulk`): ICIS-Air and NPDES formal and informal actions, and RCRA enforcements, since `BASELINE_DATE`. Bulk rows have IDs starting `bulk:`.
- LDEQ EDMS: a parish not yet in `edms_backfilled` triggers one statewide document walk from `BASELINE_DATE` (about 20 minutes as of Dec 2026); later runs go back to the 45-day window.
- ECHO inspections and DMR values (weekly) run again on the next daily run when a parish was added after their last success.

## Editorial rule built into the data
Records are stored as the source states them. Labels such as "company-reported" (TRI) and "initial caller report, unverified" (NRC) travel with each record into the feed.

## Backups
Railway does not back up or support this Postgres (it sleeps between runs). The collector makes its own copies at the end of every run (`src/backup.ts`): the tables that cannot be downloaded again (contact messages, run history, coverage bookkeeping) daily, and every table weekly. Each backup is a folder of gzipped JSON lines plus `schema.json`, written to `BACKUP_DIR` (a volume on the collector; 14 daily and 6 weekly kept) and also uploaded to an S3-compatible bucket such as Cloudflare R2 when `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` are set.
Restore into a database: `DATABASE_URL=... bun src/restore.ts <backup folder>` (only fills empty tables; `--replace` empties each table first).

## Local check
`DATABASE_URL=postgres://... bun run smoke`

## Site
`src/site/server.ts` is the website: a Bun server that renders plain HTML. Run with `DATABASE_URL=... bun run site`.

Data file: pages never query Postgres. At startup, and when the collector finishes, the site copies what it shows into a local SQLite file (`src/site/snapshot.ts`), and `src/site/db.ts` reads only that file. Results are cached until the next copy. Postgres keeps the full archive (raw API payloads, every LDEQ document listing) and is only touched by the collector, the copy, and the contact form, so it can sleep in between (Railway Serverless).
- The copy leaves out raw payloads and LDEQ document kinds the site does not list, and keeps reference numbers instead of LDEQ descriptions (they can name people).
- Collector -> site notice: the collector POSTs `SITE_REFRESH_URL` (e.g. `http://site.railway.internal:8080/internal/refresh`) with `Authorization: Bearer $REFRESH_TOKEN`; set the same `REFRESH_TOKEN` on both services. Without it the site still re-copies when its file is over 26 hours old.
- `DATA_PATH` sets where the file lives (default `/tmp/site-data.sqlite`; a volume path keeps it across deploys). Until the first copy finishes, pages return 503 and `/healthz` fails, so Railway keeps the old deploy live.
- Build a file by hand: `DATABASE_URL=... bun src/site/snapshot.ts out.sqlite`.

- `/` plain-language home for general readers (Max's UX spec, 2026-12-16): a two-line hero with a ZIP lookup, three basics cards (big number, bars, one-line label, source badge), the map with both layers toggleable, an "In the news" card (now the Dow 1,4-dioxane story), and one tabbed explorer (Releases, Incidents, Enforcement, Inspections) instead of the wall of charts. Each source's caveat lives once, in its `ⓘ` badge (`src/site/homeviz.ts`). `/numbers` keeps every measure, the trio charts and the largest reported changes. `/reports` lists the hand-checked records pages (the "Reports" menu item).
- `/records` feed of records across sources, newest first, with filters for source, parish, year, water and a text search.
- `/records/{tri|echo|nrc}/{id}-{slug}` one page per record: headline, summary built only from the record's fields, key facts, source links, related records, and what the record does not show.
- `/parishes/{slug}` per-parish yearly counts and that parish's feed. `/about` explains sources and labels.
- Search engines are blocked (`noindex`, `robots.txt` disallow) unless `INDEXING=on`. Then `/sitemap.xml` is served too. `SITE_URL` sets canonical URLs.
- Topic pages (`src/site/topics.ts`): `/dow-hahnville-1-4-dioxane` (Union Carbide St. Charles Operations 1,4-dioxane records, hand-checked figures and a dated timeline) and `/1-4-dioxane-louisiana-river-parishes` (all 1,4-dioxane TRI reporters in scope, computed from the database).
- `INDEXING=topics` makes only the topic pages and the 2024 Union Carbide 1,4-dioxane TRI record indexable (robots.txt allows just those, sitemap lists just those); everything else stays noindex. `INDEXNOW_KEY` serves the IndexNow key file; `bun src/site/indexnow.ts` pings Bing/IndexNow for the topic pages.
- `CF_BEACON_TOKEN` (optional) adds the cookie-free Cloudflare Web Analytics beacon to every page and switches the About privacy line to say so. Unset = no analytics.
- `ANALYTICS_EXCLUDE_IPS` (optional) comma-separated IPs whose page views leave out the beacon (read from `CF-Connecting-IP`). An entry ending in `.` or `:` is a prefix, e.g. an IPv6 /64. Browsers can also opt out with `?notrack=1` (undo with `?notrack=0`).
- NRC free-text descriptions are never shown (they can hold personal names).

Filter pages (`src/site/filters.ts`): `/filters` guide, `/1-4-dioxane-water-filters`, and a "Home water and air filters" section on each chemical page, fed by the checked `ROWS` table (keyed by CAS). Add a chemical only after its claims are confirmed in the fact-check sheet; update `CHECKED` on each quarterly recheck.

Local check with sample data: run the smoke test, then `psql -f test/site-seed.sql`, then `bun run site`.
