# Worked Example · Mardi Gras FYI (`mardigras.fyi`)

An anonymized/public reference showing how Earn the Answer ran on a live, seasonal, data-driven guide and MCP product (`mardigras.fyi`) in late 2026—including what worked and the failure modes that shaped v2 of this skill.

## Context
- **Site:** `mardigras.fyi` — New Orleans Mardi Gras 2027 schedule, route, rules, and local-advice guide (plus REST API, `.ics` feeds, and a public MCP server).
- **Starting point (Oct 16 baseline):** Domain Rating 0 vs incumbent `mardigrasneworleans.com` (DR 71). Across 145 questions × 5 engines (ChatGPT, Claude, Perplexity, Gemini, Google AI Overviews), AI answers were 67% correct / 17% error, and `mardigras.fyi` was cited in **1%** of answers (Gemini only).

## Stage 1 · Demand, Coverage & Evidence (Dec 1 Run)
- **Tool run (1.1):** Pulled 384 keywords across 18 user decisions via Treg (`dataforseo.google.keywords.volume` across US, Louisiana, and New Orleans DMA + DataForSEO AI keyword volume + Serper autocomplete + cloro PAA) for **\$0.44 total**.
- **Key insight from separating measures:**
  - *Joining/riding with a krewe (`D17`):* tiny Google search volume (190/mo US), but a **1.44 AI-to-Google ratio**—and zero coverage on the site.
  - *Paid grandstand seats (`D4`):* 22,730/mo US average (14,800 peak) with zero coverage.
  - *What closes on Mardi Gras Day (`D16`):* 570/mo, answerable in minutes from primary government bulletins.
- **Evidence verification (1.3):**
  - `E1` (grandstand seller pages): Discovered two seller sites sharing the same office address (`540 St. Charles Ave`) yet quoting conflicting prices (\$80 vs \$95 for Bacchus). Rather than guessing or stalling, the claim shipped as the verified `\$20–\$95` range covering both lists, with the conflict flagged for owner-approved verification.
  - `E3` (krewe membership pages): Read 7–12 Orleans krewe join pages directly, excluded 3 non-Orleans/Halloween krewes, and shipped real dues and deadlines.
  - **First answer worth publishing:** `D17` (krewe membership) won over `D4` despite smaller Google volume because it had the highest AI ratio, `Ready` primary evidence, zero unresolved conflicts, and no external outreach needed.

## Stage 2 · Architecture, Crawler & Mobile User Audits
- **2.1 Architecture:** Consolidated the curb checklist onto `/guide/along-the-route` and removed duplicate bag advice from `/guide/what-to-wear` (linking instead). Put a static walkable-neighborhood summary on `/guide/where-to-stay` so users and AI assistants get a quotable answer before clicking into the interactive address lookup at `/score`.
- **2.2 Crawler & cross-surface check:**
  - Verified 416/416 sitemap URLs returned HTTP 200 with self-referencing canonicals, one H1, and JSON-LD before JavaScript ran; 166/166 `llms.txt` URLs resolved.
  - Caught that cross-page JSON-LD `superEvent`/`subEvent` bare `@id` references made Google read "Unnamed item" Events → removed cross-page `@id` links.
  - Caught cross-surface drift: HTML and `llms.txt` showed Barkus at 1 p.m., while MCP still reported a 1 p.m. vs 2 p.m. conflict.
- **2.3 Mobile user check:** Caught sideways-scrolling guide tables, mid-word link breaks (`overflow-wrap: anywhere`), tap targets under `44 px`, missing real spaces before `AM/PM` in copied text/screen readers, and a contradictory two-line arrival note on day-before parades.

## Stage 3 · Ship, Instrument & Learn
- **Shipped (`3.2` Mode A):** Added `/guide/grandstands`, `/guide/join-a-krewe`, `/guide/family#kids`, Mardi Gras Day closures on `/days/mardi-gras-day`, mobile stacked tables, JSON-LD cleanup, and Umami click events (`calendar-add`, `score-submit`) scoped with `data-domains="mardigras.fyi"` so dev/preview never polluted production.
- **Anti-hedging fix:** Early pages buried usable prior-year parade times under "Time to be announced" or repeated "not confirmed yet" disclaimers. Switching to **answer plainly, caveat once** improved both mobile UX and eval accuracy.
- **Measured outcome (Dec 2 citation run, 104 prompts × 5 engines):**
  - **ChatGPT:** `0% → 20%` cited (#3 most-cited domain), plus **54 read-not-cited** (`72%` of prompts fetched `mardigras.fyi`).
  - **Perplexity:** `0% → 16%` cited.
  - **Gemini:** `6% → 7%` cited (#3 most-cited domain).
  - **Google AI Overviews / organic top-10:** `0%` (DR 0 authority wall—proving why `authority` needs its own gap route separate from on-page copy).
- **Measurement failure mode caught:** Two automated weekly judge runs hit an expired CLI OAuth token and silently wrote `0% correct / 0% error`—which directly motivated the **fail-closed measurement rule** in Step 3.2 Mode B.
