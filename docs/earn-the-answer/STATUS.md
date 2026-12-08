# Earn the Answer · Status Dashboard

**Project:** Louisiana River Watch · **Domain:** https://louisianariverwatch.com  
**Last updated:** 2026-12-08 · **Active stage:** 3.2A (W1 live; W2–W4 in PR #15)

Stage 1 (1.1 ✓ · 1.2 ✓ · 1.3 ✓) → Stage 2 (2.1 ✓ · 2.2 ✓ · 2.3 ✓) → Stage 3 (3.1A ✓ · 3.2A ⏳ · 3.2B)

## Top Priorities Right Now

1. **D6 · NRC record pages** — W1 live 2026-12-08; 20/20 sampled sitemap NRC URLs now 200 · *Next:* Day +14 review 2026-12-22
2. **D5/D9 · LDEQ documents on facility pages** — 473k listings already collected, none on the site · *Next:* W4
3. **D1 · Dow page** — complete, but indexing unknown · *Next:* owner checks Search Console URL Inspection
4. **D3–D6 titles** — most titles 61–146 chars, figure gets cut off · *Next:* owner OKs title pattern (W3)

## Top Net-New Growth Bets (Whitespace & Unique Sources)

1. **D9 · LDEQ document listings per facility** — data in DB, not crawlable anywhere else · *Unique source:* U2
2. **D8 · River-fed drinking water systems** — the question the Dow page says it has not answered · *Unique source:* U1
3. **D10 · LDEQ monthly enforcement table** — only monthly PDFs exist today · *Unique source:* U3
4. **D13 · CSV downloads** — gives reporters and AI assistants a citable dataset · *Unique source:* U4

## Decisions / Approvals Needed From Owner

- [x] Merge W1 PR (merged 2026-12-08)
- [x] Title pattern (W3): owner said go with the recommendation, conservative
- [ ] Merge PR #15 (W2 source line, W3 titles, W4 LDEQ documents)
- [ ] Wording for a drinking-water page that lists systems and links their reports (W7)
- [x] "Cancer Alley" corridor page (W11): not pursued, owner prefers not to use the term
- [ ] Share Search Console data (export or access) so demand cells stop being `unknown`
- [ ] Optional: approve ~$1 of keyword/AI-volume lookups (no tool connected yet)

## Ready to Ship

- PR #15: W2 Dow source line · W3 short titles · W4 LDEQ documents
- Next: W5 CSV downloads · W6 parish near summary · W12 llms.txt · W7 drinking water (needs SDWIS pull)

## Live & Awaiting Review

| Work ID | Decision(s) | Live URL | Launch date | Review date | Primary metric |
| --- | --- | --- | --- | --- | --- |
| W1 | D6, D2 | /sitemap.xml | 2026-12-08 | 2026-12-22 | GSC "Page with redirect" count |

## Audit & Data History (Dated Snapshots)

| Date | Type | File | Headline / Delta vs Previous |
| --- | --- | --- | --- |
| 2026-12-08 | Demand plan | `data/2026-12-08-demand-plan.md` | no volume data available; 5-step plan |
| 2026-12-08 | Coverage | `audits/2026-12-08-coverage.md` | 4 complete, 5 partial, 5 missing of 14 decisions |
| 2026-12-08 | Crawler | `audits/2026-12-08-crawler.md` | 3,629 sitemap URLs redirect; long titles template-wide |
| 2026-12-08 | Mobile UX | `audits/2026-12-08-mobile-user.md` | 4 complete, 1 partial, 1 blocked; no sideways scroll |
