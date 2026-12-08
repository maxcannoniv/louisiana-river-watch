---
name: earn-the-answer
description: >-
  Run the Earn the Answer three-stage pipeline to discover whitespace and user
  decisions, scout unique primary sources, build crawlable mobile-usable answers
  and tools, and measure outcomes across search engines and AI assistants. Use
  when auditing a site's search/AI visibility, discovering new content/keyword
  opportunities or audiences, brainstorming original data wedges, mapping
  content architecture, auditing crawlers or mobile UX, building an editorial
  backlog or prelaunch takeoff plan, or shipping and measuring answer-focused
  pages and tools.
---

# Earn the Answer

A reproducible, three-stage system for earning visibility and user action across search engines and AI assistants.

Start by checking project state, read **only the reference file for the active step**, write durable structured files on disk, and return a **1-screen Executive Brief** in chat.

---

## 1. Check Project State & Route to the Right Step

Look for `docs/earn-the-answer/` in the target workspace (create it from [resources/](./resources/) when starting a new project). Read `STATUS.md` and `config.md` first when present.

| State found (or user request) | Step to run | Read first |
| --- | --- | --- |
| New project, URL only, or user asks for demand research / new content opportunities | **1.1** Read the site, discover whitespace & plan demand research | [references/1.1-demand-research.md](./references/1.1-demand-research.md) |
| Starter demand map exists (or user asks for a coverage/visibility audit) | **1.2** Evaluate coverage & mine outside gaps | [references/1.2-evaluate-coverage.md](./references/1.2-evaluate-coverage.md) |
| Coverage audit exists with priority `evidence`, `authority`, or `whitespace` gaps | **1.3** Find the evidence & scout unique sources | [references/1.3-find-evidence.md](./references/1.3-find-evidence.md) |
| Opportunity + evidence map ready; need IA / destinations | **2.1** Give every answer a home | [references/2.1-give-answers-a-home.md](./references/2.1-give-answers-a-home.md) |
| Destinations chosen; need technical/crawler/surface check | **2.2** Follow a crawler | [references/2.2-follow-a-crawler.md](./references/2.2-follow-a-crawler.md) |
| Destinations chosen; need mobile UX & task verification | **2.3** Follow a user | [references/2.3-follow-a-user.md](./references/2.3-follow-a-user.md) |
| Stage 2 complete on an **existing site** | **3.1A** Work the existing site | [references/3.1a-work-existing-site.md](./references/3.1a-work-existing-site.md) |
| Stage 2 complete on a **new / prelaunch site** | **3.1B** Plan the takeoff | [references/3.1b-plan-takeoff.md](./references/3.1b-plan-takeoff.md) |
| Ready backlog item / takeoff package to ship OR live release to review | **3.2** Publish and learn (Mode A: Ship / Mode B: Review) | [references/3.2-publish-and-learn.md](./references/3.2-publish-and-learn.md) |

Also read [references/tool-adapters.md](./references/tool-adapters.md) whenever a step requires search volume, SERP, AI citation, analytics, or crawl data. For a worked end-to-end reference, see [examples/mardigras-fyi.md](./examples/mardigras-fyi.md).

---

## 2. Canonical Workspace State

Store durable outputs inside the target project under `docs/earn-the-answer/` so nothing gets stranded in chat transcripts or external artifacts:

```text
docs/earn-the-answer/
├── STATUS.md            # 1-page human dashboard (stage, priorities, blockers, audit log)
├── config.md            # Scope, standing permissions, budget cap, target surfaces, tools
├── opportunity-map.md   # Narrow 6-column index (D1, D2, ...) + compact per-ID detail cards
├── evidence.md          # Shared sources (E1, E2, ...) + per-decision plain-claim cards
├── content-tree.md      # Recommended hierarchy + URL destinations (from 2.1)
├── data/                # Dated raw datasets (YYYY-MM-DD-demand.csv, YYYY-MM-DD-citations.csv)
├── audits/              # Dated snapshots for longitudinal comparison:
│   ├── YYYY-MM-DD-coverage.md
│   ├── YYYY-MM-DD-crawler.md (+ YYYY-MM-DD-urls.csv)
│   └── YYYY-MM-DD-mobile-user.md
└── releases/            # One file per release or work item (YYYY-MM-DD-<slug>.md)
```

- **Stable IDs (strict vocabulary):** Assign `D1, D2, ...` for *all* decisions in `opportunity-map.md` (both `existing-footprint` and `whitespace`—never `W#` for opportunities), `E1, E2, ...` for verified sources and `U1, U2, ...` for unique primary-source wedges in `evidence.md`, and `W1, W2, ...` for work items in `releases/YYYY-MM-DD-backlog.md` (never `B#`). Never renumber existing IDs.
- **Dated snapshots (never overwrite history):** Every coverage, crawler, mobile UX, or data pull writes a new `YYYY-MM-DD-*` file under `audits/` or `data/`. When running a second snapshot on the same day (e.g., pre- vs. post-deploy), append a short label (`YYYY-MM-DD-post-deploy-urls.csv`). When a prior dated snapshot exists, include a short **Changes since `<prev-date>`** section at the top.
- **Parallel-worker hygiene:** When multiple agents or branches work concurrently, write **one file per release or audit** under `releases/` or `audits/`. Only a single coordinator updates `STATUS.md` and `opportunity-map.md`.
- **Keep tables and cards in sync & validate:** Whenever you update `opportunity-map.md`, `evidence.md`, or `releases/YYYY-MM-DD-backlog.md`, update **both** the top index table and the `### D#` / `### W#` cards below (plus `config.md` if site URL counts or tool connections changed), then run `python3 scripts/validate_map.py docs/earn-the-answer/`. *(Tip: project-local installs at `.agents/skills/earn-the-answer/` run scripts inside the workspace sandbox without elevated prompts.)*
- **Remote / VM fallback (when scripts are absent):** If `validate_map.py` or `audit_urls.py` is unavailable in a cloud VM, enforce the exact contract manually before finishing: `D#` IDs + `### D#` cards (`Origin: existing-footprint | whitespace`) in ≤ 6-column tables in `opportunity-map.md`; `E#`/`U#` cards in `evidence.md`; `W#` IDs in `releases/YYYY-MM-DD-backlog.md`; document `<title>` ≤ 60 chars on every new/edited page; and a dated `releases/YYYY-MM-DD-<slug>.md` release file whenever code ships (clearing any `PLAN ONLY` header).

---

## 3. Output & Readability Contract (3-Layer Format)

Comprehensive evidence belongs on disk; human clarity comes first everywhere. Never produce a single sprawling mega-document or stuff multi-sentence paragraphs into wide Markdown tables.

1. **Layer 1 · Chat reply — 1-Screen Executive Brief (~20–35 lines, ~250–350 words max):**
   End every step with a tight brief containing *only*:
   - **Stage Progress Bar (1 line):** e.g., `Stage 1 (1.1 ✓ · 1.2 ✓ · 1.3 ✓) → Stage 2 (2.1 ✓ · 2.2 ✓ · 2.3 ⏳) → Stage 3 (3.1A · 3.2A · 3.2B)` so the user always sees what ran and what remains.
   - **Headlines (3–5 short bullets):** the non-obvious findings with key numbers (and deltas vs. the prior dated run if one exists). Keep each bullet to 1–2 crisp sentences—never stuff multi-sentence paragraphs into a single bullet.
   - **Top 3–5 priority moves:** one scannable line each (`D# · Decision — why now · next step`).
   - **Net-new opportunities & unique sources (required in 1.1, 1.2, 1.3, 2.1, 3.1A):** 2–3 crisp bullets naming the biggest *missing* audiences, keyword clusters, new site areas/tools, or original data wedges worth creating—never let existing-site cleanup crowd out expansion.
   - **Decisions or approvals needed:** numbered, concrete choices (never buried in prose).
   - **Files written / updated:** clickable paths for drill-down.
   *(Never paste full multi-row ledgers or raw URL tables into chat.)*
2. **Layer 2 · Human Markdown on disk — Narrow Index + Bullet Cards:**
   - Keep `STATUS.md` to one scannable page.
   - Keep Markdown tables to **5–6 short columns** with concise cells (≤ ~8–10 words).
   - Put rich detail—claims, caveats, source conflicts, audit observations, exact edits—into **short per-ID bullet cards** (`### D4 · Paid grandstand seats`, `### E1 · Seller pages`) right below the index table.
3. **Layer 3 · Machine & spreadsheet data — Dated CSVs:**
   - Save raw keyword pulls, URL audit inventories (`scripts/audit_urls.py --csv-out`), and AI citation runs as dated CSVs under `data/` or `audits/` so they are easy to filter, diff, and chart across runs.

---

## 4. Non-Negotiable Operating Rules

These rules apply to every stage:

1. **Keep measures separate.** Never mix or equate Google search volume, Search Console impressions, modeled AI volume, AI citation rates, reads-without-citation, and referral visits. Report every metric with its source, unit, market, and period. Leave unavailable numbers `unknown`.
2. **Distinguish fact from inference.** Label proposed search terms, AI prompts, and causal explanations as hypotheses. Cite the inspected URL, report, or file behind every material observation.
3. **Answer plainly, caveat once.** Provenance exists to make answers trustworthy, not timid. Lead with the strongest supported answer and attach one plain qualification when a fact is tentative or scoped. Never bury a usable fact under repetitive hedging.
4. **Match source tier to claim type.** Live operational facts (schedules, prices, rules, availability, policies) require primary sources. Background or historical context may cite attributed, reputable secondary sources when no primary record exists. Never pick a winner when primary sources conflict—record both and flag the conflict.
5. **Respect authorization gates.** Check `docs/earn-the-answer/config.md` before spending metered API credits, contacting external organizations, modifying analytics, or deploying to production. If a gate is unset, stop and ask.
6. **Fail closed on measurement.** Never report `0%` or "no change" when credentials expired, an automated judge failed, or instrumentation is missing. Mark the check `failed` or `unmeasured` and record the exact blocker.
7. **Deterministic checks over eyeballing.** For Step 2.2 and Step 3.2 verification, run [scripts/audit_urls.py](./scripts/audit_urls.py) against live or local URLs to verify HTTP status, single-hop `301`/`308` redirects (`--redirects`), canonicals, H1s, document `<title>` lengths, JSON-LD, robots directives, sitemap/`noindex` conflicts, and `llms.txt` links—and pass `--compare <prev-urls.csv>` when a prior snapshot exists.
8. **Pace by stage boundaries.** Unless the user explicitly asks to batch straight through, pause for a quick checkpoint after **Step 1.1** (tool/budget gate), after **Stage 2** (`2.1` + `2.2` + `2.3` complete, before writing `3.1A` or editing site code), and before **Step 3.2A** production deploy. Never finalize `3.1A` before `2.3` completes.
9. **Think outside-in, not just inside-out.** An existing site's navigation and sitemap are a starting point, never the boundary of the opportunity map. Every Stage 1 discovery run must aggressively research *beyond* the current footprint—via keyword expansion, competitor-gap pulls, People Also Ask, and community mining—to surface untapped audiences, `missing` decisions, new site areas/tools, and unique primary sources competitors do not publish.
10. **Single source of truth for prose vs. data.** Never hardcode derived counts, percentages, medians, date math, or filtered directory lists inside FAQ/body prose when a structured data module, JSON/CSV file, or build-time token system exists—preserve and wire existing data tokens/imports instead of replacing them with hardcoded numbers (and test negative, zero, and overflow inputs on every calculator) so published prose can never contradict its own table or cited source.
