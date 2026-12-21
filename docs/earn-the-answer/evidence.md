# Evidence Map

Traceable sources, verified claims and unique data wedges referenced by `opportunity-map.md`. Keep `E#` and `U#` stable.

**Last updated:** 2026-12-21 (U5–U9 added in the second 1.1 run; full scouting is Step 1.3)

## Readiness Labels
- **Ready:** source inspected; claim verified within stated scope.
- **Needs verification:** candidate source found; a fact, conflict or permission is open.
- **Needs collection:** the record or test has not been obtained.

## Evidence Index

| ID | Decision / topic | Source (`E#` / `U#`) | Readiness | Recheck trigger |
| --- | --- | --- | --- | --- |
| D1 | Dow Hahnville 1,4-dioxane | E1, E2, E4 | Ready | next TRI release |
| D2–D7 | Records by place, chemical, facility | E1, E2, E3, E6 | Ready | daily collector |
| D8 | River-fed drinking water systems | U1 | Needs collection | yearly CCR cycle (July) |
| D9, D11 | LDEQ document listings per facility | U2 | Ready | daily collector |
| D10 | LDEQ monthly enforcement list | U3 | Needs verification | monthly PDF |
| D13 | Downloadable records | U4 | Ready | daily collector |
| D9, D17 | LDEQ incident report contents | U5 | Needs collection | daily collector |
| D19, D20 | Dated archive and change log | U6 | Ready | daily collector |
| D11, D16 | Proposed projects and hearings | U7 | Needs collection | weekly public notices |
| D15 | Small water system violations | U8 | Needs collection | quarterly SDWIS |
| D18 | Fish and swim advisories | U9 | Needs collection | LDEQ/LDH list updates |
| D21 | Plant accident history | U10 | Needs collection | RMP 5-year resubmissions |

---

## Shared Sources

### E1 · EPA Toxics Release Inventory (TRI)
- **Source tier:** primary (facility-submitted, compiled by EPA)
- **URL(s):** TRI Basic Data Files (data.epa.gov); Envirofacts forms; in DB `tri_releases`
- **Inspected:** 2026-12-08 (live Dow page and 2024 record checked in browser; figures were fact-checked against Envirofacts the same day)
- **What it shows:** annual reported pounds by facility, chemical and medium (air, water)
- **Limits:** not measurements; year-to-year changes can reflect production, estimation or reporting
- **Recheck:** each TRI data release

### E2 · EPA ECHO enforcement and compliance
- **Source tier:** primary
- **URL(s):** echo.epa.gov DFR; in DB `echo_actions`, inspections, DMR
- **Inspected:** 2026-12-08
- **What it shows:** dates, statutes, lead agency, penalty listed; not what each action concerns
- **Limits:** a listing is an agency step, not a finding of violation
- **Recheck:** daily collector

### E3 · National Response Center reports
- **Source tier:** primary record of an initial, unverified report
- **URL(s):** nrc.uscg.mil annual spreadsheets; in DB `nrc_incidents`, `nrc_materials`
- **Inspected:** 2026-12-08 (live record page /records/nrc/1335306-…-2022-05-06)
- **Limits:** caller's account; free text withheld (personal names)

### E4 · LDEQ EDMS document listings
- **Source tier:** primary (agency document index)
- **URL(s):** edms.deq.louisiana.gov; in DB `edms_ais` (42,487 AIs), `edms_documents` (~473k listings, Dec 2021–Dec 2026)
- **What it shows:** document date, type, AI number, title; links to PDFs
- **Limits:** listing ≠ content; staff names in metadata must never be published (collector does not store them)

### E5 · LDEQ monthly Enforcement Actions PDFs
- **Source tier:** primary
- **URL(s):** https://www.deq.louisiana.gov/assets/docs/About_LDEQ/Enforcement_Actions/2026/July2026.pdf (and one file per month back to at least 2019)
- **Inspected:** 2026-12-08 (July 2026 file read)
- **What it shows:** per action: parish, action number, AI ID, AI name, responsible entity, issued date, type code, penalty amount (often blank); 30 rows in July 2026. Plain text, extractable.
- **Limits:** includes a staff "Writer" column, which must be dropped; some action numbers repeat across rows (multiple entities)

### E6 · Chemical background (ATSDR ToxFAQs, EPA IRIS)
- **Source tier:** primary agency background
- **Limits:** hazard classification is about the chemical, not exposure from any release; always paired with that sentence

---

## Unique Source & Original Data Wedges (Citation Moats)

| Wedge ID | Proposed source / dataset / tool | Unlocks `D#` | Where raw data lives | Feasibility / effort |
| --- | --- | --- | --- | --- |
| U1 | River-fed public water systems, with links to each one's own test reports | D8 | EPA SDWIS / LDH (CCRs, Water Grade) | med |
| U2 | LDEQ document listings per facility (incidents, permits, enforcement) | D5, D9, D11 | `edms_documents` (already in DB) | low |
| U3 | LDEQ monthly enforcement actions as a searchable table | D10, D5 | LDEQ monthly PDFs (E5) | med |
| U4 | CSV download per facility / parish / chemical | D13, D1–D4 | DB | low |
| U5 | What each LDEQ incident report says, linked to its NRC call | D9, D17 | EDMS PDFs | med–high |
| U6 | Dated archive: every record as it stood each day, with a change log | D19, D20 | collector runs + backups | low |
| U7 | Proposed-project tracker: permits, CO2 wells, hearing dates | D11, D16 | LDEQ notices, LDENR, EDMS | med |
| U8 | Per-system drinking-water violation history | D15 | ECHO SDWA, SDWIS | low–med |
| U9 | Fish and swim advisories as a table by water body | D18 | LDEQ/LDH advisory PDFs | med |
| U10 | RMP accident history and covered chemicals per plant | D21 | EPA RMP data; EDGI archive | med |

### U1 · River-fed drinking water systems
- **Why competitors don't have it:** utilities publish their own reports; nobody lists which systems draw from the river within these 11 parishes next to the release records
- **Candidate primary records:** EPA SDWIS (system, parish, source type "surface water"), LDH Consumer Confidence Reports and Water Grade pages, SWBNO / Jefferson Parish utility pages. LDEQ's Mississippi River SWAP PDF checked 2026-12-08 is a blank template (no system list).
- **User artifact:** a table: system, parish, source (as the agency lists it), link to its latest CCR. No safety statements.
- **Smallest validation step:** pull SDWIS systems for the 11 parishes with primary source = surface water; confirm against 2 utility pages (<30 min from Railway or owner's browser)

### U2 · LDEQ document listings per facility
- **Why competitors don't have it:** EDMS search is hard to use and not crawlable; nobody joins it to TRI/ECHO facilities
- **Candidate primary records:** `edms_documents` + `edms_echo_links` (joins by permit ID)
- **User artifact:** "LDEQ documents" section on each facility page (type, date, title, link to PDF); /permits list of public notices
- **Smallest validation step:** count documents joined to the 183 sitemap facilities; spot-check 5 against EDMS

### U3 · LDEQ monthly enforcement table
- **Why competitors don't have it:** published only as monthly PDFs
- **User artifact:** /ldeq-enforcement table by month and parish, linked to facility pages by AI ID; Writer column dropped
- **Smallest validation step:** parse 3 months; confirm row counts and that AI IDs match `edms_ais`

### U4 · Downloadable records
- **Why competitors don't have it:** EPA files are state-wide and raw; no per-facility cut with ECHO + NRC + EDMS joined
- **User artifact:** "Download these records (CSV)" link and `Dataset.distribution` JSON-LD
- **Smallest validation step:** export one facility; open in a spreadsheet

### U5 · What LDEQ incident reports say
- **Why competitors don't have it:** EDMS holds scanned PDFs with no search by content. Template sites (recallcheck.net, tapwaterdata.com) copy only EPA's structured tables. Reading and indexing the PDFs takes work a one-off scrape will not do.
- **Candidate primary records:** EDMS "Incident" documents already listed in `edms_documents`; the NRC report for the same date and site.
- **User artifact to ship:** per incident: date, what the company reported (as written), units, link to the PDF and the NRC call.
- **Smallest validation step:** open 5 incident PDFs; check whether text is extractable or needs OCR, and whether they name people (they may; redact).

### U6 · Dated archive and change log
- **Why competitors don't have it:** EPA revises TRI and ECHO rows and sometimes removes whole tools (EJScreen, 2025). Nobody else keeps what a record said on each date. Every day the collector runs, this gap widens and cannot be backfilled by a newcomer.
- **Candidate primary records:** collector upserts + `src/backup.ts` daily/weekly copies.
- **User artifact to ship:** "changed on <date>" notes on hubs, a public change log, alerts (D20), and dated citations for AI tools (D19).
- **Smallest validation step:** diff two weekly backups for one table; count changed rows.

### U7 · Proposed-project tracker
- **Why competitors don't have it:** notices are split across LDEQ public notices, EDMS, LDENR (Class VI CO2 wells) and news; none join them to the existing plant next door.
- **Candidate primary records:** deq.louisiana.gov/public-notices, EDMS permit and public-notice listings (in DB), LDENR Class VI application list.
- **User artifact to ship:** list by parish: project, applicant, permit type, comment deadline, hearing date, link to the notice.
- **Smallest validation step:** take 10 current LDEQ notices; confirm each has a parish, deadline and matching EDMS listing.

### U8 · Small water system violation history
- **Why competitors don't have it:** tapwaterdata.com and EWG show system summaries; the per-notice history with dates, as EPA lists it, sits in ECHO. The site already holds it (records that drew 13 clicks in 28 days).
- **Candidate primary records:** ECHO SDWA actions already loaded; SDWIS system inventory (population, source type).
- **User artifact to ship:** one hub per system: who it serves, every listed notice and violation by date, link to LDH and the system.
- **Smallest validation step:** count Louisiana systems with at least one listed action since 2016.

### U9 · Fish and swim advisories by water body
- **Why competitors don't have it:** published as a PDF table (LDEQ list dated 2025-06-13) and an LDH page; not searchable by water body.
- **User artifact to ship:** table by water body and parish: advisory type, species, who should limit, issue date, link to the agency text.
- **Smallest validation step:** parse the June 2025 PDF; check row count against LDH's list.

### U10 · RMP accident history per plant
- **Why competitors don't have it:** EPA's RMP data is hard to get (some of it only in reading rooms); EDGI archives it but does not join it to TRI, ECHO, NRC or LDEQ records.
- **Candidate primary records:** RMP facility records (5-year accident history, covered chemicals, NAICS) via EDGI's archive or an EPA FOIA'd extract.
- **User artifact to ship:** a facility hub section: accidents by date as listed, chemicals involved, reported injuries/evacuations as listed, link to the source.
- **Smallest validation step:** match 10 Louisiana TRI plants to RMP IDs; confirm which fields are public and how current the archive is.

---

## Decision Claims

### D1 · How much did the Hahnville plant report?
- **Source & readiness:** E1 · Ready
- **Plain claim:** Union Carbide reported 87,575 lb of 1,4-dioxane released at St. Charles Operations in 2024 (61,924 lb to air, 25,651 lb to water), the largest it has reported since 1993.
- **Single caveat:** company-reported TRI figures, not concentrations or exposure.
- **Best form & destination:** existing page (already published)

### D8 · Does my tap water come from the river below these plants?
- **Source & readiness:** U1 · Needs collection
- **Plain claim (draft, not publishable yet):** "These public water systems in the river parishes list the Mississippi River as a source. Each system's own yearly water-quality report is linked."
- **Single caveat:** the site does not test water; links go to the systems' own reports.
- **Next action & owner:** SDWIS pull · agent; wording review · Max

### D9 · What did LDEQ receive about an incident?
- **Source & readiness:** E4 / U2 · Ready
- **Plain claim:** "LDEQ's document system lists these documents for this facility," with type, date and title as listed.
- **Single caveat:** listing only; the site has not read each document.
- **Best form:** section on facility page
