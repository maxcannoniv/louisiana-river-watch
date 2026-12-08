# Louisiana River Watch

Public-records collector (and, later, the site) for louisianariverwatch.org.

## Collector
`src/collector.ts` runs on Bun and loads government records into Postgres (`DATABASE_URL`). Every load is an idempotent upsert, so it can run on a schedule.

| Source | What | Where from |
|---|---|---|
| EPA TRI | Annual company-reported releases, per facility and chemical (all of Louisiana) | TRI Basic Data Files, data.epa.gov |
| EPA ECHO | Facilities, notices and formal enforcement actions (river parishes) | echodata.epa.gov REST services |
| NRC | Initial spill/release caller reports (all of Louisiana) | nrc.uscg.mil annual spreadsheets |
| LDEQ EDMS | Agency interests (sites) and public document listings: permits, incident reports, enforcement, correspondence (river parishes) | JSON search used by edms.deq.louisiana.gov |

Environment variables: `SOURCES` (default `tri,echo,nrc`; also `edms`, `report`), `EDMS_START` (first document date for a backfill, e.g. `2021-12-01`) or `EDMS_DAYS` (rolling window, default 45), `TRI_YEARS` (e.g. `2020-2026`; years EPA has not published yet are skipped), `NRC_YEARS` (e.g. `2021-2026`), `ECHO_PARISHES` (comma list).

### Tables and views
- `tri_releases`, `echo_facilities`, `echo_actions`, `nrc_incidents`, `nrc_materials`: one row per source record, with the original fields in `raw`.
- `ts_tri_facility_chem_year`, `ts_tri_parish_chem_year`, `ts_tri_area_chem_year`, `ts_nrc_parish_month`, `ts_echo_parish_year`: time series for charts.
- `flags_tri_yoy`: year-over-year jumps worth a human look (not conclusions).
- `feed`: one row per record across sources, for the site's feed.
- `edms_ais`, `edms_documents`: LDEQ sites and their public document listings (links to the PDFs; staff names are not stored). `edms_echo_links` joins EDMS sites to ECHO facilities by shared permit IDs.
- `parish_unmatched`: county strings that could not be mapped to a parish, for cleanup.

Parish names are normalized to the 64 Louisiana parishes (`normParish`). The river-parish scope is in `scope_parishes`.

## Editorial rule built into the data
Records are stored as the source states them. Labels such as "company-reported" (TRI) and "initial caller report, unverified" (NRC) travel with each record into the feed.

## Local check
`DATABASE_URL=postgres://... bun run smoke`
