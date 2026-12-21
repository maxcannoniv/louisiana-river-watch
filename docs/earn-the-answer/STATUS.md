# Earn the Answer · Status Dashboard

**Project:** Louisiana River Watch · **Domain:** https://louisianariverwatch.com  
**Last updated:** 2026-12-21 · **Active stage:** Stage 2 done (2026-12-21); paused before 3.1A site code

Run 2: Stage 1 (1.1 ✓ · 1.2 ✓ · 1.3 ✓) → Stage 2 (2.1 ✓ · 2.2 ✓ · 2.3 ✓) → Stage 3 (3.1A · 3.2A · 3.2B)  
Run 1 (2026-12-08): all of Stage 1–2 and 3.1A done; W1–W4 shipped.

## Top Priorities Right Now

1. **D5 · Plant look-up on facility hubs** — hubs now carry plant-name queries alone; they had 749 impr but 2 clicks at pos 18 · *Next:* 1.2 coverage audit of the hub template
2. **D15 · Small water system violations** — 17.6% of clicks came from two mobile-home-park water systems, on pages now noindexed · *Next:* 1.2 sizes it; 2.1 decides on a per-system hub
3. **D1 / D12 · Topic pages** — the only pages with steady clicks (8 of 98 impr) · *Next:* pick the next story topic in 1.2
4. **Recovery check** — re-pull Search Console ~Jan 5 for Dec 22 – Jan 4

## Top Net-New Growth Bets (Whitespace & Unique Sources)

1. **D17 (`whitespace`) · What is happening at that plant right now** — incident pages that join NRC calls to LDEQ incident reports · *Unique source:* U5
2. **D16 (`whitespace`) · Proposed plants, LNG and CO2 wells near me, with hearing dates** · *Unique source:* U7
3. **D20 / D19 (`whitespace`) · Alerts and AI/newsroom access** — an owned audience and dated archive a new scraper can't backfill · *Unique source:* U6
4. **D18 (`whitespace`) · Fish and swim advisories by water body** · *Unique source:* U9

## Decisions / Approvals Needed From Owner

- [x] Step 1.2 with free sources (approved 2026-12-21)
- [x] Treg approved with a $5 total cap (2026-12-21)
- [x] Treg connected 2026-12-21 (free credit; $0.39 spent, $0.61 left)
- [x] Step 1.3 (approved 2026-12-21)
- [x] Keep weekly backups for good (U6): R2 bucket `river-watch-backups` + collector S3_* vars set 2026-12-21; bucket copies are never pruned (no code change)
- [x] Dow-page tap-water testing line (E11): PR 50, approved 2026-12-21
- [x] Stage 2 (approved 2026-12-21)
- [x] 3.1A approved 2026-12-21, in PR 51: W13 `/sites/` index gate (5,114 → ~1,800 indexed), W14 chemical-page Dataset JSON-LD, W15 facility "This year" box + plain-words product line
- [ ] Optional: verify louisianariverwatch.com in Bing Webmaster (free; unlocks Bing data and its keyword tool)
- [ ] Carried over from run 1, still open: W7 drinking-water wording, W5 CSV downloads, W12 llms.txt

## Ready to Ship

- W13 · D5, D15 · `/sites/` index gate (≥2 formal, any penalty, or ≥10 listings) · PR 51 · see `audits/2026-12-21-crawler.md`
- W14 · D4 · Dataset JSON-LD on chemical pages · PR 51
- W15 · D5, D17 · facility "In the last 12 months" box · PR 51 (product line dropped: no product data) · see `audits/2026-12-21-mobile-user.md`
- Next after these: `/water-systems` (D15), `/proposed` (D16), `/fish-advisories` (D18) per `content-tree.md`

## Live & Awaiting Review

| Work ID | Decision(s) | Live URL | Launch date | Review date | Primary metric |
| --- | --- | --- | --- | --- | --- |
| W1 | D6, D2 | /sitemap.xml | 2026-12-08 | 2026-12-22 | superseded by PR 47 (records noindex) |
| PR 47 | D3–D6 | /sitemap-pages.xml | 2026-12-21 | 2027-01-05 | GSC impressions on hub pages |

## Audit & Data History (Dated Snapshots)

| Date | Type | File | Headline / Delta vs Previous |
| --- | --- | --- | --- |
| 2026-12-08 | Demand plan | `data/2026-12-08-demand-plan.md` | no volume data available; 5-step plan |
| 2026-12-08 | Coverage | `audits/2026-12-08-coverage.md` | 4 complete, 5 partial, 5 missing of 14 decisions |
| 2026-12-08 | Crawler | `audits/2026-12-08-crawler.md` | 3,629 sitemap URLs redirect; long titles template-wide |
| 2026-12-08 | Mobile UX | `audits/2026-12-08-mobile-user.md` | 4 complete, 1 partial, 1 blocked; no sideways scroll |
| 2026-12-11 | GSC | `data/2026-12-11-gsc-snapshot.md` | 382 impr, 24 clicks; plant + town queries |
| 2026-12-21 | Evidence | `evidence.md` | E7–E11 added; U7, U8, U9 ready; moat ranking |
| 2026-12-21 | Demand (Treg) | `data/2026-12-21-demand.csv` | plant names 10–1,600/mo LA; carbon capture 390; topics ≤20 |
| 2026-12-21 | Coverage | `audits/2026-12-21-coverage.md` | 15 decisions checked; AI answers unmeasured; new D21 (RMP) |
| 2026-12-21 | Demand + GSC | `data/2026-12-21-demand-plan.md`, `data/2026-12-21-gsc-pages.csv` | 4,527 impr, 74 clicks; 75% of impr on now-noindexed records; 6 new decisions |
| 2026-12-21 | Content tree | `content-tree.md` | statewide tree; URL budget 6,012 → ~2,900; `/sites/` gate; 3 new hubs |
| 2026-12-21 | Crawler | `audits/2026-12-21-crawler.md`, `audits/2026-12-21-urls.csv` | 80/80 OK; records noindex verified; `/sites/` 5,114 thin (37% no formal action) |
| 2026-12-21 | Mobile UX | `audits/2026-12-21-mobile-user.md` | no sideways scroll; facility first screen lacks "what it makes" and "this year" |
