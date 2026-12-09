# Weekly Status Report and Risk Log

| | |
|---|---|
| **Document** | Weekly Status & Risk Log (Deliverable 5 of 9) |
| **Author** | [Intern Name] → [Mentor Name] |
| **Cadence** | Every [Friday], before the 1:1 |

Part A is a **blank template** to copy each week. Part B is a **filled-in example (Week 7)** based on
real events in this project. Part C is the **Risk Log**, kept as one living table across all weeks.

---

## Part A: Weekly report template (copy this each week)

```markdown
# Weekly Status: Week [N] ([start date] – [end date])

**Overall status:** 🟢 Green / 🟡 Amber / 🔴 Red: [one sentence why]

| Area | Status | Comment |
|---|---|---|
| Scope | 🟢/🟡/🔴 | |
| Schedule | 🟢/🟡/🔴 | |
| Quality | 🟢/🟡/🔴 | Tests passing: [n]/[n] |

## Completed this week
- [Outcome, not activity: "Alerts can be resolved by Planners (tested)"]

## In progress
- [Item]: [% or next concrete step], expected [day]

## Planned for next week
- [Item]

## Blockers needing manager action
| Blocker | Impact if unresolved | What I need | From whom | By when |
|---|---|---|---|---|

## Risks changed this week
- [Risk ID]: [new / raised / lowered / closed]: [why]

## Metrics
- Tests: [n] passing · Accessibility violations: [n] · Open bugs: P0 [n] / P1 [n] / P2 [n] / P3 [n]
```

**Status definitions:** 🟢 on track · 🟡 at risk, recoverable without help · 🔴 off track or needs a decision from the manager.

---

## Part B: Example, Week 7

# Weekly Status: Week 7 ([dates])

**Overall status:** 🟡 **Amber**: the build is complete and tested, but a live LLM test is waiting on an API key and the KPI formulas still need Finance sign-off.

| Area | Status | Comment |
|---|---|---|
| Scope | 🟢 | All 7 feature areas built; Phase 2 items agreed in the charter |
| Schedule | 🟢 | Week 8 reserved for QA documentation, handover and the presentation |
| Quality | 🟢 | 166 / 166 automated tests passing; 0 accessibility violations |

### Completed this week
- AI Insights: daily summary and "Ask your inventory" chat, with every answer showing the data it used and a review-before-acting label.
- Real LLM provider (Claude via the official SDK), with automatic fallback to the offline assistant if the AI service fails, tested with a simulated network.
- Fixed a design flaw found in testing: resolved alerts no longer reappear within 24 hours.
- Accessibility audit (axe) on every page and interaction state: 3 issue types found and fixed → **0 violations**; checks added to the test suite.
- Performance: initial download reduced **60%** (206 kB → 83 kB compressed) by loading pages on demand.

### In progress
- QA test plan and data reconciliation document: reconciliation queries written and passing; writing up (due Tue).

### Planned for next week
- QA and reconciliation report, user manual, deployment runbook.
- Final report and demo rehearsal (target: Thu).

### Blockers needing manager action
| Blocker | Impact if unresolved | What I need | From whom | By when |
|---|---|---|---|---|
| No Anthropic API key | Can't demo the live LLM; would demo the offline assistant only | Company API key (or approval to demo offline only) | [Manager] | Wed |
| KPI formulas not yet validated | Numbers in the final presentation may be challenged | 30-min review of the KPI Dictionary (`02` §5) | Finance: [Name] | Thu |

### Risks changed this week
- R-04 (AI makes up numbers): **lowered**. Grounding plus tests prove answers only name items from the data provided.
- R-09 (LLM cost/rate limits): **new**. Mitigated with a per-user rate limit and the offline fallback.

### Metrics
Tests: 166 passing · Accessibility violations: 0 · Open bugs: P0 0 / P1 0 / P2 0 / P3 1 (phone access blocked by Wi-Fi client isolation, see R-12)

---

## Part C: Risk Log (living register)

**Likelihood / Impact:** H = High, M = Medium, L = Low. **Score** = the higher of the two, raised one level if both are H.

| ID | Risk | Likelihood | Impact | Mitigation plan | Owner | Status |
|---|---|---|---|---|---|---|
| R-01 | **No access to real ERP/WMS data** during the internship; dashboard runs on simulated data | H | M | Realistic simulated dataset (90 days of movements, deterministic); integration design documented for Phase 2 (`03` §3.2) | Intern | Accepted |
| R-02 | **Schema mismatch** when real ERP/WMS data is connected (different SKU codes, units, location IDs) | M | H | Staging tables + validation + mapping table for SKUs/locations; reject and review invalid rows | Tech lead | Open (Phase 2) |
| R-03 | **KPI definitions disputed** by Finance/Ops (e.g. turnover at cost vs at price) | M | H | KPI Dictionary with formulas and worked examples; sign-off before the presentation | Intern + Finance | Open |
| R-04 | AI assistant **invents numbers** or misleads users | M | H | Server picks and fetches all facts; AI only writes the wording; "data used" panel; review label; tests check grounding | Intern | Mitigated |
| R-05 | **Missing historical records**: reserved quantities aren't stored historically, so "30 days ago" comparisons approximate | H | L | Documented as a known limitation; store daily snapshots in Phase 2 | Intern | Accepted |
| R-06 | **Upstream API rate limits** when syncing from ERP/WMS | M | M | Incremental batch every 15 min; back-off retries honouring `Retry-After`; off-peak full reloads | Tech lead | Open (Phase 2) |
| R-07 | **Stale data** shown without users noticing (sync job stops) | M | H | Sync-run log, "data as of" time on every page, stale-data banner after 30 min, alert to support | Tech lead | Open (Phase 2) |
| R-08 | **SQLite limits** (single writer, one server) under real load | L (demo) / H (prod) | M | Prisma makes moving to PostgreSQL a configuration + migration change; planned before production | Tech lead | Open |
| R-09 | **LLM cost and rate limits** | M | M | Per-user limit (20/min); summaries cached 15 min; off-topic questions never reach the LLM; offline fallback | Intern | Mitigated |
| R-10 | **Security**: secrets leaked in repo or screenshots | L | H | `.env` git-ignored; `.env.example` has no secrets; secret scan before commits; demo-only passwords | Intern | Mitigated |
| R-11 | Login token stored in browser `localStorage` (readable by scripts if an XSS bug existed) | L | M | React escapes all output; AI text rendered as plain text; move to httpOnly cookies before production | Tech lead | Open |
| R-12 | **Demo fails on presentation day** (Wi-Fi blocks device-to-device access; ports in use; Windows script policy) | M | H | Present from the laptop itself; rehearse; use `npm.cmd`; troubleshooting table in README; screenshots as backup | Intern | Open |
| R-13 | **Key-person dependency**: only the intern knows the system | H | M | README, architecture, API, runbook and user manual; handover session with the maintainer | Intern + Manager | Mitigating (Week 8) |
| R-14 | **Third-party package vulnerabilities** | M | M | `npm audit` at install; vulnerable versions of zod and react-router were upgraded in Week 1; re-check before handover | Intern | Mitigated |
