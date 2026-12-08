# Tool Adapters & Tiered Research Strategy

Earn the Answer works with whatever tools are connected in the current environment—from zero-API public audits up to metered keyword, SERP, and AI-citation APIs. Never fail a step just because one vendor is unavailable, and never fabricate metrics when a tool is missing.

## Lookup Priority (Always Follow This Order)

### Tier 1 · Connected First-Party & Catalog Tools (Use First)
Check what is already connected in your session before proposing paid calls:
- **Search visibility:** Google Search Console, Bing Webmaster Tools, OpenSEO, or connected SEO MCP servers.
- **User behavior:** GA4, Umami, Plausible, PostHog, or server/CDN logs.
- **Unified tool catalogs (e.g., Treg):** If Treg is connected—or when planning research via its public catalog (`https://treg.to/` and `https://treg.to/llms.txt`)—search by **both Discovery/Expansion jobs and Validation jobs** (never validate only seeds reverse-engineered from your existing sitemap):
  - **Expansion / Whitespace Discovery (find what you didn't think to ask):**
    - *"related keywords"* / *"keyword suggestions"* / *"keyword ideas"* (e.g., DataForSEO Labs `keyword_suggestions`, `related_keywords`) to expand beyond existing site vocabulary
    - *"competitor ranked keywords"* / *"domain intersection"* (e.g., DataForSEO Labs `ranked_keywords` on 2–3 local or category incumbents) to expose high-CPC/high-volume topics competitors win and this site misses
    - *"autocomplete"* / *"People Also Ask"* (e.g., Serper, cloro) to harvest real user questions and sub-intents
  - **Validation & Citation Measurement:**
    - *"batch monthly search volume by location"* (e.g., DataForSEO Google Ads volume across national + local markets, with 12–24 mo seasonal history)
    - *"AI keyword search volume"* (modeled AI-tool demand to compute AI-to-Google ratio per decision)
    - *"SERP results"* / *"AI responses"* (e.g., DataForSEO SERP & LLM Responses, cloro Google AIO)
  - Always verify exact tool ID, required inputs, geographic granularity, output fields, access status, and pricing unit. Distinguish a callable tool from a public listing.
- **Internal sources of truth:** Local databases, repos, support tickets, operational logs, and primary documentation.

### Known CLI Quick-Reference (Avoid Blind Probing)
Check these exact binary names and lookup patterns before guessing commands or paths:

| Tool | Binary / Path | First check & safe usage pattern |
| --- | --- | --- |
| **OpenSEO** | `seo` *(not `openseo`)* | `seo doctor` → `seo sites` → `seo gsc-query --site sc-domain:<domain> --start-date YYYY-MM-DD --end-date YYYY-MM-DD --dimensions page\|query --json`; diagnostics: `seo export diagnose`; IndexNow: `seo indexnow setup\|verify\|submit`. |
| **Treg** | `treg` *(check `~/.local/bin/treg` if missing from `PATH`)* | **Always** run `treg catalog search "<job>"` and `treg catalog get <tool-id>` *before* calling `treg call` so you use the exact verified route path, parameters, and pricing unit (never guess provider URLs). |
| **Web Analytics** | Umami / GA4 / Plausible / PostHog | Check early whether programmatic read access is configured; if tracking-only, note `API read unconfigured` in `config.md` so Step 3.2A plans the baseline honestly. |
| **Cloudflare / Deploy** | `wrangler` (or `npx wrangler`) | Check `wrangler whoami` or `npx wrangler deployments list` before assuming deploy auth works in a fresh worktree. |

### Tier 2 · Free Public & Direct Inspection (Zero Metered Cost)
Always run free checks before spending budget:
- Live HTTP & HTML inspection (`scripts/audit_urls.py --csv-out docs/earn-the-answer/audits/YYYY-MM-DD-urls.csv`), sitemap XML, `robots.txt`, JSON-LD, `llms.txt`, `llms-full.txt`, OpenAPI/MCP inspection.
- Real browser / mobile viewport walkthrough (`~390×844`) for Step 2.3.
- Public primary sources (official government records, organizer sites, product docs, pricing pages, public registries).
- Public community discussions (Reddit, forums, reviews) to capture authentic user phrasing.

### Tier 3 · Metered / Paid Calls & Human-Gated Checks
Before running any metered API call:
1. Check `docs/earn-the-answer/config.md` for standing budget approval and per-run cap.
2. State the exact seed list or prompt set, target market, language, period, estimated cost, and how the result will change the map.
3. If unauthorized or above cap, stop and propose the run—do not execute it.

## Saving Dated Raw Data

Save raw tables as dated CSVs rather than pasting hundreds of rows into Markdown:
- Keyword & AI demand pulls → `docs/earn-the-answer/data/YYYY-MM-DD-demand.csv`
- Keyword expansion & competitor-gap pulls → `docs/earn-the-answer/data/YYYY-MM-DD-expansion.csv`
- AI citation runs → `docs/earn-the-answer/data/YYYY-MM-DD-citations.csv`
- URL/crawler checks → `docs/earn-the-answer/audits/YYYY-MM-DD-urls.csv`

## Metric Hygiene Rules

Keep these measures in separate columns and never combine them into a single number:

| Measure | What it actually represents | Common pitfall to avoid |
| --- | --- | --- |
| **Google search volume** | Modeled monthly search demand in a specific market | Don't sum pooled variants (e.g., singular/plural sharing one series). For seasonal topics, always inspect 12–24 month monthly series and peak month, not just yearly average. |
| **AI keyword volume** | Modeled estimate of how often a topic is asked in AI tools | Not 1:1 comparable with Google volume—use **ratios across decisions** (AI-to-Google ratio) to spot disproportionately conversational topics. |
| **Search Console impressions / clicks** | This site's *existing* visibility, not total market demand | Low impressions on a new or unindexed page does not mean low demand. |
| **AI citation rate vs read-not-cited** | Share of sampled answers citing our URL vs fetching our page and citing someone else | Report sample size, platform, date, and prompt set hash. Keep reads-without-citation separate from citations. |
| **User outcome rate** | Target actions divided by eligible users or sessions | Define numerator and denominator identically before and after release. |
