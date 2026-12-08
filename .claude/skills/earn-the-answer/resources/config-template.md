# Earn the Answer · Project Config

Copy this file to `docs/earn-the-answer/config.md` at the start of a project. Agents read this before running metered lookups, contacting external parties, editing analytics, or deploying.

## Site & Scope

- **Project name:** `<project-name>`
- **Primary domain:** `https://example.com`
- **Site mode:** `existing` *(use 3.1A)* | `prelaunch` *(use 3.1B)*
- **Primary market / geography:** `<e.g., US / New Orleans, LA>`
- **Seasonality:** `<e.g., year-round | peak in Feb>`
- **Target surfaces:** `HTML`, `JSON-LD` *(add as applicable: `llms.txt`, `REST API`, `MCP`, `.ics / feeds`)*
- **Primary user action (value capture):** `<e.g., run calculator, subscribe to calendar, submit quote, sign up>`

## Standing Authorization Gates

Set each gate explicitly to `allowed`, `ask-first`, or `never`:

| Gate | Status | Notes / Cap |
| --- | --- | --- |
| **Metered research APIs** (Treg, DataForSEO, etc.) | `ask-first` | Max per run: `$5.00` · Monthly cap: `$25.00` |
| **Analytics / tracking edits** | `ask-first` | Allowed hosts: `example.com` (never log local/preview) |
| **External outreach** (emailing/calling organizations) | `never` | Draft messages only; owner sends |
| **Production deploys** | `ask-first` | PRs target `main`; verify after deploy |
| **Live form / checkout submissions during UX tests** | `never` | Stop before submitting real leads/orders |

## Connected Tools & Data Sources

| Capability | Tool / Source | Status |
| --- | --- | --- |
| Search Console | `<e.g., GSC / OpenSEO / none>` | `<connected | manual export | unavailable>` |
| Keyword / AI volume | `<e.g., Treg DataForSEO / none>` | `<connected | unavailable>` |
| AI citation tracking | `<e.g., DataForSEO LLM Responses / manual sample>` | `<connected | manual>` |
| Web analytics | `<e.g., Umami / GA4 / none>` | `<connected | unavailable>` |
| Primary evidence repos | `<e.g., local DB, official docs, gov URLs>` | `<available>` |

## Review Cadence

- **Default post-release review window:** `14 days` (or minimum exposure threshold: `<N eligible visits>`)
- **Evidence recheck cadence:** `<e.g., monthly | weekly in peak season>`
