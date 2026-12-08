# Release · W1 · Sitemap NRC URLs and redirects

**Status:** PLAN ONLY: code ready in PR, not deployed. Railway deploys `main`; merging the PR deploys it.

- **Decisions:** D6 (NRC record detail), D2 (Near me)
- **Change:**
  - `src/site/db.ts` `sitemapIds()`: NRC rows return `incident_at::date` so the sitemap path matches the canonical `/records/nrc/{id}-{type}-{city}-{date}`.
  - `src/site/server.ts`: sitemap passes the date; record, facility and old-feed redirects use `SITE_URL` instead of the proxied request URL.
  - `src/site/near.ts`, `src/site/bigpicture.ts`, `src/site/db.ts` (map query): NRC links include the incident type.
- **Hypothesis:** If sitemap and internal NRC links point straight at the canonical URL, we expect crawlers to fetch and index NRC record pages without a redirect hop, because 24% of the sitemap currently points at redirects.
- **Baseline:** 3,629 of 15,097 sitemap URLs redirect (live sample, 2026-12-08). Index coverage: `unmeasured` (Search Console not accessible to the agent; owner can read Pages → "Page with redirect" count).
- **Local verification (2026-12-08):** `audit_urls.py --sitemap` on sample data: 39/39 sitemap URLs 200, 0 redirects (before: 2 NRC URLs redirected). NRC links from /near, /parishes/st-charles and /records all 200.
- **Post-deploy checks:** 20 random sitemap NRC URLs → 200 directly; `curl -I` an old NRC URL → single 301 to `https://`; Railway logs: 301 share for `/records/nrc/` drops.
- **Review:** Day +14 (2026-12-22): Search Console "Page with redirect" count and indexed NRC pages. Verdict: `pending`.
