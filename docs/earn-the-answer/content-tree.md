# Content Tree · 2026-12-08

Live URLs are from the sitemap (15,097 URLs on 2026-12-08). "Proposed" items do not exist yet.

## Content tree

- **Home** `/` — charts of records across the 11 parishes; entry to everything
  - **Topic: Dow Hahnville 1,4-dioxane** `/dow-hahnville-1-4-dioxane` (D1)
    - links to `/records/tri/1324222834780-…` and ECHO report
    - *add:* "Which water systems take Mississippi River water?" → `/drinking-water` (proposed, D8)
  - **Topic: 1,4-dioxane across the river parishes** `/1-4-dioxane-louisiana-river-parishes` (D1, D4)
  - *proposed:* more topic pages on the same pattern (D12)
- **All records** `/records` — feed with filters (D6)
  - `/records/tri/{id}-{slug}` × 8,260 · `/records/echo/{id}-{slug}` × 2,768 · `/records/nrc/{id}-{slug}-{date}` × 3,629
- **Facilities** `/facilities` (alphabetical; never ranked) → `/facilities/{trifd}-{slug}` × 183 (D5)
  - *proposed sections:* "LDEQ documents" (U2, D9) · "Download CSV" (U4, D13)
- **Parishes** `/parishes` → `/parishes/{slug}` × 11 (D3)
  - *proposed:* link to that parish's water systems (D8), permits (D11)
- **Chemicals** `/chemicals` → `/chemicals/{slug}` × 237 (D4)
- **Near a ZIP** `/near` (D2)
- **Glossary** `/glossary` (D7) · **About** `/about` · **Contact** `/contact`

## Proposed New Site Areas, Hubs & Tools (Whitespace)

- **`/drinking-water`** (D8, U1): river-fed public water systems in the 11 parishes, each linked to its own water-quality report. Distinct reason to land: people searching about tap water after the Dow story; the Dow page cannot do this job without becoming a health page.
- **Facility "LDEQ documents" section + `/permits`** (D9, D11, U2): agency document listings already in the database; `/permits` lists public notices by parish.
- **`/ldeq-enforcement`** (D10, U3): monthly LDEQ enforcement table, linked to facilities.
- **CSV downloads** (D13, U4) on facility, parish, chemical pages.
- **Corridor overview** (D14): owner decision first on whether the page names the "Cancer Alley" term.

## Placement index

| ID | Primary page / section | Existing or proposed | Entry -> link text | Evidence (E# / U#) |
| --- | --- | --- | --- | --- |
| D1 | /dow-hahnville-1-4-dioxane | existing | Home nav -> "Dow" | E1, E2, E4 |
| D2 | /near | existing | Home -> "Near a ZIP code" | E1–E3 |
| D3 | /parishes/{slug} | existing | /parishes grid | E1–E3 |
| D4 | /chemicals/{slug} | existing | Record -> chemical link | E1, E6 |
| D5 | /facilities/{id} | existing | Records, map, Near me | E2, U2 |
| D6 | /records/nrc/{id} | existing | Feed, parish, Near me | E3 |
| D8 | /drinking-water | proposed | Dow page -> "Which water systems take river water" | U1 |
| D9 | facility "LDEQ documents" | proposed | Facility page section | U2 |
| D10 | /ldeq-enforcement | proposed | /facilities, About | U3 |
| D11 | /permits | proposed | Parish page -> "Permits and notices" | U2 |
| D13 | CSV links | proposed | Facility/parish/chemical pages | U4 |

### Notes
- D8 placement needs owner judgment: the page must list systems and link their reports without saying water is or isn't safe.
- One priority journey: search "Hahnville dioxane" → Dow page → "the 2024 TRI record" (link exists, verified on mobile) → ECHO report (exists) → *missing:* LDEQ incident report listing for T221994 is in the timeline but not linked to a facility document list (W4).
- **For 2.2:** start at `/sitemap.xml`; verify NRC records, Dow page, a facility, a chemical. Surfaces: HTML, JSON-LD (Article/FAQPage/Dataset).
- **For 2.3:** "I live in Hahnville (70057). On my phone, can I find what the plant reported and open the source?"
