# Earn the Answer · Project Config

## Site & Scope

- **Project name:** Louisiana River Watch
- **Primary domain:** https://louisianariverwatch.com
- **Site mode:** `existing` *(use 3.1A)* · live since 2026-12-08, whole site indexable (`INDEXING=on`)
- **Primary market / geography:** US · Louisiana river parishes (East Baton Rouge to Plaquemines, 11 parishes)
- **Seasonality:** year-round; news-driven spikes (e.g. Dow/Union Carbide 1,4-dioxane story, 2026-12-07); TRI data drops each year (~July–Oct)
- **Target surfaces:** `HTML`, `JSON-LD`, `sitemap.xml`, `robots.txt` (no `llms.txt`, API or MCP yet)
- **Primary user action (value capture):** open the source record behind a figure; browse a facility, parish or chemical; Near-me lookup; report a correction via /contact. No ads, no sales.
- **Editorial rules that override SEO advice:** straight data reporting only, no opinion or framing; never rank facilities; attribute every figure to its source; no wording implying wrongdoing; label anything unconfirmed. (Owner decisions, 2026-12-08.)
- **Measured sitemap size (2026-12-08, live):** 15,097 URLs: 11 hubs + 2 topic pages + 183 facilities + 12 parish URLs + 237 chemicals + 8,260 TRI + 2,768 ECHO + 3,629 NRC records.

## Standing Authorization Gates

| Gate | Status | Notes / Cap |
| --- | --- | --- |
| **Metered research APIs** (Treg, DataForSEO, etc.) | `ask-first` | None connected. No budget set. |
| **Analytics / tracking edits** | `ask-first` | Cloudflare Web Analytics beacon exists behind `CF_BEACON_TOKEN` (cookie-free); token not set as of 2026-12-08 |
| **External outreach** (agencies, utilities, reporters) | `never` | Draft only; owner sends |
| **Production deploys** | `ask-first` | Railway `site` deploys from `main`; merging a PR = deploy |
| **Live form submissions during UX tests** | `never` | Don't submit /contact |

## Connected Tools & Data Sources

| Capability | Tool / Source | Status |
| --- | --- | --- |
| Search Console | GSC property in owner's main Google account | `unavailable` to agents (connected browser is a different account) |
| Keyword / AI volume | none | `unavailable` |
| AI citation tracking | none | `unavailable` (manual sample possible) |
| Web analytics | Cloudflare Web Analytics (beacon not enabled); Railway HTTP logs | `logs only` |
| Primary evidence repos | Postgres (TRI, ECHO, NRC, LDEQ EDMS listings, inspections, DMR); EPA/LDEQ/NRC sites | `available` (gov sites reachable from Railway and owner's Chrome, not from the cloud sandbox) |

## Review Cadence

- **Default post-release review window:** 14 days
- **Evidence recheck cadence:** TRI yearly (national analysis release); ECHO/NRC/EDMS daily via collector; hand-entered Dow page figures on each TRI release
