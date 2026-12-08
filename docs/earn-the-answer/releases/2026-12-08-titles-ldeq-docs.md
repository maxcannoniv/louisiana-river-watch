# Release · W2 + W3 + W4 · Source line, short titles, LDEQ documents

**Status:** PLAN ONLY: code in PR #15, not deployed. Merging deploys to production.

- **Decisions:** D1 (W2), D3–D6 (W3), D5 + D9 (W4)
- **W2:** Dow page: a "Source:" line under the stat tiles linking TRI forms 1324222834780 and 1322220809089 in Envirofacts.
- **W3:** `<title>` = page title + " | Louisiana River Watch" when it fits in 60 characters, else the title, else a short neutral title. Record H1s and og:title are unchanged. Patterns: TRI "{Chemical}, {year}: {n} lb reported by {facility}"; ECHO "{facility}: {action as listed}, {date}"; NRC "NRC report near {place}, {date}"; facility "{facility}: releases and enforcement"; chemical "{chemical}: releases in the river parishes"; Dow "Union Carbide (Dow) Hahnville 1,4-dioxane: the records".
- **W4:** facility pages get "Documents LDEQ lists for this facility": EDMS listings (date, type, description as LDEQ lists them, link to the LDEQ PDF) for LDEQ sites that share a permit ID with the facility's ECHO record; 60 most recent shown with the total count. Copy says River Watch has not read each document and a listing is not a conclusion. No staff names (never stored). Cached 1 hour per facility.
- **Hypothesis:** if titles show the chemical, year and figure before the cut, and facility pages carry the LDEQ listings nobody else publishes in crawlable form, we expect more impressions and clicks on record and facility pages.
- **Baseline:** GSC `unmeasured` (owner's account). Local audit: titles over 60 on 34 of 39 sample pages before.
- **Local verification:** all sitemap titles ≤ 60 characters on sample data; Union Carbide facility page shows the Nov 19, 2024 incident report (15208665) and the Jan 15, 2026 order (15056691) from seeded listings; no sideways scroll at 390×844.
- **Not verified locally:** how many of the 183 facilities match an LDEQ site through shared permit IDs in production, and query time on the full 473k listings (gin index on `ai_numbers`). Check both after deploy.
- **Review:** Day +14 after merge. Verdict: `pending`.
