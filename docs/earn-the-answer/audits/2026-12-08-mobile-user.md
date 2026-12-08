# Mobile User Audit · 2026-12-08

First run. Viewport 390×844, Chromium (Playwright), against the site running locally on the repo's sample data (the live domain is not reachable from the agent's sandbox). Layout and links are the production templates; figures are sample data.

## Task Summary

| ID / Page | Task | Result | Main friction | Priority fix |
| --- | --- | --- | --- | --- |
| D1 · Dow page | Find the 2024 figure and its source | complete | source list ~6,400 px down | add one "Source:" line under the stat tiles |
| D1 → record | Open the 2024 TRI record from the Dow page | complete | none | keep |
| D2 · /near | Enter ZIP 70057 and see what's nearby | complete | NRC result links redirected | fixed in W1 |
| D3 · parish | See what's reported in St. Charles | complete | none | keep |
| D5 · facility | See a facility's enforcement listings | partial | no LDEQ documents | W4 |
| D8 · tap water | Find which water system takes river water | blocked | no page | W7 |

## Task Cards

### D1 · "I live in Hahnville. Can I see what the plant reported and where the number comes from?"
- **Path:** land on /dow-hahnville-1-4-dioxane. H1 ends at 218 px; the bolded "87,575 pounds of 1,4-dioxane in 2024" is in the first paragraph; three stat tiles above the fold.
- **Works, preserve:** answer-first lead, company-reported label beside every number, no sideways page scroll (page width 390 = viewport), menu button.
- **Friction:** the first "Source:" line is ~6,400 px down; the lead says "filed with the EPA Toxics Release Inventory" but there is no tappable source until the chart. One table scrolls inside its own box (intended).
- **Retest:** on a phone, a tappable source link is visible within the first screen after the stat tiles.

### D2 · "What's near ZIP 70057?"
- **Path:** /near → type 70057 → results: TRI facilities (1), ECHO (0), NRC reports (1). No sideways scroll.
- **Friction:** NRC links pointed to a non-canonical URL (one redirect each). Fixed in W1; re-verified locally (200).

### Template-wide
- No horizontal page overflow on home, Dow, parish, facility, TRI record, chemical pages.
- Tap targets under 44 px: 2–11 per page, mostly inline text links (acceptable in running text) and the "More" toggle on the TRI "What is this?" box.

## Reading-order sketch (Dow page, mobile)
1. H1 → 2. lead sentence with 2024 total → 3. stat tiles → **4. new: "Source: EPA TRI form 1324222834780 (Envirofacts)" link** → 5. caveat box → 6. chart → 7. table → 8. timeline → 9. Questions → 10. Source documents.
