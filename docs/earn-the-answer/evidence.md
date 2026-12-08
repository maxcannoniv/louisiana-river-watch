# Evidence Map

Traceable sources, verified claims and unique data wedges referenced by `opportunity-map.md`. Keep `E#` and `U#` stable.

**Last updated:** 2026-12-08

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
