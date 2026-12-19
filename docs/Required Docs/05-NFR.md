# Non-Functional Requirements (NFR)

| | |
|---|---|
| **Document** | Non-Functional Requirements (NFR) |
| **System** | Inventory Visibility Dashboard, version 1.5.0 |
| **Author** | Sandeep Godugu |
| **Version / Date** | 1.0 / 18 Dec 2026 |
| **Reviewers** | Mentor: Harish · Product owner: Meera |
| **Status** | Draft for review |

This document sets out how well the system must work: how fast, how secure, how accessible and how
reliable. For each requirement it gives the target, how it is measured and the result for version 1.5.0.

- **NFR-01 to NFR-13 are agreed.** They come from
  [SRS §4](../deliverables/02-srs-and-kpi-dictionary.md#4-non-functional-requirements), and all 13 are met
  ([TEST_REPORT §3](../TEST_REPORT.md#3-non-functional-requirement-nfr-results)).
- **NFR-14 to NFR-27 are proposed here.** They cover qualities the SRS doesn't name yet: HTTPS,
  sign-in protection, availability, backup and recovery, capacity, monitoring, browsers and privacy.
  - "Current" describes what 1.5.0 actually does.
  - A target marked *(to agree)* needs agreement before it is added to the SRS.

The product context is in the [PRD](01-PRD.md), and the design behind these qualities is in the
[HLD](03-HLD.md) and [LLD](04-LLD.md).

**Status legend:** ✅ met · 🟡 partly met · ⏭ not met yet · *(to agree)* target not yet agreed.

---

## 1. Summary

| ID | Area | Requirement | Type | Status |
|---|---|---|---|---|
| NFR-01 | Data freshness | Current data on load; manual refresh; "Data updated N min ago" | Agreed | ✅ |
| NFR-02 | Data freshness | Source data synced at least every 15 minutes | Agreed | ✅ (not yet against the real ERP) |
| NFR-03 | Performance | The sign-in page loads quickly | Agreed | ✅ |
| NFR-04 | Performance | Inventory list < 200 ms; KPIs < 1.5 s | Agreed | ✅ |
| NFR-05 | Security | Authentication | Agreed | ✅ |
| NFR-06 | Security | Authorisation on every request | Agreed | ✅ |
| NFR-07 | Security | All input validated; one error format | Agreed | ✅ |
| NFR-08 | Security | Per-user AI rate limit | Agreed | ✅ (no automated test yet) |
| NFR-09 | Audit | Record who did what, and when | Agreed | ✅ (the inventory CSV export is not recorded) |
| NFR-10 | Accessibility | WCAG 2.2 AA | Agreed | ✅ |
| NFR-11 | Usability | Usable on desktop, tablet and phone | Agreed | ✅ |
| NFR-12 | Reliability | The AI works without a key and falls back on failure | Agreed | ✅ |
| NFR-13 | Maintainability | Typed, tested and documented code | Agreed | ✅ |
| NFR-14 | Security | HTTPS for all production traffic | Proposed | 🟡 Built; no real domain yet |
| NFR-15 | Security | No secrets in the code; settings checked at start-up | Proposed | ✅ |
| NFR-16 | Security | Protection against password guessing | Proposed | 🟡 Sign-in attempts not limited |
| NFR-17 | Security | Security headers and request size limits | Proposed | 🟡 Oversized requests get 500, not 413 |
| NFR-18 | Security | No reachable known vulnerability in dependencies | Proposed | ✅ Re-check before go-live |
| NFR-19 | Availability | Automatic restart, health checks, clean stops | Proposed | 🟡 Uptime target and monitor not set |
| NFR-20 | Recovery | Daily backups and a tested restore | Proposed | 🟡 No off-server copy yet |
| NFR-21 | Reliability | One failure doesn't stop the rest | Proposed | 🟡 A slow ERP can delay the start |
| NFR-22 | Capacity | The volumes the system must handle | Proposed | 🟡 Tested at demo size only |
| NFR-23 | Monitoring | Health, logs and alerts for support | Proposed | 🟡 No alert to support yet |
| NFR-24 | Compatibility | Supported browsers | Proposed | 🟡 Firefox and Safari not checked |
| NFR-25 | Portability | Same behaviour in development and production | Proposed | 🟡 Days split at midnight UTC in Docker |
| NFR-26 | Privacy | Personal data and what leaves the system | Proposed | 🟡 Retention not set; demo users to remove |
| NFR-27 | Usability | Each role completes its key tasks unaided | Proposed | ⏭ UAT pending |

## 2. How the NFRs are measured

| Method | What it covers | Where |
|---|---|---|
| Automated tests (`npm test`) | 368 tests (262 server, 106 client), covering role checks, validation, the error format, the AI fallback, the sync, health and accessibility | [TEST_REPORT §1](../TEST_REPORT.md#1-summary) |
| axe-core checks | WCAG 2.2 AA rules on every page and interaction state, run inside the page tests. There the colour-contrast and region rules are switched off, because the test browser can't measure colours. axe was also run in a real browser (TC-21) | Client tests, [deliverable 06](../deliverables/06-qa-test-plan-and-reconciliation.md) |
| API timings | Each call made 7 times on the seeded database: the median, with the maximum in brackets | [TEST_REPORT §3](../TEST_REPORT.md#3-non-functional-requirement-nfr-results) |
| SQL reconciliation | 29 checks of the dashboard figures against direct database queries | [Deliverable 06](../deliverables/06-qa-test-plan-and-reconciliation.md) |
| PostgreSQL run | The 262 server tests on PostgreSQL 16.6 | TEST_REPORT |
| Manual checks | Screen widths (1440, 1100, 768, 375 px). The Docker stack end to end: fresh install, HTTPS, sign-in, backup restore, upgrade, stop | Deliverable 06 (TC-78), [DEPLOYMENT.md](../DEPLOYMENT.md) |

## 3. Performance

| ID | Requirement | Target | Measured | Status |
|---|---|---|---|---|
| NFR-03 | The sign-in page loads quickly on a normal connection | A small first download | Main bundle 86 kB compressed; every page loads on demand | ✅ |
| NFR-04 | API answers fast enough to feel instant | Inventory list < 200 ms; KPIs < 1.5 s (local) | Inventory list 85 ms; KPIs 0.22 s | ✅ |

**Timings:**
- Measured on 17 Dec 2026 on the seeded database (2,253 stock lines, 2,14,034 movements).
- Each call was made 7 times; the table shows the median, with the maximum in brackets.
- The v1.5 reads were timed the same way on 18 Dec 2026, as service calls.
- Only the inventory list and the KPIs have agreed targets; the other timings are a baseline.

| Call | Median (max) |
|---|---|
| Inventory list | 85 ms (94) |
| KPIs | 0.22 s (0.25) |
| Value trend | 0.22 s (0.24) |
| Alerts | 39 ms |
| Product detail | 9 ms |
| CSV export | 88 ms |
| Transfer suggestions | 97 ms |
| Purchase-order draft | 102 ms |
| Stock ageing | 134 ms |
| AI answer (offline assistant) | 78 ms |
| Product forecast (v1.5) | 34 ms (37) |
| Backorders (v1.5) | 4 ms |
| Custom-range trend (v1.5) | 0.21 s |
| Data sync run, 12 simulated rows (v1.5) | 0.8–1.3 s |

**How the design keeps it fast:**
- two covering indexes on stock movements ([D-15](../DECISIONS.md#d-15-covering-indexes-for-movement-totals))
- pages that load on demand
- a 30-second client cache

These are single-user timings on one machine. No load test with many users at once has been run yet
(NFR-22).

## 4. Data freshness

| ID | Requirement | Target | Measured / current | Status |
|---|---|---|---|---|
| NFR-01 | Pages show current data on load; Home has a manual Refresh; "Data updated N min ago" | Amber when older than 24 h | Client cache 30 s; alerts re-evaluated every 5 minutes and at start-up; `GET /api/status/freshness` gives the last movement or import, shown on Home and in the top bar | ✅ |
| NFR-02 | Source data synced from the ERP / WMS | At least every 15 min | Sync every `SYNC_INTERVAL_MINUTES` (default 15), with a run history. An amber banner shows on every page when the last success is older than `SYNC_STALE_AFTER_MINUTES` (default 30). A simulated run of 12 rows took 0.8–1.3 s. Off by default; not yet run against the real ERP (R-01) | ✅ (🟡 against the real ERP) |

## 5. Security

### 5.1 Agreed

| ID | Requirement | Measured / evidence | Status |
|---|---|---|---|
| NFR-05 | Authentication: hashed passwords; signed, expiring tokens; generic sign-in errors; a token that page scripts can't read | bcrypt; a JWT (HS256) that expires after `JWT_EXPIRES_IN` (default 8 hours), in an httpOnly, SameSite=Strict cookie. The cookie itself always lasts 8 hours, whatever `JWT_EXPIRES_IN` says. The token is not stored in the browser; API clients may still send it as a Bearer header. Covered by the `auth.api` tests | ✅ |
| NFR-06 | Authorisation: role and location checks on every request | Checked on the server (`resolveLocationScope`, `canResolveAlerts` and the "may act" check), else `403 FORBIDDEN`; role tests in 7 test files | ✅ |
| NFR-07 | Input validation: all input checked; one error format | Zod on every route; errors as `{ error: { code, message } }`, checked by the OpenAPI contract test | ✅ |
| NFR-08 | AI cost and abuse: a per-user limit | 20 requests a minute (`AI_REQUESTS_PER_MINUTE`), then `429` with `Retry-After`, in `middleware/rateLimit.ts`. Off-topic questions never reach the LLM, and summaries are cached in the browser for 15 minutes. No automated test covers the limit yet | ✅ (no automated test yet) |

### 5.2 Proposed

| ID | Requirement | Target | Current (1.5.0) | Status |
|---|---|---|---|---|
| NFR-14 | All production traffic over HTTPS | HTTPS only; HTTP redirected; HSTS on the public domain; only ports 80 and 443 open | A Caddy proxy with automatic certificates: Let's Encrypt for a real domain, a local certificate for `localhost`. HTTP is redirected to HTTPS; HSTS for one year (`includeSubDomains`) on a public domain; the `Server` header is removed. Run with HTTPS on a test machine | 🟡 Built; no real domain yet |
| NFR-15 | No secret in the code or the repository; bad settings caught at start-up | — | `.env` files are git-ignored and the example files hold no secrets. Every setting is checked at start-up, and the server refuses to start with a list of all problems. `JWT_SECRET` must be at least 16 characters. The [go-live checklist](../DEPLOYMENT.md#10-security-checklist-for-go-live) asks for a long, random `JWT_SECRET` and `POSTGRES_PASSWORD` | ✅ |
| NFR-16 | Sign-in can't be used to guess passwords or to find out which emails exist | Limit failed attempts per account and per network address *(to agree)* | bcrypt with cost 10. The same "Invalid email or password" message for every failure; for an unknown email a dummy hash is still checked, so the response time doesn't give the account away. **Failed sign-in attempts are not limited yet** | 🟡 |
| NFR-17 | Safe browser defaults; no oversized requests | — | Security headers from `helmet`. CORS allows only the configured front-end address (`CORS_ORIGIN`), with cookies. JSON bodies are capped at 100 kB, or 3 MB for stock import, whose file may be up to 2 MB. CSV and Excel exports are safe from formula injection. **An oversized request is refused, but with `500 INTERNAL_ERROR` instead of `413`**: the error handler doesn't recognise the "too large" error | 🟡 |
| NFR-18 | No known vulnerability that the app can reach | `npm audit` clean, or each finding explained, before every release *(to agree)* | `npm audit` at install; zod and react-router were upgraded in Week 1. One moderate advisory in `uuid` (via `exceljs`) affects a buffer argument the app never uses (R-14) | ✅ Re-check before go-live |

## 6. Audit

| ID | Requirement | Measured / evidence | Status |
|---|---|---|---|
| NFR-09 | Record who did what, and when | See the list below | ✅ (the inventory CSV export is not recorded) |

What NFR-09 covers:
- An append-only `AuditLog` table records user, role, action, summary and time for each action.
- Actions recorded: sign-ins, alert acknowledge and resolve, transfers, imports, notifications, the inventory Excel export and purchase-order exports. The inventory CSV export is not recorded (§13).
- Since v1.5 it also records fulfilled backorders (`backorder.fulfil`), applied forecasts (`inventory.applyForecast`) and the sync runs someone starts with **Sync now** (`sync.run`).
- The scheduled sync runs are not in the activity log. Each one is recorded in the sync history on the Data sync page instead. The SRS (FR-30) says every run is logged, so either the code or the SRS needs to change (§13).
- The log is shown on the Activity log page (Planner, Ops Head) and covered by the `audit.api` tests.

## 7. Accessibility, usability and compatibility

| ID | Requirement | Target | Measured / current | Status |
|---|---|---|---|---|
| NFR-10 | Accessible to everyone | WCAG 2.2 AA; 0 automated violations | axe: 0 violations on every page and interaction state, including the v1.4 and v1.5 pages, in `npm test`. In those tests the colour-contrast and region rules are off, because the test browser can't measure colours. axe was also run in a real browser (TC-21). Keyboard navigation, a visible focus ring and a label on every control | ✅ |
| NFR-11 | Usable on desktop, tablet and phone | — | Checked at 1440, 1100, 768 and 375 px; on a phone the menu becomes a drawer | ✅ |
| NFR-24 | Works in the browsers staff use | Current Chrome, Edge, Firefox and Safari *(to agree)* | The manual and screenshot checks so far used Chromium-based browsers (the README's screenshot script needs Edge or Chrome). The QA plan doesn't record a browser list, and Firefox and Safari have not been checked | 🟡 |
| NFR-27 | Each role completes its key tasks without help | Every key task completed unaided in UAT (UAT criterion 4) | The UAT session has not been held yet. The [user manual](../deliverables/08-user-manual.md) describes each task | ⏭ |

## 8. Reliability and availability

| ID | Requirement | Target | Measured / current | Status |
|---|---|---|---|---|
| NFR-12 | The app works with no AI key and falls back when the LLM fails | — | The offline assistant is the default. With Claude, any failure falls back to the offline assistant. Covered by the `ai.api` fallback test and the `createProvider` tests | ✅ |
| NFR-19 | The app comes back by itself after a crash or restart, and stops without dropping requests | Uptime target *(to agree with IT)* | See the list below | 🟡 |
| NFR-20 | Data can be restored after a failure | At most 24 hours of changes lost; restore time *(to agree)*; copies kept off the server | See the list below | 🟡 No off-server copy yet |
| NFR-21 | One failure doesn't stop the rest of the system | — | See the list below | 🟡 |

**NFR-19, current state:**
- Containers restart automatically (`restart: unless-stopped`).
- Health checks:
  - the database (`pg_isready`) every 10 s
  - the app (`/api/health`) every 30 s, with 3 retries
  - the proxy checks the app every 10 s, and during a restart waits up to 20 s for it instead of answering 503 at once
- On a stop, open requests finish (up to 8 s; Docker waits 10 s).
- There is one server and one app container, so no redundancy.

**NFR-20, current state:**
- A compressed `pg_dump` runs once a day at about 02:00 (container time, UTC), plus one on the first start.
- Dumps are kept 14 days (`BACKUP_KEEP_DAYS`).
- Restore tested on 18 Dec 2026: a 2.2 MB dump restored in 4 s with identical row counts.
- The dumps stay on the same server, in the `backups` volume
  ([DEPLOYMENT §6](../DEPLOYMENT.md#6-backups-and-restore)).

**NFR-21, current state:**
- Notifications: a failed notification is stored as Failed and never stops the alert job.
- Sync rows: one bad row never stops the others.
- Sync runs: a failed run is logged, and the next run continues from the last good cursor.
- The ERP HTTP source retries 3 times (1 / 2 / 4 s, or `Retry-After`) and gives up on a client error other than 429.
- Imports and transfers each run in one database transaction.
- **Gap:** with the sync on, the first run happens before the API starts listening. If the ERP doesn't
  answer, each call waits up to 30 s and is retried 3 times, so the API and its health check stay down for
  about 2 minutes, or longer if the ERP asks for a longer wait (§13).

## 9. Capacity and scalability

**NFR-22 (proposed):** the system handles the company's real volumes. The numbers to plan for are to
be agreed with Operations: locations, products, movements a day and users at once *(to agree)*.
**Status:** 🟡 tested at demo size only.

| Measure | Tested so far | Notes |
|---|---|---|
| Locations | 18 (5 warehouses, 13 stores) | |
| Products | 180 | |
| Stock lines | 2,253 | |
| Stock movements | 2,14,034 (90 days) | The timings in §3 were measured at this size |
| Users | 20 | 1 Planner, 1 Ops Head, 18 Store Managers |
| Sync batch | At most 5,000 rows a run | Every 15 minutes (R-06). Today a run keeps the first 5,000 rows of the source's answer but still moves its cursor past the rest, so those rows are never loaded. Fix this before the real ERP is connected (§13) |

Current limits:
- Production uses PostgreSQL 16. SQLite, which allows one writer at a time, is for development only (R-08).
- The per-user AI rate limit is counted in the app's memory, so the app runs as one instance. Running
  several needs a shared store for the limit first.
- No load test with many users at once has been run yet.

## 10. Monitoring

**NFR-23 (proposed):** support staff can tell whether the system is healthy and find out what went
wrong. **Status:** 🟡.

| What | Current (1.5.0) |
|---|---|
| Health | `GET /api/health`, no sign-in needed: `200` when the API and the database are up, `503` when the database is unreachable. It also reports the database latency, version, uptime, AI provider and sync source |
| Logs | The app logs to standard output (`docker compose logs app`): scheduled sync runs, changes found by the alert check, alert digests, backorders fulfilled from new stock, AI fallbacks and errors. Sign-ins go to the activity log, not to the app log. The proxy writes JSON access logs. Passwords and tokens are never logged |
| Business monitoring | The Activity log; the Data sync page with its run history and rejected rows; the stale-data banner on every page |
| Gaps | No uptime monitor yet; no automatic alert to support when the sync fails (R-07); no metrics dashboard. Alert notifications go out only for alerts raised by the 5-minute check. An alert raised straight after a transfer, an import, a sync run, a backorder fulfilment or a forecast apply is never sent, and that includes every alert caused by synced stock |

Details: [DEPLOYMENT §8](../DEPLOYMENT.md#8-monitoring).

## 11. Maintainability and portability

| ID | Requirement | Measured / current | Status |
|---|---|---|---|
| NFR-13 | Typed code, tests and documentation | Strict TypeScript and 368 automated tests. An OpenAPI description of all 40 endpoints, checked by a contract test. Decision records D-01 to D-24, plus architecture, API, deployment and handover documents | ✅ |
| NFR-25 | Runs the same way in development and production | Development on Windows with Node.js and SQLite; production in Linux containers (Node.js 22, PostgreSQL 16, Caddy 2). The PostgreSQL schema is generated from the same Prisma schema ([D-24](../DECISIONS.md#d-24-postgresql-through-a-generated-schema-sqlite-stays-for-development)), and all 262 server tests pass on both databases. **Gap:** the Docker image sets no time zone, so in production the daily figures split at midnight UTC (05:30 in India), not at local midnight (§13) | 🟡 |

## 12. Data protection and privacy

**NFR-26 (proposed):** personal data is limited to what the app needs, protected, and not sent outside
without a reason. **Status:** 🟡.

| Topic | Current (1.5.0) |
|---|---|
| Personal data held | User accounts only: name, email, role, location (for Store Managers) and a bcrypt password hash. The demo data holds no real personal data |
| Passwords and tokens | Never stored in plain text and never logged; the session token lives in an httpOnly cookie |
| Data sent outside | With live Claude switched on (`AI_PROVIDER=llm` and an API key), the question goes to Anthropic's API. So do the facts the page shows as "data used": product, location and stock figures for the locations the user may see. Notifications send alert digests to the configured email address or webhook. Both are off by default |
| Data kept | Backups for 14 days. No retention period is set yet for the activity log, the sync history or notifications *(to agree)* |
| At go-live | Remove the demo users or change their passwords, and leave the demo data off (`SEED_DEMO_DATA=false`) |

## 13. Open items

| # | Item | Proposed owner | Related |
|---|---|---|---|
| 1 | Agree the targets marked *(to agree)*: sign-in attempt limits, uptime, restore time, capacity, browsers, retention | Product owner with IT and Operations | NFR-16, 19, 20, 22, 24, 26 |
| 2 | Limit failed sign-in attempts | Tech lead | NFR-16 |
| 3 | Copy backups off the server; test a restore on the real server | IT | NFR-20 |
| 4 | Set up an uptime monitor on `/api/health`, and an alert to support when the sync fails | IT, tech lead | NFR-19, NFR-23, R-07 |
| 5 | Load test at real volumes before go-live; a shared store for the AI rate limit before running more than one app instance | Tech lead | NFR-22 |
| 6 | Check Firefox and Safari | QA | NFR-24 |
| 7 | Run the data sync against the real ERP and measure it | Tech lead, ERP owner | NFR-02, R-01 |
| 8 | Hold the UAT session | Product owner | NFR-27 |
| 9 | Add an automated test for the per-user AI rate limit | Tech lead | NFR-08 |
| 10 | Answer an oversized request with `413`, not `500` | Tech lead | NFR-17 |
| 11 | Keep the sync rows past 5,000 for the next run instead of skipping them | Tech lead | NFR-22, R-06 |
| 12 | Send notifications for alerts raised by transfers, imports, sync runs, backorders and forecast applies | Tech lead | FR-25, NFR-23 |
| 13 | Record scheduled sync runs in the activity log, or change FR-30 to say only **Sync now** is recorded | Tech lead, product owner | FR-30, NFR-09 |
| 14 | Start the API before the first sync run, so a slow ERP can't keep it down | Tech lead | NFR-19, NFR-21 |
| 15 | Set the time zone in the Docker setup (for example `TZ=Asia/Kolkata`), so days split at local midnight | Tech lead | NFR-25 |
| 16 | Make the session cookie follow `JWT_EXPIRES_IN`; record the inventory CSV export in the activity log | Tech lead | NFR-05, NFR-09 |

## 14. Related documents

| Document | What it adds |
|---|---|
| [PRD](01-PRD.md) | Goals, users, scope and release criteria |
| [User Stories](02-User-Stories.md) | Stories and acceptance criteria, including US-17 (accessibility) and the backlog |
| [HLD](03-HLD.md) and [LLD](04-LLD.md) | How the design meets these requirements |
| [SRS §4](../deliverables/02-srs-and-kpi-dictionary.md#4-non-functional-requirements) | The agreed NFR-01 to NFR-13 |
| [Test report](../TEST_REPORT.md) | NFR results and requirements traceability |
| [QA test plan and reconciliation](../deliverables/06-qa-test-plan-and-reconciliation.md) | Test cases, the SQL reconciliation and the bug log |
| [DEPLOYMENT.md](../DEPLOYMENT.md) | Backups, monitoring and the go-live security checklist |
| [Risk log](../deliverables/05-weekly-status-and-risk-log.md) | R-01, R-06, R-07, R-08, R-10 and R-14 behind several of these requirements |
| [Decisions](../DECISIONS.md) | D-15 (indexes), D-17 (cookie session), D-24 (PostgreSQL) |

## 15. Sign-off

| Name | Role | Decision | Signature | Date |
|---|---|---|---|---|
| Meera | Product owner | ☐ Approved ☐ Changes requested | | |
| Harish | Mentor | ☐ Approved ☐ Changes requested | | |
| [Name] | IT / operations | ☐ Approved ☐ Changes requested | | |
| Sandeep Godugu | Author | Submitted | | |
