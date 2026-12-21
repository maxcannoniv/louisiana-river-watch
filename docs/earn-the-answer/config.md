# Earn the Answer · Project Config

## Site & Scope

- **Project name:** Louisiana River Watch
- **Primary domain:** https://louisianariverwatch.com
- **Site mode:** `existing` *(use 3.1A)* · live since 2026-12-08. `INDEXING=on`; since 2026-12-21 (PR 47) single-record pages are noindex and out of the sitemap (`INDEX_RECORDS=on` undoes it)
- **Primary market / geography:** US · all 64 Louisiana parishes (statewide since 2026-12-18; was 11 river parishes)
- **Seasonality:** year-round; news-driven spikes (e.g. Dow/Union Carbide 1,4-dioxane story, 2026-12-07); TRI data drops each year (~July–Oct)
- **Target surfaces:** `HTML`, `JSON-LD`, sitemap index (`/sitemap.xml` → `/sitemap-pages.xml`), `robots.txt`, IndexNow (no `llms.txt`, API or MCP yet)
- **Primary user action (value capture):** open the source record behind a figure; browse a facility, parish or chemical; Near-me lookup; report a correction via /contact. No ads, no sales.
- **Editorial rules that override SEO advice:** straight data reporting only, no opinion or framing; never rank facilities; attribute every figure to its source; no wording implying wrongdoing; label anything unconfirmed. (Owner decisions, 2026-12-08.)
- **Measured sitemap size (2026-12-21, live):** one file, ~1,100 hub URLs: 15 top-level and topic pages + 529 facilities + 64 parishes + ~290 chemicals + ECHO site hubs (count cut off when read; 120+). Was 15,097 URLs on 2026-12-08 and 41,885 on 2026-12-19.

## Standing Authorization Gates

| Gate | Status | Notes / Cap |
| --- | --- | --- |
| **Metered research APIs** (Treg, DataForSEO, etc.) | `allowed` within cap | Treg approved by owner 2026-12-21. Total cap **$5.00** (all runs); max **$2.00** per run; set `max_cost_usd` on every call. Log spend in `data/` notes. |
| **Analytics / tracking edits** | `ask-first` | Cloudflare Web Analytics live since 2026-12-10; owner's visits excluded (`?notrack=1`, `ANALYTICS_EXCLUDE_IPS`) |
| **External outreach** (agencies, utilities, reporters) | `never` | Draft only; owner sends |
| **Production deploys** | `ask-first` | Railway `site` deploys from `main`; merging a PR = deploy |
| **Live form submissions during UX tests** | `never` | Don't submit /contact |

## Connected Tools & Data Sources

| Capability | Tool / Source | Status |
| --- | --- | --- |
| Search Console | GSC property `https://louisianariverwatch.com/` via Windsor.ai (free plan, ~30 days of history; query rows omit anonymized queries) | `connected` |
| Bing Webmaster | Windsor `bing_webmaster` | `unavailable` (LRW not verified in Bing; returns NotAuthorized) |
| Keyword / AI volume | Treg (DataForSEO, Serpstat, AnyAPI tools) via claude.ai custom connector `https://treg.to/mcp/` | `connected` 2026-12-21 · free $1 credit, no card on file · spent $0.39, $0.61 left |
| AI citation tracking | none | `unavailable` (manual sample possible) |
| Web analytics | Cloudflare Web Analytics (beacon on; Bot Fight Mode on since 2026-12-18); Railway HTTP logs (7 days) | `connected` (dashboard, no agent API read here) |
| Primary evidence repos | Postgres (TRI, ECHO, NRC, LDEQ EDMS listings, inspections, DMR); EPA/LDEQ/NRC sites | `available` (gov sites reachable from Railway and owner's Chrome, not from the cloud sandbox) |

## Review Cadence

- **Default post-release review window:** 14 days
- **Evidence recheck cadence:** TRI yearly (national analysis release); ECHO/NRC/EDMS daily via collector; hand-entered Dow page figures on each TRI release
