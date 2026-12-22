# Demand Research · 2026-12-21

Second Step 1.1 run. First run: `2026-12-08-demand-plan.md` (no demand data then).

## Changes since 2026-12-08

- Search Console is now readable through Windsor (Google, property `https://louisianariverwatch.com/`). Raw page rows: `2026-12-21-gsc-pages.csv`.
- Site went statewide (64 parishes) and lost ~95% of Google impressions on Dec 18. Since Dec 21 (PR 47) only hub pages are indexable.

## Search Console, Nov 22 – Dec 19, 2026 (Google web search, all countries)

Windsor's data ends Dec 19. Query rows leave out anonymized queries, so query totals are lower than page totals.

**Totals by page:** 74 clicks · 4,527 impressions · 2,446 pages with impressions.

| Page type | Pages | Impressions | Clicks | Avg pos |
| --- | --- | --- | --- | --- |
| TRI record (now noindex) | 1,532 | 2,266 | 24 | 14.7 |
| ECHO record (now noindex) | 511 | 987 | 24 | 10.9 |
| Facility hub | 185 | 749 | 2 | 18.0 |
| NRC record (now noindex) | 140 | 152 | 1 | 16.2 |
| Chemical hub | 58 | 141 | 1 | 12.4 |
| Topic pages (Dow, 1,4-dioxane) | 2 | 98 | 8 | 10.9 |
| Parish hub | 11 | 46 | 1 | 14.5 |
| Other hubs (/, /about, /contact, /records, indexes) | 7 | 88 | 13 | — |

**Daily:** 200–490 impressions a day Dec 9–17, then 20 (Dec 18) and 11 (Dec 19).

### What the queries say (284 query rows)

- **Plant name + town is the main shape** (most rows): "linde geismar plant" (pos 7), "union carbide taft la" (8.8), "totalenergies carville" (8.8), "taminco us llc" (22), "koch methanol st james" (49), "honeywell baton rouge plant" (69). One to 17 impressions each.
- **Small water systems:** "sligo water system" (pos 4), "hammock water system" (9), "ward6water" (6). ECHO record pages for two mobile-home-park water systems took 11 of 74 clicks → new decision D15.
- **Chemical hazard first:** "pyridine hazards" (3.7), "cyclohexanol hazards" (25.5), "boron trifluoride release" (7), "ethylene oxide release" (15).
- **NRC by place:** "coast guard mobile facility plaquemines parish" (9 impr) and similar for six parishes.
- **Asbestos exposure + plant or town:** ~35 rows ("geismar louisiana asbestos exposure", "dow chemical plant asbestos exposure"). Parked `leave-alone`.
- **Off-topic businesses** pulled in by statewide ECHO sites: seafood docks, a collision center, ready-mix concrete. Worth checking in 1.2 whether these hubs dilute the site.
- **Market/trade queries** ("us allyl chloride market"). `leave-alone`.

## Ranked tool plan

| Priority | Question resolved | Tool & status | First input | Est. cost / prereq |
| --- | --- | --- | --- | --- |
| 1 · Validation | Do hub pages recover after PR 47? | GSC via Windsor · connected | Same pulls, Dec 22 – Jan 4 | free · run ~Jan 5 |
| 2 · Expansion | What do people ask about water systems, proposed plants, flares, fish advisories? | Autocomplete, People Also Ask, Reddit (r/Louisiana, r/batonrouge, r/NewOrleans, r/lakecharles) · free | Seeds in D15–D18 cards | free · ~45 min |
| 3 · Expansion | Which words does Bing show for the site and its rivals? | Bing Webmaster keyword research · LRW not verified in Bing | Verify LRW, then seeds from D3, D5, D15 | free · owner verifies the site in Bing |
| 4 · Validation | Monthly Google volume (US + Louisiana, 24 months) and AI volume for ~50 seeds across D1–D20 | DataForSEO via Treg · not connected | ~50 seeds from the cards | ~$0.50–1.00 · owner approval + account |
| 5 · Expansion | Which queries do template rivals rank for that we miss? | DataForSEO Labs `ranked_keywords` · not connected | recallcheck.net, tapwaterdata.com, ewg.org/tapwater, Louisiana filter | ~$0.30 · owner approval |
| 6 · Validation | Do AI assistants cite the site for D1, D5, D15? | Manual prompt sample (ChatGPT, Perplexity, Claude, Gemini) · free | 10 prompts from the cards | free · ~30 min |

Nothing metered was run.

## Treg run 1 spec (approved 2026-12-21, total cap $5, max $2 per run)

Run in a session that has the Treg connector. First `catalog search` + `catalog get` for each job to confirm the tool ID, inputs and `usd_per_call`; set `max_cost_usd` on every call; stop if the estimate passes $2.

1. **Google volume, 24-month monthly, US and Louisiana** (~50 seeds): plant + town for the top 15 GSC plants (e.g. "linde geismar", "koch methanol st james", "taminco st gabriel", "honeywell baton rouge"); "<parish> parish chemical plants" for 10 parishes; "<chemical> louisiana" for 8 chemicals (ethylene oxide, benzene, chloroprene, 1,4-dioxane, hydrogen sulfide, pyridine, allyl chloride, vinyl chloride); water ("louisiana water grade", "<system> water system" ×5, "boil water advisory louisiana"); projects ("carbon capture louisiana", "class vi well louisiana", "lng louisiana public hearing"); advisories ("louisiana fish advisory mercury", "swimming advisory louisiana"). Save `data/YYYY-MM-DD-demand.csv`.
2. **AI keyword volume** for the same seeds → AI-to-Google ratio per decision.
3. **Related keywords / suggestions** for 6 seeds: "louisiana chemical plant", "water system violation louisiana", "louisiana carbon capture well", "louisiana fish advisory", "plant flaring louisiana", "louisiana pollution records". Save `data/YYYY-MM-DD-expansion.csv`.
4. **Competitor ranked keywords** (Louisiana filter): recallcheck.net, tapwaterdata.com, projects.propublica.org.
5. **AI answers** (LLM responses), 10 prompts from the D-cards (D1, D3, D5, D8, D15, D16, D21) on 2 platforms; save `data/YYYY-MM-DD-citations.csv` (cited / not cited / accuracy).

## Treg run 1 results (2026-12-21)

**Spend:** $0.387 of the $1 free credit (cap $5); balance $0.613. Two sessions ran overlapping calls; ~$0.16 of results expired on Treg before being saved (US volume, AI volume), so those are not in the CSVs.

- `data/2026-12-21-demand.csv`: 50 seeds, Google Ads, Louisiana, monthly Dec 2025 – Nov 2026. `data/2026-12-21-expansion.csv`: autocomplete-style ideas for 3 seeds.
- **Plant names carry the volume:** 1,300–1,600/mo for the five largest plants, 170–720 for mid-size, 10–40 for small. Topic phrases (parish + "chemical plants", chemical + "louisiana", flaring, fish advisories) are 0–20/mo.
- **Carbon capture is the largest non-plant topic:** 390/mo avg, 880 in May–Jun 2026. "cancer alley" 880/mo (D14, retired by owner).
- **Water:** "is new orleans tap water safe" 50/mo; named small systems can be large ("cheniere drew water system" 880/mo US), and tapwaterdata.com takes them.
- **Not answered:** Dec 2026 isn't in the volume data, so the Dow story spike is absent. Competitor ranked keywords for recallcheck.net returned no Louisiana rows; ProPublica rows were unrelated (nursing boards, nonprofits). The AI-mention search for "louisiana chemical plant" returned off-topic prompts ($0.077), so AI citations stay `unmeasured`.
