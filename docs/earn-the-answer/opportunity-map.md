# Opportunity Map

Canonical decision spine for Earn the Answer. Keep Decision IDs stable. Never delete a row; mark retired decisions `retired` with date and reason.

**Last updated:** 2026-12-08 · **Current stage:** 3.2A (first release prepared)

All demand figures are `unknown`: no keyword, AI-volume or Search Console data was available on 2026-12-08. Query wording below is hypothesis.

## Decision Index

| ID | User decision | Demand signal | Coverage / Route | Evidence & readiness | Destination & status |
| --- | --- | --- | --- | --- | --- |
| D1 | Dow Hahnville 1,4-dioxane: how much? | news spike | complete / discovery | E1 · Ready | /dow-hahnville-1-4-dioxane · existing |
| D2 | What's reported near my ZIP? | unknown | partial / usability | E1–E3 · Ready | /near · live |
| D3 | What's reported in my parish? | unknown | complete / none | E1–E3 · Ready | /parishes/{slug} · live |
| D4 | Who releases chemical X here? | unknown | partial / evidence | E1, E6 · Ready | /chemicals/{slug} · live |
| D5 | Has facility X faced enforcement? | unknown | partial / evidence | E2, E4 · Ready | /facilities/{id} · live |
| D6 | What did NRC report on a date? | unknown | partial / discovery | E3 · Ready | /records/nrc/{id} · W1 ready |
| D7 | What do TRI/ECHO/NRC terms mean? | unknown | complete / none | E1–E3 · Ready | /glossary · live |
| D8 | Does my tap water come from the river below these plants? | news-driven (hyp.) | missing / evidence | U1 · Needs collection | new /drinking-water · proposed |
| D9 | What did LDEQ get told about a plant incident? | unknown | missing / evidence | U2 · Ready | facility "LDEQ documents" · proposed |
| D10 | What enforcement did LDEQ issue this month? | unknown | missing / evidence | U3 · Needs verification | new /ldeq-enforcement · proposed |
| D11 | What's being permitted near me, and when can I comment? | unknown | missing / evidence | U2 · Ready | new /permits · proposed |
| D12 | Records for other high-interest stories (e.g. chloroprene, ethylene oxide) | news-driven (hyp.) | partial / evidence | E1, E6 · Ready | topic pages · proposed |
| D13 | Can I download the data for a facility or parish? | unknown | missing / authority | U4 · Ready | CSV links + Dataset JSON-LD · proposed |
| D14 | Neutral numbers for the "Cancer Alley" corridor | high (hyp.) | partial / none | E1–E3 · Ready | retired 2026-12-08 (owner: no term) |

---

## Decision Cards

### D1 · How much 1,4-dioxane did the Union Carbide (Dow) Hahnville plant report, and how does it compare?
- **Origin:** `existing-footprint`
- **Audience / market:** residents, reporters, AI-assistant users after the 2026-12-07 news story; US
- **Demand (source, unit, period):** `unknown` *(hypotheses: "Dow dioxane Mississippi River", "Dow 40 tons dioxane", "Hahnville 1,4-dioxane")*
- **Owned vs outside:** Owned /dow-hahnville-1-4-dioxane (`complete`) · Outside: news outlets, EPA risk-evaluation PDFs, EIP report · Visibility: site not yet returned for its own domain in web search (2026-12-08)
- **Gap route & evidence:** `discovery` · Refs: E1 (Ready) · Recheck: next TRI release
- **Home & next action (2.1):** existing page · Entry: home "Dow" nav, region page · Next: open 2024 TRI record / ECHO report
- **Audits (2.2 / 2.3):** Crawler `pass` (200, self-canonical, Article+FAQPage, title 80 chars) · Mobile user `complete` (answer + figure above fold)
- **Release & outcome (3.x):** W1 (sitemap) helps crawl budget · Decision `pending`

### D2 · What has been reported near my ZIP code?
- **Origin:** `existing-footprint`
- **Audience / market:** residents of the 11 parishes
- **Demand:** `unknown` *(hyp.: "chemical plants near me Louisiana", "toxic release near 70057")*
- **Owned vs outside:** Owned /near (`partial`: works, but results are crawler-invisible and NRC links redirected) · Outside: EPA TRI Toxics Tracker, ProPublica toxic-air map
- **Gap route & evidence:** `usability` · E1–E3
- **Home & next action (2.1):** /near, linked from home and parish pages · Next: open a facility
- **Audits:** Crawler `pass` · Mobile `complete` (ZIP 70057 returned 3 groups, no sideways scroll)
- **Release:** W1 fixes NRC result links (one redirect each before) · W6 static parish-level "near" summaries

### D3 · What's reported in my parish?
- **Origin:** `existing-footprint`
- **Audience / market:** residents, local officials, reporters
- **Demand:** `unknown` *(hyp.: "St. James Parish pollution", "St. Charles Parish chemical plants")*
- **Owned vs outside:** Owned /parishes/{slug} (`complete`: measures, charts, feed) · Outside: ProPublica, Wikipedia "Cancer Alley"
- **Gap route & evidence:** `none` · E1–E3
- **Home & next action (2.1):** existing · Next: facility or record
- **Audits:** Crawler `pass` (titles 61–74 chars) · Mobile `complete`
- **Release:** W3 (titles) · Decision `pending`

### D4 · Which facilities report chemical X here, and what is it?
- **Origin:** `existing-footprint`
- **Demand:** `unknown` *(hyp.: "ethylene oxide Louisiana facilities", "benzene releases Baton Rouge")*
- **Owned vs outside:** Owned /chemicals/{slug} (`partial`: figures + ATSDR link; titles 84–117 chars) · Outside: EPA, ATSDR, recallcheck.net
- **Gap route & evidence:** `evidence` · E1, E6
- **Home & next action (2.1):** existing · Next: facility page
- **Audits:** Crawler `warn` (long titles, no JSON-LD) · Mobile `complete`
- **Release:** W3, W5

### D5 · Has facility X faced enforcement, and what was it about?
- **Origin:** `existing-footprint`
- **Owned vs outside:** Owned /facilities/{id} + ECHO records (`partial`: ECHO lists dates/statutes/penalties, not subject; LDEQ document listings collected but not shown) · Outside: ECHO DFR, LDEQ EDMS
- **Gap route & evidence:** `evidence` · E2, E4 (U2 unlocks it)
- **Home & next action (2.1):** facility page gains an "LDEQ documents" section (W4)
- **Audits:** Crawler `warn` (titles to 113 chars, no JSON-LD) · Mobile `complete`

### D6 · What did a report to the National Response Center say for a date and place?
- **Origin:** `existing-footprint`
- **Owned vs outside:** Owned /records/nrc/{id} (`partial`) · Outside: NRC spreadsheets, NOAA IncidentNews
- **Gap route & evidence:** `discovery` · E3
- **Audits:** Crawler `fail`: all 3,629 NRC sitemap URLs 301 to a dated URL; Near-me and map links also redirected → fixed in W1
- **Release:** W1 (`releases/2026-12-08-sitemap-nrc-redirects.md`) · Status `live` 2026-12-08 · Decision `pending` (review 2026-12-22)

### D7 · What do the record terms mean?
- **Origin:** `existing-footprint` · Owned /glossary (`complete`) · Crawler `warn` (68-char title) · Mobile `untested` · Route `none`

### D8 · Does my drinking water come from the Mississippi below these plants, and what do the water tests show?
- **Origin:** `whitespace` *(discovered via: question the Dow page itself says it has not answered; news coverage; SWBNO / nolawater.org results ranking)*
- **Audience / market:** New Orleans, Jefferson, St. Charles, St. John, Plaquemines residents on river-fed systems
- **Demand:** `unknown` *(hyp.: "is New Orleans tap water safe dioxane", "does Jefferson Parish water come from Mississippi")*
- **Owned vs outside:** Owned none (`missing`) · Outside: SWBNO FAQ, LDH Water Grade / CCRs, EWG Tap Water, nolawater.org
- **Gap route & evidence:** `evidence` · U1 (`Needs collection`) · Legal: list systems and link their own test reports; no safety statements
- **Home & next action (2.1):** new /drinking-water (proposed) · Entry: Dow page "What these records do not show" → link
- **Release:** W7 (blocked on U1 + owner wording review)

### D9 · What did a facility tell LDEQ about an incident?
- **Origin:** `whitespace` *(discovered via: plant-fire news queries; data already collected but unpublished)*
- **Owned vs outside:** Owned none (`missing`; 473k EDMS listings in DB, not on site) · Outside: LDEQ EDMS search (hard to use)
- **Gap route & evidence:** `evidence` · U2 (`Ready`: listings in DB, staff names not stored)
- **Home & next action (2.1):** facility page "LDEQ documents" section + per-facility list · Next: open the PDF at LDEQ
- **Release:** W4

### D10 · What enforcement actions did LDEQ issue this month?
- **Origin:** `whitespace` *(discovered via: LDEQ monthly Enforcement Actions PDFs dominate the SERP for enforcement queries)*
- **Owned vs outside:** Owned none (`missing`) · Outside: deq.louisiana.gov monthly PDFs
- **Gap route & evidence:** `evidence` · U3 (`Needs verification`)
- **Home & next action (2.1):** new /ldeq-enforcement, rows linked to facility pages by AI ID
- **Release:** W8

### D11 · What is being permitted near me, and is there a comment period?
- **Origin:** `whitespace` *(audience brainstorm: residents who want to comment on permits)*
- **Owned vs outside:** Owned none (`missing`) · Outside: LDEQ public notices page, EDMS
- **Gap route & evidence:** `evidence` · U2 (permit and public-notice listings in DB); comment deadlines `Needs verification`
- **Home & next action (2.1):** /permits list filtered by parish (proposed)
- **Release:** W9

### D12 · Records for other high-interest stories
- **Origin:** `whitespace` *(competitor gap: EPA Region 6 corridor pages, news on chloroprene/ethylene oxide)*
- **Owned vs outside:** Owned /chemicals/{slug} (`partial`) · Outside: EPA Region 6, news
- **Gap route & evidence:** `evidence` · E1, E6 · build like D1: hand-checked figures, dated timeline
- **Release:** W10 (owner picks the topics)

### D13 · Can I download the records behind a page?
- **Origin:** `whitespace` *(audience: reporters, researchers, AI assistants that cite datasets)*
- **Owned vs outside:** Owned none (`missing`) · Outside: EPA bulk files (state-wide, raw)
- **Gap route & evidence:** `authority` · U4 (`Ready`: data in DB)
- **Home & next action (2.1):** "Download CSV" on facility, parish, chemical pages + `Dataset.distribution` in JSON-LD
- **Release:** W5

### D14 · Neutral numbers for the corridor people call "Cancer Alley"
- **Origin:** `whitespace` *(SERP: Wikipedia, ProPublica, DSCEJ, HRW rank; no neutral records page)*
- **Owned vs outside:** Owned home + /parishes (`partial`: data exists, term not used) · Outside: Wikipedia, ProPublica
- **Gap route & evidence:** `authority` · owner decision: whether to name the term at all (it carries framing)
- **Release:** W11 · Status `retired` 2026-12-08: owner prefers not to use the term. Home and /parishes stay the neutral answer.
