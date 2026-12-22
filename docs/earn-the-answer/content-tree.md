# Content Tree & Architecture Blueprint

Target-state **Trunk → Hub → Page** architecture for River Watch, statewide (64 parishes), built from `opportunity-map.md` (run 2, 2026-12-21) and `evidence.md`. It replaces the 2026-12-08 tree, which covered 11 parishes.

**Last updated:** `2026-12-21` · **Target indexable URL budget (quality floor):** `6,012 → ~2,900` (live sitemap on 2026-12-21: 15 top-level, 64 parishes, 529 facilities, 290 chemicals, 5,114 `/sites/`)
**Excluded off-domain:** "Cancer Alley" corridor framing (D14, retired; owner: no term); health or safety verdicts of any kind; rankings of plants.

---

## 1. Trunk → Hub → Page Tree & URL Budget

The live folders keep their names. Record pages (`/records/*`, `/facilities/{id}/{chem}`) stay live for people and links but are `noindex,follow` since PR 47, and they are not counted here.

| Trunk | URL pattern | Launch URLs | Canonical job | Evidence |
| --- | --- | --- | --- | --- |
| Facilities | `/facilities/{trifd}-{slug}` | 529 | What this plant is, makes, released, and was cited for; what happened lately | E1–E4, U2, U5, U10 |
| Parishes | `/parishes/{slug}` | 64 | Everything reported in my parish, with links into each hub | E1–E3, U7 |
| Chemicals | `/chemicals/{slug}` | 290 | Who reports releasing this chemical in Louisiana | E1, E6 |
| Sites (ECHO-only) | `/sites/{registryId}-{slug}` | ~1,800 (gated, from 5,114) | Enforcement history for a regulated place that files no TRI | E2 |
| Water systems | `/water-systems/{pwsid}-{slug}` | ~300 (gated, proposed) | My water system's grade, violations and its own report | E7, U8 |
| Proposed projects | `/proposed` | 1 (proposed) | New plants, permits and CO2 wells near me, with dates | E8, U7 |
| Fish advisories | `/fish-advisories` | 1 (proposed) | Can I eat the fish from this water body | E9, U9 |
| Data | `/data`, `/llms.txt`, CSV | 1–2 (proposed) | Download or query the records; how to cite | U4, U6 |

```text
/                                     # Home: latest across Louisiana + entry to each hub
├── /facilities/                      # Hub · alphabetical, never ranked
│   └── /facilities/{trifd}-{slug}    # Spoke · plant hub (sections below)
├── /parishes/                        # Hub · 64 parishes
│   └── /parishes/{slug}              # Spoke · parish hub → plants, sites, water systems, proposals
├── /chemicals/{slug}                 # Spoke · chemical hub
├── /sites/{registryId}-{slug}        # Spoke · ECHO-only places, indexed only past the gate
├── /water-systems/                   # Hub · proposed; list by parish with grades
│   └── /water-systems/{pwsid}-{slug} # Spoke · gated
├── /proposed                         # Spoke · proposed plants, permits, CO2 wells
├── /fish-advisories                  # Spoke · advisories by water body
├── /dow-hahnville-1-4-dioxane        # Topic page (D1), and future topic pages (D12)
├── /near · /glossary · /about · /contact
└── /data · /llms.txt                 # Data access for newsrooms and AI tools
```

---

## 2. Canonical Ownership & Gating Rules

| Overlapping user decision | Canonical owner | Others may | Never |
| --- | --- | --- | --- |
| Plant enforcement + releases | `/facilities/{id}` | Parish and chemical pages list the plant and link | Repeat a plant's full tables on a parish page |
| A water system's violations | `/water-systems/{pwsid}` (once live) | Its `/sites/` page shows a one-line summary and links | Index both; the `/sites/` page canonicals to the water-system page |
| A single filing or NRC call | Record page (noindex) | Hubs list it with date and link | Index the record page again without an owner decision |
| What's proposed near me | `/proposed` | Parish pages show their own rows | Separate per-parish proposal URLs |
| "Is it safe?" | Nobody | Link the agency's own report | State a safety verdict |

- **`/sites/` index gate:** indexable only with **≥2 formal enforcement actions, any penalty, or ≥10 listings of any kind** (keeps small water systems with long runs of notices, like Southgate MHP). The rest stay live as `noindex,follow` and out of the sitemap. A sample of 200 on 2026-12-21: 37% have 0 formal actions, 45% have 1, 18% have 2+; with penalties and the 10-listing rule, 71 of 200 pass (about 1,800 of 5,114). Hysteresis: a page leaves the index only after failing the gate on 2 monthly checks.
- **Water-system gate:** indexable when the system has an LDH Water Grade **and** (a D or F grade, or ≥1 ECHO SDWA violation in 3 years). Everything else is in the `/water-systems` list without its own URL.
- **Public vs. gated:** there's no gate. Everything stays public and crawlable. JSON-LD only marks up numbers that are visible on the page.

---

## 3. Page-Type Template Blueprints

### Template · Facility hub (`/facilities/{trifd}-{slug}`)
- **Section stack:** `1. Name, town, parish, parent, and one line on what it makes` → `2. "This year" box: NRC calls, LDEQ incident documents, ECHO actions in the last 12 months` → `3. Releases (TRI) with the noindexed chemical rows linked` → `4. Enforcement (ECHO)` → `5. LDEQ documents (filterable)` → `6. Chemical accident history (RMP)` → `7. Download CSV` → `8. Nearby water systems and proposals`
- **Data and fallback:** What it makes comes from the NAICS code + TRI industry. If there is nothing in a year, the "This year" box says "No NRC calls or LDEQ incident documents found since {date}", rather than going blank.
- **JSON-LD & `lastmod`:** `Place` + `Dataset` + `BreadcrumbList`. Update `lastmod` when a new record links to the plant.

### Template · Water-system page (`/water-systems/{pwsid}-{slug}`, proposed)
- **Section stack:** `1. Name, parish, people served, source (ground/surface)` → `2. LDH Water Grade by year, with a link to the system's own report` → `3. ECHO SDWA violations, newest first` → `4. Plants and sites nearby` → `5. What these records don't show`
- **JSON-LD & `lastmod`:** `Dataset` + `BreadcrumbList`. Update `lastmod` on a new grade or violation.

### Template · `/sites/` page (gated)
- **Section stack (current):** summary sentence → ECHO listings. **Add:** a link up to the water-system page where one exists, and the program name in the title (for example "Clean Water Act").

---

## 4. Living Site Operating Model

| Data job | Cadence | Source | Writes to | Updates page / `lastmod` when |
| --- | --- | --- | --- | --- |
| Collector | Daily | TRI, ECHO, NRC, EDMS | facilities, sites, parishes | A new record links to the page |
| Water grades | Yearly + on change | LDH Water Grade | water systems | A new grade |
| Proposals | Weekly | LDEQ notices, DCE Class VI PDF | `/proposed`, parishes | A row is added or a date changes |
| Backups (U6) | Daily, weekly kept forever | Postgres → R2 | archive | n/a |

| URL type | Index when | Noindex when | Retire |
| --- | --- | --- | --- |
| `/sites/` page | Passes the gate on 2 monthly checks | Fails on 2 monthly checks | Never (stays live) |
| Water-system page | Passes the gate | Fails 2 checks | Facility closes → 301 to parish |
| Topic page (D12) | Has an E# source and real demand | n/a | 301 to the facility when the story ends |

**Monthly demand loop:** GSC rising queries by plant and system name, plus Reddit and Facebook questions. A recurring question goes into a section on its owner page first.

---

## 5. Proposed New Site Areas, Hubs & Tools

- **`/water-systems`** (D15, U8, E7): the clicks that came from searches for named water systems prove the demand. A `/sites/` page can't hold the grade and the report link without becoming a second template.
- **`/proposed`** (D16, D11, U7, E8): "carbon capture louisiana" gets 390 searches a month. No current page lists proposals.
- **`/fish-advisories`** (D18, U9, E9): one table, about 59 rows, linked from parish pages.
- **Facility "This year" box** (D17, U5) and **RMP section** (D21, U10): these are sections, not new URLs.
- **`/data` + `/llms.txt` + CSV** (D13, D19, U4, U6). Alerts and RSS (D20) come later, and the email question needs an owner decision.

---

## 6. Decision Placement Index

| ID | Primary page / section | Existing or proposed | Entry → link text | Evidence |
| --- | --- | --- | --- | --- |
| D1 | /dow-hahnville-1-4-dioxane | existing | Home → "Dow" | E1, E2, E4, E11 |
| D2 | /near | existing | Home → "Near a ZIP code" | E1–E3 |
| D3 | /parishes/{slug} | existing | /parishes grid | E1–E3 |
| D4 | /chemicals/{slug} | existing | Facility → chemical link | E1, E6 |
| D5 | /facilities/{id} | existing | Parish, search, Near | E2, E4, U2 |
| D6 | /facilities/{id} "This year" box | proposed | Facility hub section | E3 |
| D7 | /glossary | existing | Footer, inline terms | E1–E3 |
| D8 | /water-systems | proposed | Dow page → "Water systems on the river" | U1, E7 |
| D9 | facility LDEQ documents | existing | Facility hub section | U2 |
| D10 | /facilities/{id} enforcement section | proposed | Facility hub | U3 |
| D11 | /proposed | proposed | Parish page → "Proposed projects" | U2, U7 |
| D12 | topic pages | existing | Home → topic cards | E1, E6 |
| D13 | /data + CSV links | proposed | Footer → "Data" | U4 |
| D15 | /water-systems/{pwsid} | proposed | Parish → "Water systems" | U8, E7 |
| D16 | /proposed | proposed | Parish → "Proposed projects" | U7, E8 |
| D17 | facility "This year" box | proposed | Facility hub section | E3, U5 |
| D18 | /fish-advisories | proposed | Parish → "Fish advisories" | U9, E9 |
| D19 | /data, /llms.txt | proposed | Footer → "Data" | U4, U6 |
| D20 | alerts / RSS | proposed | Facility → "Follow this plant" | U6 |
| D21 | facility RMP section | proposed | Facility hub section | U10, E10 |
