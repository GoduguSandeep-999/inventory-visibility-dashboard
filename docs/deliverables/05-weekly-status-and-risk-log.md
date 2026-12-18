# Weekly Status Report and Risk Log

| | |
|---|---|
| **Document** | Weekly Status & Risk Log (Deliverable 5 of 9) |
| **Author** | [Intern Name] → [Mentor Name] |
| **Cadence** | Every [Friday], before the 1:1 |

Part A is a **blank template** to copy each week. Part B is a **filled-in example (Week 4)** based on
real events in this project, followed by a short **v1.4 release update (15 Dec 2026)**. Part C is the
**Risk Log**, kept as one living table across all weeks.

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

## Part B: Example, Week 4

# Weekly Status: Week 4 ([dates])

**Overall status:** 🟡 **Amber**: the build is complete and tested, but a live LLM test is waiting on an API key and the KPI formulas still need Finance sign-off.

| Area | Status | Comment |
|---|---|---|
| Scope | 🟢 | All 7 feature areas built; Phase 2 items agreed in the charter |
| Schedule | 🟢 | The rest of Week 4 reserved for QA documentation, handover and the presentation |
| Quality | 🟢 | 166 / 166 automated tests passing; 0 accessibility violations |

### Completed this week
- AI Insights: daily summary and "Ask your inventory" chat, with every answer showing the data it used and a review-before-acting label.
- Real LLM provider (Claude via the official SDK), with automatic fallback to the offline assistant if the AI service fails, tested with a simulated network.
- Fixed a design flaw found in testing: resolved alerts no longer reappear within 24 hours.
- Accessibility audit (axe) on every page and interaction state: 3 issue types found and fixed → **0 violations**; checks added to the test suite.
- Performance: initial download reduced **60%** (206 kB → 83 kB compressed) by loading pages on demand.

### In progress
- QA test plan and data reconciliation document: reconciliation queries written and passing; writing up (due Tue).

### Planned for the rest of the week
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

## Part B (update): v1.4.0 release, 15 Dec 2026

**Overall status:** 🟡 **Amber**: the app now helps users act on problems, not only see them; hosting,
PostgreSQL, Finance sign-off and live Claude answers still need accounts or people outside the project.

| Area | Status | Comment |
|---|---|---|
| Scope | 🟢 | v1.4 features built: Home with "Needs action today", Transfers, Purchase orders, Reports, Import stock, Notifications, Activity log, region filter, Excel export |
| Schedule | 🟢 | Released as 1.4.0 on 15 Dec 2026; docs and decks (SDLC pack v1.4) refreshed |
| Quality | 🟢 | 316 / 316 automated tests passing (222 server, 94 client); reconciliation 29 / 29 at 0 variance on the new data |

### Completed
- **Home page** replaces the dashboard; the logo always returns there. Menu grouped into Overview / Act / Admin by role.
- **Transfers** suggested from surplus to shortage and approved in one click (e.g. 535 × Sugar 1kg from Mumbai Central Warehouse to Lucknow Amausi Warehouse); **purchase-order drafts** then order only the rest (520 instead of 1,055).
- **Import stock** with preview-then-apply; **notifications** by email or chat webhook (in-app outbox when not set up); **activity log** of who did what.
- **Sign-in moved to an httpOnly cookie** (closes R-11).
- Demo data reseeded: value trend now smooth (no crash at the start, no jump on the last day).

### Blockers needing manager action
| Blocker | Impact if unresolved | What I need | From whom | By when |
|---|---|---|---|---|
| No hosting / HTTPS | App runs on a laptop only | Server or cloud account | [Manager] | [Date] |
| KPI formulas (now incl. days of inventory) not signed off | Numbers may be challenged | Review of the KPI Dictionary (`02` §5) | Finance: [Name] | [Date] |
| No Anthropic API key | Offline assistant only | Company API key | [Manager] | [Date] |
| No SMTP account or chat webhook | Alert notifications stay in the in-app outbox | Mail server details or a webhook URL | IT: [Name] | [Date] |

### Risks changed
- R-11 (token in `localStorage`): **closed**. Session now in an httpOnly, SameSite=Strict cookie.
- R-07 (stale data): **lowered**. "Data updated N min ago" on Home, amber after 24 h.
- R-14 (package vulnerabilities): **updated**. Moderate advisory in `uuid` via `exceljs`, not reachable by this app.
- R-15 (bad stock import): **new**, mitigated by preview-then-apply.

### Metrics
Tests: 316 passing · Accessibility violations: 0 · Documented endpoints: 32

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
| R-07 | **Stale data** shown without users noticing (sync job stops) | M | H | v1.4: "Data updated N min ago" on Home, amber after 24 h. Phase 2: sync-run log, stale-data banner after 30 min, alert to support | Tech lead | Open (Phase 2) |
| R-08 | **SQLite limits** (single writer, one server) under real load | L (demo) / H (prod) | M | Prisma makes moving to PostgreSQL a configuration + migration change; planned before production | Tech lead | Open |
| R-09 | **LLM cost and rate limits** | M | M | Per-user limit (20/min); summaries cached 15 min; off-topic questions never reach the LLM; offline fallback | Intern | Mitigated |
| R-10 | **Security**: secrets leaked in repo or screenshots | L | H | `.env` git-ignored; `.env.example` has no secrets; secret scan before commits; demo-only passwords | Intern | Mitigated |
| R-11 | Login token stored in browser `localStorage` (readable by scripts if an XSS bug existed) | L | M | v1.4: session moved to an httpOnly, SameSite=Strict cookie; the token is no longer stored in the browser | Tech lead | Closed (v1.4) |
| R-12 | **Demo fails on presentation day** (Wi-Fi blocks device-to-device access; ports in use; Windows script policy) | M | H | Present from the laptop itself; rehearse; use `npm.cmd`; troubleshooting table in README; screenshots as backup | Intern | Open |
| R-13 | **Key-person dependency**: only the intern knows the system | H | M | README, architecture, API, runbook and user manual; handover session with the maintainer | Intern + Manager | Mitigating (Week 4) |
| R-14 | **Third-party package vulnerabilities** | M | M | `npm audit` at install; vulnerable versions of zod and react-router were upgraded in Week 1; v1.4: moderate advisory in `uuid` (via `exceljs`) affects a buffer argument this app never uses; re-check before handover | Intern | Mitigated |
| R-15 | **Wrong stock file imported** overwrites good stock figures | M | H | Preview every row before applying; apply only with 0 errors, all-or-nothing; each change an Adjustment movement with an IMP- reference; Planner/Ops Head only; recorded in the activity log | Intern | Mitigated |
| R-16 | **Alert notifications not delivered** (no mail account, webhook down) | M | M | Failures stored as Failed and never stop the alert job; in-app outbox when no channel is set up; test button on the Notifications page | Tech lead | Open (needs SMTP / webhook) |
