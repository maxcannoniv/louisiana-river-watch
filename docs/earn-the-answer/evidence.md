# Evidence Map

Traceable sources, verified claims and unique data wedges referenced by `opportunity-map.md`. Keep `E#` and `U#` stable.

**Last updated:** 2026-12-21 (Step 1.3, second run: E7–E11 added; U7–U10 sources checked; moat ranking below)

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
| D9, D17 | LDEQ incident report contents | U5 | Needs verification | daily collector |
| D19, D20 | Dated archive and change log | U6 | Needs collection | daily collector |
| D11, D16 | Proposed projects and hearings | U7, E8 | Ready | DCE status PDF updates |
| D15 | Small water system violations | U8, E7 | Ready | yearly Water Grade (spring) |
| D18 | Fish and swim advisories | U9, E9 | Ready | LDEQ list revisions |
| D21 | Plant accident history | U10, E10 | Needs verification | RMP 5-year resubmissions |
| D1, D8 | Dow 1,4-dioxane tap-water testing | E11 | Needs verification | when results are published |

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

### E7 · LDH Water Grade and Consumer Confidence Reports
- **Source tier:** primary (Louisiana Department of Health)
- **URL(s):** https://www.ldh.la.gov/assets/oph/Center-EH/drinkingwater/Watergrade/WaterGrade-2025/2025_GradeListing_byParish.pdf ; per system `.../WaterGrade-2025/<Parish>/<PWSID>_WaterGrade_2025.pdf` ; CCRs `.../engineering/CCR/<year>/<Parish>/<PWSID>.docx` (e.g. Bossier/LA1015024, 2020–2025)
- **Inspected:** 2026-12-21 (grade listing read; CCR URLs located by search, not opened)
- **What it shows:** ~909 community systems statewide with parish, PWSID, score and grade A–F. Southgate MHP Water System (LA1015024, Bossier) scored 44, grade F, in 2025.
- **Limits:** a grade is LDH's composite score, not a health finding; no population column; the score is printed run together with a row number in the PDF text.
- **Recheck:** each yearly grade release (spring) and CCR cycle (July)

### E8 · Louisiana Class VI (CO2 injection) permit status
- **Source tier:** primary (Louisiana Dept. of Conservation and Energy)
- **URL(s):** https://www.dce.louisiana.gov/assets/OPC-ClassVI/Louisiana-Class-VI-Permit-Status.pdf ; hearing notices e.g. https://www.denr.louisiana.gov/assets/OC/ClassVI/Public_Hearings/Public_Notice_River_Parish_RPN-1-INJ.pdf
- **Inspected:** 2026-12-21 (status PDF "Last Updated 5/7/2026")
- **What it shows:** 33 projects: operator, project, parish, wells, EPA and state review dates, draft/final permit documents, final decision. Two final decisions (Hackberry 2025-09-05; River Parish RPN 1 2026-05-07); two withdrawn.
- **Limits:** status is as of its last update (7 months old on inspection); some date cells are hard to map from extracted text.
- **Recheck:** monthly; whenever DCE posts a new status PDF or hearing notice

### E9 · LDEQ fish consumption and swimming advisory list
- **Source tier:** primary (LDEQ with LDH)
- **URL(s):** https://www.deq.louisiana.gov/assets/docs/Water/Fish_Swim_Advisories/AdvisoryListFinal6.13.25.pdf
- **Inspected:** 2026-12-21
- **What it shows:** ~59 advisories (~51 mercury, ~8 PCBs/dioxins/furans): water body with segment ID and parish, pollutant, advisory type, recommendation, area, issue and revision dates. Text is extractable.
- **Limits:** dated 2025-06-13; table layout is lost in extraction.
- **Recheck:** on each list revision

### E10 · EDGI archive of EPA Risk Management Plans
- **Source tier:** reputable-secondary (archive of an EPA primary dataset)
- **URL(s):** https://rmp.envirodatagov.org/ (Datasette; JSON per table); source repo github.com/edgi-govdata-archiving/epa-risk-management-plans
- **Inspected:** 2026-12-21 (Plaquemine facility 100000183954)
- **What it shows:** facility, address, receipt date, links to accident-history, chemicals and NAICS rows; JSON export.
- **Limits:** the inspected record's latest receipt date is Sept 2008, so currency is unclear; license not stated on the page. Offsite-consequence (worst-case) data is restricted and must never be published.
- **Recheck:** before building; compare 10 Louisiana plants against EPA's current RMP data

### E11 · Dow 1,4-dioxane tap-water testing (news, Dec 2026)
- **Source tier:** reputable-secondary (news) for background only
- **URL(s):** https://lailluminator.com/2026/12/09/dow-water-toxin/ ; https://www.wafb.com/2026/12/09/yale-expert-conduct-tests-louisiana-after-dows-release-suspected-carcinogen/
- **Inspected:** 2026-12-21
- **What it shows:** St. Charles Parish President directed the parish Waterworks to run independent third-party testing for 1,4-dioxane at Dow's expense; LDH says it is working with LDEQ and local systems to test; Louisiana has no drinking-water standard for 1,4-dioxane; a Yale researcher plans to visit in January.
- **Limits:** no utilities, dates or publication place named. Results, when published by the parish or LDH, are the primary source; until then the site states only who said they would test.
- **Recheck:** weekly until results are published

---

## Unique Source & Original Data Wedges (Citation Moats)

| Wedge ID | Proposed source / dataset / tool | Unlocks `D#` | Where raw data lives | Feasibility / effort |
| --- | --- | --- | --- | --- |
| U1 | River-fed public water systems, with links to each one's own test reports | D8 | EPA SDWIS / LDH (CCRs, Water Grade) | med |
| U2 | LDEQ document listings per facility (incidents, permits, enforcement) | D5, D9, D11 | `edms_documents` (already in DB) | low |
| U3 | LDEQ monthly enforcement actions as a searchable table | D10, D5 | LDEQ monthly PDFs (E5) | med |
| U4 | CSV download per facility / parish / chemical | D13, D1–D4 | DB | low |
| U5 | What each LDEQ incident report says, linked to its NRC call | D9, D17 | EDMS documents (viewer) | med–high |
| U6 | Dated archive: every record as it stood each day, with a change log | D19, D20 | collector runs + backups (R2 off-site since 2026-12-21) | low |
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
- **Status 2026-12-21:** `Needs verification`. Documents open in EDMS's web viewer (`edms.deq.louisiana.gov/app/doc/view?doc=<id>`), which could not be read from here; check 5 in the owner's browser.

### U6 · Dated archive and change log
- **Why competitors don't have it:** EPA revises TRI and ECHO rows and sometimes removes whole tools (EJScreen, 2025). Nobody else keeps what a record said on each date. Every day the collector runs, this gap widens and cannot be backfilled by a newcomer.
- **Candidate primary records:** collector upserts + `src/backup.ts` daily/weekly copies.
- **User artifact to ship:** "changed on <date>" notes on hubs, a public change log, alerts (D20), and dated citations for AI tools (D19).
- **Smallest validation step:** diff two weekly backups for one table; count changed rows.
- **Status 2026-12-21:** `Needs collection`. `src/backup.ts` keeps only 14 daily and 6 weekly copies (`KEEP`), so history older than ~6 weeks is deleted. The wedge starts only once weekly copies are kept for good (in R2 that costs cents a month).

### U7 · Proposed-project tracker
- **Why competitors don't have it:** notices are split across LDEQ public notices, EDMS, LDENR (Class VI CO2 wells) and news; none join them to the existing plant next door.
- **Candidate primary records:** deq.louisiana.gov/public-notices, EDMS permit and public-notice listings (in DB), LDENR Class VI application list.
- **User artifact to ship:** list by parish: project, applicant, permit type, comment deadline, hearing date, link to the notice.
- **Smallest validation step:** take 10 current LDEQ notices; confirm each has a parish, deadline and matching EDMS listing.
- **Status 2026-12-21:** `Ready` for CO2 wells: E8 lists 33 projects by parish with review dates. LDEQ air/water permit notices still need the 10-notice check.

### U8 · Small water system violation history
- **Why competitors don't have it:** tapwaterdata.com and EWG show system summaries; the per-notice history with dates, as EPA lists it, sits in ECHO. The site already holds it (records that drew 13 clicks in 28 days).
- **Candidate primary records:** ECHO SDWA actions already loaded; SDWIS system inventory (population, source type).
- **User artifact to ship:** one hub per system: who it serves, every listed notice and violation by date, link to LDH and the system.
- **Smallest validation step:** count Louisiana systems with at least one listed action since 2016.
- **Status 2026-12-21:** `Ready`. E7 gives a grade for ~909 systems and per-system CCR and Water Grade links by PWSID. The system that drew the most clicks (Southgate MHP) scored F in 2025.

### U9 · Fish and swim advisories by water body
- **Why competitors don't have it:** published as a PDF table (LDEQ list dated 2025-06-13) and an LDH page; not searchable by water body.
- **User artifact to ship:** table by water body and parish: advisory type, species, who should limit, issue date, link to the agency text.
- **Smallest validation step:** parse the June 2025 PDF; check row count against LDH's list.
- **Status 2026-12-21:** `Ready`. E9 read: ~59 advisories, text extractable.

### U10 · RMP accident history per plant
- **Why competitors don't have it:** EPA's RMP data is hard to get (some of it only in reading rooms); EDGI archives it but does not join it to TRI, ECHO, NRC or LDEQ records.
- **Candidate primary records:** RMP facility records (5-year accident history, covered chemicals, NAICS) via EDGI's archive or an EPA FOIA'd extract.
- **User artifact to ship:** a facility hub section: accidents by date as listed, chemicals involved, reported injuries/evacuations as listed, link to the source.
- **Smallest validation step:** match 10 Louisiana TRI plants to RMP IDs; confirm which fields are public and how current the archive is.
- **Status 2026-12-21:** `Needs verification`. E10 is reachable with JSON export, but the record checked was last received in 2008.

## Moat ranking (answers "what stops anyone scraping the same EPA data?")

Federal tables (TRI, ECHO, NRC) are the commodity layer: recallcheck.net, tapwaterdata.com and AI-targeted sites (e.g. api.ai-analytics.org) already template them, and Google demoted River Watch's own templated record pages on Dec 18. Ranked by how hard a newcomer finds them to copy:

1. **U6 dated archive.** Time can't be scraped after the fact. Needs a retention change first (see U6).
2. **U5 LDEQ incident report contents.** Takes reading documents, not copying tables.
3. **Owned audience: D20 alerts, plus the Facebook page and Reddit.** Survives Google updates.
4. **Joins across agencies: EDMS ↔ ECHO ↔ TRI ↔ NRC ↔ LDH grade ↔ Class VI.** Each source is public; the join and its upkeep are the work. U7, U8 and U10 are instances.
5. **Hand-checked reports like the Dow page.** The only pages with steady clicks; slow to copy because each figure is checked.

Single public PDFs turned into tables (U3, U9) are useful but easy to copy; build them for users, not as a moat.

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

### D15 · Is my small water system in violation?
- **Source & readiness:** E7, E2 · `Ready`
- **Plain claim:** "In 2025 the Louisiana Department of Health graded Southgate MHP Water System (Bossier Parish, LA1015024) an F, with 44 points." Pattern for every system: grade + score + year + link to LDH's own grade sheet and CCR, then the EPA-listed notices by date.
- **Single caveat / limits:** a grade is LDH's composite score, not a statement that the water is unsafe.
- **Best form & destination:** one indexable hub per water system (2.1 decides the URL); parish hubs link to it.
- **Next action & owner:** load the grade listing (~909 rows) into the collector · Claude

### D16 · What new plant or CO2 well is proposed near me?
- **Source & readiness:** E8 · `Ready` (status as of 2026-05-07)
- **Plain claim:** "Louisiana's Class VI status list (updated May 7, 2026) shows 33 carbon-dioxide injection projects; two have a final permit decision and two were withdrawn."
- **Single caveat / limits:** the list is updated irregularly; always show its date.
- **Best form & destination:** table by parish with each project's dates and documents, linked from parish hubs.
- **Next action & owner:** parse the PDF monthly; check LDEQ permit notices (U7) · Claude

### D18 · Can I eat the fish / swim here?
- **Source & readiness:** E9 · `Ready`
- **Plain claim:** "LDEQ and LDH list about 59 fish-consumption advisories in Louisiana (list dated June 13, 2025), most for mercury." Per row: water body, parish, who should limit which fish, issue date.
- **Single caveat / limits:** advisories are the agencies' wording; never link them to a nearby plant.
- **Best form & destination:** table by water body and parish; parish hubs show their rows.
- **Next action & owner:** parse the PDF · Claude

### D21 · Has this plant had chemical accidents?
- **Source & readiness:** E10 · `Needs verification`
- **Plain claim (pending):** "In its Risk Management Plan, <plant> listed <n> accidents in the five years before <date>."
- **Single caveat / limits:** archive currency unknown; publish only fields EPA makes public.
- **Next action & owner:** compare 10 plants in EDGI vs EPA's current RMP data · Claude

### D8 · Is anyone testing tap water for 1,4-dioxane after the Dow release?
- **Source & readiness:** E11 · `Needs verification` (news only)
- **Plain claim:** "St. Charles Parish said on Dec 9, 2026 that it would run independent tests for 1,4-dioxane at Dow's expense, and LDH said it is testing parish systems with LDEQ. No results had been published as of Dec 21."
- **Single caveat / limits:** Louisiana has no drinking-water standard for 1,4-dioxane.
- **Best form & destination:** a dated timeline entry on the Dow page now; a results table when the parish or LDH publishes.
- **Next action & owner:** owner OKs the timeline wording; Claude checks weekly for results
