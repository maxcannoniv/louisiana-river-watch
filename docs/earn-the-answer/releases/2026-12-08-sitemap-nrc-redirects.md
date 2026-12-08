# Release · W1 · Sitemap NRC URLs and redirects

**Status:** live. Merged as PR #14 (commit edf3eda), Railway deploy 5a095ebc succeeded 2026-12-08 22:24 UTC.

- **Decisions:** D6 (NRC record detail), D2 (Near me)
- **Change:**
  - `src/site/db.ts` `sitemapIds()`: NRC rows return `incident_at::date` so the sitemap path matches the canonical `/records/nrc/{id}-{type}-{city}-{date}`.
  - `src/site/server.ts`: sitemap passes the date; record, facility and old-feed redirects use `SITE_URL` instead of the proxied request URL.
  - `src/site/near.ts`, `src/site/bigpicture.ts`, `src/site/db.ts` (map query): NRC links include the incident type.
- **Hypothesis:** If sitemap and internal NRC links point straight at the canonical URL, we expect crawlers to fetch and index NRC record pages without a redirect hop, because 24% of the sitemap currently points at redirects.
- **Baseline:** 3,629 of 15,097 sitemap URLs redirect (live sample, 2026-12-08). Index coverage: `unmeasured` (Search Console not accessible to the agent; owner can read Pages → "Page with redirect" count).
- **Local verification (2026-12-08):** `audit_urls.py --sitemap` on sample data: 39/39 sitemap URLs 200, 0 redirects (before: 2 NRC URLs redirected). NRC links from /near, /parishes/st-charles and /records all 200.
- **Post-deploy checks:** 20 random sitemap NRC URLs → 200 directly; `curl -I` an old NRC URL → single 301 to `https://`; Railway logs: 301 share for `/records/nrc/` drops.
- **Live verification (2026-12-08 ~22:35 UTC, owner's browser):** sitemap still 15,097 URLs; NRC URLs now end in the incident date; 20 of 20 sampled NRC sitemap URLs return 200 with no redirect; the old URL `/records/nrc/1335306-fixed-geismar` now follows to the https canonical (before the fix the same fetch failed). PASS.
- **Review:** Day +14 (2026-12-22): Search Console "Page with redirect" count and indexed NRC pages. Verdict: `pending`.
