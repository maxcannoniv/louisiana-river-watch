# Opportunity Map

Canonical decision spine for Earn the Answer. Keep Decision IDs stable. Never delete a row; mark retired decisions `retired` with date and reason.

**Last updated:** 2026-12-21 · **Current stage:** Stage 2 done (tree `content-tree.md`; audits `audits/2026-12-21-crawler.md`, `audits/2026-12-21-mobile-user.md`); 1.3 done (evidence `evidence.md`; audit `audits/2026-12-21-coverage.md`; Treg volume `data/2026-12-21-demand.csv`)

## Changes since 2026-12-08

- **Scope:** 11 river parishes → all 64 parishes (PRs 27–38, Dec 13–18). Facility hubs 183 → 529; ECHO "sites" hubs added (PR 44).
- **Indexing:** Google impressions fell ~95% on Dec 18 (357 → 20/day). PR 47 (Dec 21) noindexes every single-record page; only ~1,100 hub URLs stay in the sitemap.
- **Demand data now exists:** Search Console via Windsor, Nov 22–Dec 19: 74 clicks, 4,527 impressions, 2,446 pages (`data/2026-12-21-gsc-pages.csv`, `data/2026-12-21-demand-plan.md`). Record pages that are now noindexed carried 75% of those impressions and 66% of clicks.
- **New decisions:** D15–D20 (6 `whitespace`). Two demand themes parked as `leave-alone`: asbestos-exposure queries (~35 query rows; legal-ad SERP, outside a records site's scope) and live boil-water notices (LDH owns them; its list sits behind a CAPTCHA).
- **Shipped since:** W2–W4 (PR 15: titles, Dow source line, LDEQ document listings on facility pages), facility-name titles (PR 23), structured data (PR 24), filter pages (PR 25–26).

Demand column: "LA vol" = Google Ads monthly average, Louisiana, Dec 2025–Nov 2026 (DataForSEO via Treg, `data/2026-12-21-demand.csv`); "impr"/"clicks" = this site's Search Console (Google, Nov 22–Dec 19). They are different measures and are never added. AI volume is still `unknown` (the stored AI-volume answer expired before it was read).

## Demand Themes & Strategic Vehicles

| Theme | Dimension | Audience / market | Local vs national | Vehicle |
| --- | --- | --- | --- | --- |
| Plant look-up (name + town) | Place / facility | Residents, workers, reporters · LA | Local, statewide | `core` |
| What's near me / my parish | Place | Residents · LA | Local | `core` |
| Chemical: what is it, who releases it | Chemical | Residents, students · LA + US | National answer, local list | `core` |
| Enforcement & state documents | Accountability | Residents, reporters, lawyers · LA | Local | `core` |
| News-driven stories (Dow, new plant fights) | Topic | Readers after a story · LA + US | National spike | `core` |
| Drinking water (river-fed and small systems) | Health-adjacent | Households on a named system · LA | Hyper-local | `expand` |
| Proposed projects, permits, hearings | Lifecycle (before) | Residents, advocates, reporters · LA | Local | `expand` |
| Incident right now (flare, fire, smell) | Lifecycle (during) | Residents nearby · LA | Hyper-local, spiky | `expand` |
| Fishing & swimming advisories | Recreation | Anglers, families · LA | Local | `expand` |
| Data access for newsrooms and AI tools | Ecosystem / B2B | Reporters, researchers, AI agents · US | National | `expand` |
| Follow a plant or parish (alerts) | Retention | Repeat residents, advocates · LA | Local | `expand` |
| Legacy asbestos exposure at named plants | Legal | Former workers, families · US | National | `leave-alone` |
| Live boil-water notices | Health emergency | Households · LA | Hyper-local, real time | `leave-alone` |
| Chemical market / industry trade | Commercial | Buyers, analysts · US | National | `leave-alone` |

## Decision Index

| ID | User decision | Demand signal (GSC 28d) | Coverage / Route | Evidence & readiness | Destination & status |
| --- | --- | --- | --- | --- | --- |
| D1 | Dow Hahnville 1,4-dioxane: how much? | 55 impr · 4 clicks | partial / evidence | E1 · Ready | /dow-hahnville-1-4-dioxane · existing |
| D2 | What's reported near my ZIP? | ~0 | partial / usability | E1–E3 · Ready | /near · live |
| D3 | What's reported in my parish? | LA vol ~10–210/mo; 46 impr | complete / authority | E1–E3 · Ready | /parishes/{slug} · live |
| D4 | Who releases chemical X here? | LA vol ≤10/mo; 141 impr | partial / authority | E1, E6 · Ready | /chemicals/{slug} · live |
| D5 | Has facility X faced enforcement? | LA vol 10–1,600/mo per plant | partial / usability | E2, E4 · Ready | /facilities/{id} · records noindex |
| D6 | What did NRC report on a date? | 152 impr | partial / discovery | E3 · Ready | records noindex since Dec 21 |
| D7 | What do TRI/ECHO/NRC terms mean? | ~0 | complete / none | E1–E3 · Ready | /glossary · live |
| D8 | Does my tap water come from the river below these plants? | LA vol ~50/mo | missing / evidence | U1 · Needs collection | new /drinking-water · proposed |
| D9 | What did LDEQ get told about a plant incident? | unknown | partial / evidence | U2 · Ready | facility LDEQ panel · live (listings only) |
| D10 | What enforcement did LDEQ issue this month? | unknown | missing / evidence | U3 · Needs verification | /ldeq-enforcement · proposed |
| D11 | What's being permitted near me; can I comment? | unknown | missing / evidence | U2 · Ready | /permits · proposed |
| D12 | Records for other high-interest stories | 1,4-dioxane pages 98 impr | partial / evidence | E1, E6 · Ready | topic pages · proposed |
| D13 | Can I download the data? | unknown | missing / authority | U4 · Ready | CSV + Dataset JSON-LD · proposed |
| D14 | Neutral numbers for "Cancer Alley" | high (hyp.) | partial / none | E1–E3 · Ready | retired 2026-12-08 (owner: no term) |
| D15 | Is my small water system in violation? | named systems to 880/mo; 13 clicks | partial / discovery | U8 · Ready | water-system hub · proposed |
| D16 | What new plant or CO2 well is proposed near me? | LA vol 390/mo (peak 880) | missing / evidence | U7 · Ready | proposed |
| D17 | What is happening at that plant right now? | LA vol ≤10/mo per phrase | missing / evidence | E3, U5 · Needs collection | proposed |
| D18 | Can I eat the fish / swim here? | LA vol unknown | missing / evidence | U9 · Ready | proposed |
| D19 | Can my newsroom or AI tool query these records? | unknown | missing / authority | U4, U6 · Ready | llms.txt / API / MCP · proposed |
| D20 | Tell me when something new is filed for my plant or parish | unknown | missing / usability | U6 · Ready | alerts / RSS · proposed |
| D21 | Has this plant had chemical accidents (RMP)? | unknown | missing / evidence | U10 · Needs verification | facility hub section · proposed |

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
- **2026-12-21 (1.2):** now `partial`: the timeline stops before Dow's tap-water testing offer, the Yale tests and the parish's independent testing (Dec 9–11). Evidence question in the audit.
- **2026-12-21:** GSC 28d 55 impr, 4 clicks, pos 13.3; region page 43 impr, 4 clicks, pos 7.8. Topic pages are the only pages with steady clicks per impression. Queries "dow st charles" (pos 45–60) and "union carbide taft la" (pos 8.8) land on the facility page, not the topic page.

### D2 · What has been reported near my ZIP code?
- **Origin:** `existing-footprint`
- **Audience / market:** residents of the 11 parishes
- **Demand:** `unknown` *(hyp.: "chemical plants near me Louisiana", "toxic release near 70057")*
- **Owned vs outside:** Owned /near (`partial`: works, but results are crawler-invisible and NRC links redirected) · Outside: EPA TRI Toxics Tracker, ProPublica toxic-air map
- **Gap route & evidence:** `usability` · E1–E3
- **Home & next action (2.1):** /near, linked from home and parish pages · Next: open a facility
- **Audits:** Crawler `pass` · Mobile `complete` (ZIP 70057 returned 3 groups, no sideways scroll)
- **Release:** W1 fixes NRC result links (one redirect each before) · W6 static parish-level "near" summaries
- **2026-12-21:** no "near me" style queries in GSC (query rows omit anonymized queries, so long-tail local wording may be hidden). Statewide since Dec 18.

### D3 · What's reported in my parish?
- **Origin:** `existing-footprint`
- **Audience / market:** residents, local officials, reporters
- **Demand:** `unknown` *(hyp.: "St. James Parish pollution", "St. Charles Parish chemical plants")*
- **Owned vs outside:** Owned /parishes/{slug} (`complete`: measures, charts, feed) · Outside: ProPublica, Wikipedia "Cancer Alley"
- **Gap route & evidence:** `none` · E1–E3
- **Home & next action (2.1):** existing · Next: facility or record
- **Audits:** Crawler `pass` (titles 61–74 chars) · Mobile `complete`
- **Release:** W3 (titles) · Decision `pending`
- **2026-12-21:** 64 parishes now. 11 parish pages had impressions (46 total). Queries "louisiana river parishes" (pos 6), "river parishes" (pos 7), "jefferson parish environmental" (pos 14.5).

### D4 · Which facilities report chemical X here, and what is it?
- **Origin:** `existing-footprint`
- **Demand:** `unknown` *(hyp.: "ethylene oxide Louisiana facilities", "benzene releases Baton Rouge")*
- **Owned vs outside:** Owned /chemicals/{slug} (`partial`: figures + ATSDR link; titles 84–117 chars) · Outside: EPA, ATSDR, recallcheck.net
- **Gap route & evidence:** `evidence` · E1, E6
- **Home & next action (2.1):** existing · Next: facility page
- **Audits:** Crawler `warn` (long titles, no JSON-LD) · Mobile `complete`
- **Release:** W3, W5
- **2026-12-21:** 58 chemical pages, 141 impr, pos 12.4. Queries are "<chemical> hazards" / "<chemical> release" (pyridine hazards pos 3.7, boron trifluoride release pos 7, ethylene oxide release pos 15). Users want the hazard first, then who releases it.

### D5 · Has facility X faced enforcement, and what was it about?
- **Origin:** `existing-footprint`
- **Owned vs outside:** Owned /facilities/{id} + ECHO records (`partial`: ECHO lists dates/statutes/penalties, not subject; LDEQ document listings collected but not shown) · Outside: ECHO DFR, LDEQ EDMS
- **Gap route & evidence:** `evidence` · E2, E4 (U2 unlocks it)
- **Home & next action (2.1):** facility page gains an "LDEQ documents" section (W4, live via PR 15)
- **2026-12-21:** GSC: 185 facility hubs had 749 impr but 2 clicks at avg pos 18; ECHO record pages had 987 impr, 24 clicks, pos 10.9 and are now noindex (PR 47). Dominant query shape is plant name + town ("linde geismar plant" pos 7, "taminco us llc" pos 22, "honeywell baton rouge plant" pos 69). The facility hub must now win these alone.
- **Volume (Treg, LA, 12-mo avg):** big plants 1,300–1,600/mo ("dow plaquemine", "shell norco", "formosa plastics baton rouge", "exxonmobil baton rouge refinery", "placid refining"); mid plants 170–590 ("cf industries donaldsonville", "koch methanol st james" rising to 720 in Nov); small plants 10–40. Much of it is likely navigational (jobs, directions), so treat as ceiling, not addressable demand.
- **2026-12-21 (1.2):** route `usability`. The hub lacks what the plant makes, its NRC reports and an LDEQ document filter; near-duplicate chemical names and mismatched "2026 so far" dates look like errors. See audit.
- **Audits:** Crawler `warn` (titles to 113 chars, no JSON-LD) · Mobile `complete`

### D6 · What did a report to the National Response Center say for a date and place?
- **Origin:** `existing-footprint`
- **Owned vs outside:** Owned /records/nrc/{id} (`partial`) · Outside: NRC spreadsheets, NOAA IncidentNews
- **Gap route & evidence:** `discovery` · E3
- **Audits:** Crawler `fail`: all 3,629 NRC sitemap URLs 301 to a dated URL; Near-me and map links also redirected → fixed in W1
- **Release:** W1 (`releases/2026-12-08-sitemap-nrc-redirects.md`) · Status `live` 2026-12-08 · Decision `pending` (review 2026-12-22)
- **2026-12-21:** record pages noindex since PR 47. 140 NRC pages had 152 impr, 1 click. Queries like "coast guard mobile facility plaquemines parish" (9 impr) show people look up NRC entries by place. Folds into D17 for the "right now" use.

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
- **Release:** W4 (live, PR 15: listings with links, not contents)
- **2026-12-21:** next step is the content of incident reports (U5), not just the listing.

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

### D15 · Is my small water system (trailer park, rural district) in violation, and what was I supposed to be told?
- **Origin:** `whitespace` *(discovered via: Search Console, 2026-12-21. ECHO record pages for Southgate MHP Water System and Country Aire MHP took 11 of 74 clicks)*
- **Theme & vehicle:** Drinking water · `expand`
- **Audience / market:** households on small community systems (mobile-home parks, rural water districts) · hyper-local, statewide
- **Demand (source, unit, period):** GSC, Nov 22–Dec 19: 81 ECHO records for water systems, 150 impr, 13 clicks (17.6% of site clicks). Queries "sligo water system" (pos 4), "hammock water system" (pos 9), "ward6water" (pos 6), "magnolia water uoc llc". Market: tapwaterdata.com ranks pos 6 for "cheniere drew water system" (880/mo US, a Louisiana system) and wins named-system queries nationwide (Serpstat via Treg). Autocomplete: "louisiana water system grades", "la water system map".
- **Owned vs outside:** Owned ECHO SDWA records (`partial`, noindex since PR 47; no per-system hub) · Outside: EPA ECHO/SDWIS, tapwaterdata.com, EWG Tap Water, LDH Water Grade · Visibility: record pages ranked pos 5–9
- **Gap route & evidence:** `discovery` · Refs: E2, E7, U8 (`Ready`) · Recheck: yearly Water Grade
- **Home & next action (2.1):** a per-water-system hub (one indexable page per system, records listed on it) · User next step: open the system's own notice or CCR
- **Audits:** Crawler `untested` · Mobile `untested`
- **Release & outcome (3.x):** none yet · Decision `pending`
- **2026-12-21 (1.2):** only ~310 site hubs are in the sitemap (formal-action sites); SDWA-only systems such as Southgate MHP likely have no indexable hub. LDH posts each system's CCR and Water Grade at predictable URLs (by parish and PWSID).

### D16 · What new plant, LNG terminal or CO2 injection well is proposed near me, and when is the hearing?
- **Origin:** `whitespace` *(discovered via: news SERP 2026: Ascension carbon-capture hearing (WAFB, Apr 2026), Plaquemines LNG expansion, Entergy gas plant hearing (Nov 2026), EIP Louisiana CCS project list)*
- **Theme & vehicle:** Proposed projects, permits, hearings · `expand`
- **Audience / market:** residents near proposed sites, advocates, reporters · local, statewide
- **Demand:** Google, Louisiana: "carbon capture louisiana" 390/mo avg, 880 in May–Jun 2026; "lng louisiana" 210/mo; "ldeq public notices" 40/mo. Autocomplete adds "projects", "opposition", "moratorium", "legislation".
- **Owned vs outside:** Owned none (`missing`) · Outside: LDEQ public notices, LDENR Class VI pages, news, EIP PDFs, ProPublica 2024 new-plants map
- **Gap route & evidence:** `evidence` · U7, E8 (`Ready`) · Recheck: weekly public-notice cycle
- **Home & next action (2.1):** proposed. Overlaps D11 (permits); 2.1 picks one canonical home.
- **Release:** none

### D17 · What is happening at that plant right now (flare, fire, smell), and has it happened before?
- **Origin:** `whitespace` *(discovered via: incident news pattern (Smitty's Supply Roseland fire, Dow Plaquemine shelter-in-place), LDEQ flaring brochures, NRC place queries in GSC)*
- **Theme & vehicle:** Incident right now · `expand`
- **Audience / market:** residents within a few miles, local reporters · hyper-local, spiky
- **Demand:** proxy only: NRC records 152 impr (GSC 28d). *(hyp.: "flare <town> tonight", "<plant> fire today", "what is that smell <parish>")*
- **Owned vs outside:** Owned NRC records (noindex) + facility history (`partial`) · Outside: local TV, parish alerts, LDEQ incident reports (weeks later)
- **Gap route & evidence:** `evidence` · E3, U5 · Rule: report only what a filed record says, label NRC as unverified caller reports
- **Home & next action (2.1):** facility hub "recent incident reports" block, plus a statewide "latest reports" page · Next: see the plant's past reports
- **Release:** none

### D18 · Is it safe by the agencies' advisories to eat fish from, or swim in, this water body?
- **Origin:** `whitespace` *(discovered via: category expansion; LDEQ/LDH advisory list (June 2025 PDF) published only as PDF tables)*
- **Theme & vehicle:** Fishing & swimming advisories · `expand`
- **Audience / market:** anglers, families · local, statewide
- **Demand:** `unknown` *(hyp.: "mercury fish advisory <lake>", "can you swim in <bayou>")*
- **Owned vs outside:** Owned none (`missing`) · Outside: LDEQ advisory PDF, LDH fish-advisory pages, WLF page
- **Gap route & evidence:** `evidence` · U9, E9 (`Ready`) · Rule: show the agency's advisory as written, no causal links to nearby plants
- **Release:** none

### D19 · Can a newsroom, researcher or AI assistant query these records directly?
- **Origin:** `whitespace` *(ecosystem orbit: reporters and AI agents as repeat users; value capture when an assistant answers for the user)*
- **Theme & vehicle:** Data access · `expand`
- **Audience / market:** newsrooms, researchers, AI tools · national
- **Demand:** `unknown` *(hyp. prompts: "which Louisiana plants reported ethylene oxide in 2024", "LDEQ documents for <plant>")*
- **Owned vs outside:** Owned none (`missing`: no llms.txt, API or MCP) · Outside: EPA Envirofacts API (federal only, no LDEQ join)
- **Gap route & evidence:** `authority` · U4, U6 · Value capture: attribution in every answer, links back to the hub page
- **Release:** W12 (llms.txt) from the Dec 8 backlog, plus a read-only JSON/MCP layer (proposed)

### D20 · Tell me when something new is filed for my plant or parish
- **Origin:** `whitespace` *(retention lens: repeat residents and advocates; owned audience that Google updates cannot take away)*
- **Theme & vehicle:** Follow a plant or parish · `expand`
- **Audience / market:** residents near a plant, advocates, reporters · local
- **Demand:** `unknown` (measure by sign-ups, not search)
- **Owned vs outside:** Owned none (`missing`) · Outside: EPA ECHO has no simple alerts for the public; LDEQ EDMS has none
- **Gap route & evidence:** `usability` · U6 (`Ready`: daily collector already sees every new record)
- **Release:** none · Editorial: alerts restate record fields only

### D21 · Has this plant had chemical accidents, and what hazardous chemicals does it keep on site?
- **Origin:** `whitespace` *(discovered via: 1.2 results for plant names; EDGI's archived EPA Risk Management Plan pages rank for "linde geismar plant")*
- **Theme & vehicle:** Plant look-up · `core`
- **Audience / market:** residents near a plant, reporters · local, statewide
- **Demand:** `unknown` *(hyp.: "<plant> accident history", "<plant> explosion", "what chemicals does <plant> store")*
- **Owned vs outside:** Owned none (`missing`) · Outside: EDGI RMP archive, EPA RMP (restricted reading rooms for some fields)
- **Gap route & evidence:** `evidence` · U10, E10 (`Needs verification`) · Rule: show only public RMP fields; never the restricted offsite-consequence data
- **Home & next action (2.1):** facility hub "Accident history (EPA RMP)" section (proposed)
- **Release:** none
