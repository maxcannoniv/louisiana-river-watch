# Opportunity Map

Canonical decision spine for Earn the Answer. Keep Decision IDs (`D1`, `D2`, …) stable across all stages. Never delete a row—mark retired decisions `retired` with date and reason.

Include both **existing-footprint** decisions (what the site already targets) and **whitespace** decisions (untapped audiences, adjacent lifecycle questions, competitor gaps, and net-new site areas the site misses today).

Keep the index table narrow and scannable (≤ 6 short columns). Put detailed notes, caveats, and URLs in the per-ID cards below.

**Last updated:** `YYYY-MM-DD` · **Current stage:** `1.1`

## Decision Index

| ID | User decision | Demand signal | Coverage / Route | Evidence & readiness | Destination & status |
| --- | --- | --- | --- | --- | --- |
| D1 | `<existing-footprint decision>` | `unknown` | `partial` / `evidence` | `E1` · `Needs verification` | `<existing /path>` · `planned` |
| D2 | `<whitespace / net-new decision>` | `unknown` | `missing` / `evidence` | `U1` · `Needs collection` | `<proposed new /path or tool>` · `planned` |

---

## Decision Cards

### D1 · `<Full user decision>`
- **Origin:** `existing-footprint`
- **Audience / market:** `<who and where>`
- **Demand (source, unit, period):** `unknown` *(hypotheses: `<2-3 example queries or AI prompts>`)*
- **Owned vs outside:** Owned `<url>` (`partial`) · Outside `<strongest URL>` · Visibility `unknown`
- **Gap route & evidence:** `evidence` · Refs: `E1` (`Needs verification`) · Recheck: `<trigger>`
- **Home & next action (2.1):** `<existing page/section>` (`existing`) · Entry: `<entry page -> link text>` · User next step: `<action>`
- **Audits (2.2 / 2.3):** Crawler `untested` · Mobile user `untested`
- **Release & outcome (3.x):** `W1` (`releases/YYYY-MM-DD-slug.md`) · Status `planned` · Decision `pending`

### D2 · `<Full net-new / whitespace user decision>`
- **Origin:** `whitespace` *(discovered via `<audience brainstorm | competitor gap | keyword expansion | PAA | Reddit/community>`)*
- **Audience / market:** `<untapped segment or geo>`
- **Demand (source, unit, period):** `unknown` *(hypotheses: `<2-3 example queries or AI prompts>`)*
- **Owned vs outside:** Owned `none` (`missing`) · Outside `<competitor, forum, or gov URL>` · Visibility `unknown`
- **Gap route & evidence:** `evidence` · Refs: `U1` (`Needs collection`) · Recheck: `<trigger>`
- **Home & next action (2.1):** `<proposed new hub, page, dataset, or tool>` (`proposed`) · Entry: `<entry page -> link text>` · User next step: `<action>`
- **Audits (2.2 / 2.3):** Crawler `untested` · Mobile user `untested`
- **Release & outcome (3.x):** `W2` (`releases/YYYY-MM-DD-slug.md`) · Status `planned` · Decision `pending`
