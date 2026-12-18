# Decision log

Why we chose X over Y. Each record is short: the **context**, the **decision**, the
**alternatives** we rejected and the **consequences** we accept. Records are never deleted. When a
decision changes, add a new record that supersedes the old one, and mark the old one *Superseded*.

Shorter design notes live in [ARCHITECTURE.md §5](ARCHITECTURE.md#5-key-design-decisions); this log
is the fuller "why" behind them.

| # | Decision | Status | Date |
|---|---|---|---|
| [D-01](#d-01-one-repository-two-workspaces) | One repository, two npm workspaces | Accepted | 5 Dec 2026 |
| [D-02](#d-02-react--vite-single-page-app-not-nextjs) | React + Vite SPA, not Next.js | Accepted | 5 Dec 2026 |
| [D-03](#d-03-express-not-nestjs) | Express, not NestJS | Accepted | 5 Dec 2026 |
| [D-04](#d-04-sqlite-via-prisma-for-the-mvp-postgresql-later) | SQLite via Prisma now, PostgreSQL later | Accepted | 5 Dec 2026 |
| [D-05](#d-05-stock-status-is-calculated-never-stored) | Stock status calculated, never stored | Accepted | 5 Dec 2026 |
| [D-06](#d-06-seeded-90-day-simulation-not-random-snapshots) | Seeded 90-day simulation, not random snapshots | Accepted | 5 Dec 2026 |
| [D-07](#d-07-alerts-synced-by-a-job-with-a-24-h-cooldown) | Alerts synced by a job, with a 24 h cooldown | Accepted | 9 Dec 2026 |
| [D-08](#d-08-jwt-bearer-token-in-localstorage-for-the-mvp) | JWT bearer token in localStorage (MVP only) | Superseded by D-17 | 5 Dec 2026 |
| [D-09](#d-09-role-and-location-scoping-in-one-server-function) | Role and location scoping in one server function | Accepted | 5 Dec 2026 |
| [D-10](#d-10-ai-is-grounded-by-construction-the-server-picks-the-facts) | AI grounded by construction: the server picks the facts | Accepted | 5 Dec 2026 |
| [D-11](#d-11-rule-based-question-interpreter-not-llm-tool-calling) | Rule-based question interpreter, not LLM tool calling | Accepted, revisit | 11 Dec 2026 |
| [D-12](#d-12-offline-writer-by-default-claude-optional-with-fallback) | Offline writer by default; Claude optional, with fallback | Accepted | 5 Dec 2026 |
| [D-13](#d-13-hand-written-openapi-checked-by-a-contract-test) | Hand-written OpenAPI, checked by a contract test | Accepted | 13 Dec 2026 |
| [D-14](#d-14-each-store-carries-its-own-range) | Each store carries its own range | Accepted | 15 Dec 2026 |
| [D-15](#d-15-covering-indexes-for-movement-totals) | Covering indexes for movement totals | Accepted | 15 Dec 2026 |
| [D-16](#d-16-suggest-transfers-before-purchases) | Suggest transfers before purchases | Accepted | 15 Dec 2026 |
| [D-17](#d-17-session-in-an-httponly-cookie) | Session in an httpOnly cookie | Accepted | 15 Dec 2026 |
| [D-18](#d-18-audit-trail-as-an-append-only-table) | Audit trail as an append-only table | Accepted | 15 Dec 2026 |
| [D-19](#d-19-notifications-with-an-outbox-fallback) | Notifications with an outbox fallback | Accepted | 15 Dec 2026 |
| [D-20](#d-20-import-with-preview-then-apply) | Import with preview-then-apply | Accepted | 15 Dec 2026 |
| [D-21](#d-21-one-manager-for-every-location) | One manager for every location | Accepted | 17 Dec 2026 |
| [D-22](#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels) | ERP/WMS sync off by default; loads movements | Accepted | 18 Dec 2026 |
| [D-23](#d-23-forecast-with-a-weekday-seasonal-moving-average) | Forecast with a weekday-seasonal moving average | Accepted | 18 Dec 2026 |
| [D-24](#d-24-postgresql-through-a-generated-schema-sqlite-stays-for-development) | PostgreSQL through a generated schema | Accepted | 18 Dec 2026 |

---

### D-01 One repository, two npm workspaces
- **Context:** one developer, one client, one API, changes often touch both sides.
- **Decision:** a single repo with `client/` and `server/` as npm workspaces; root scripts run both (`npm run dev`, `npm test`).
- **Rejected:** two repositories (version drift, two PRs per feature); Nx/Turborepo (tooling heavier than the project).
- **Consequences:** one `npm install`, one commit per feature. API types are mirrored by hand in `client/src/lib/types.ts`; the contract test (D-13) catches drift on the server side.

### D-02 React + Vite single-page app, not Next.js
- **Context:** an internal tool behind a login; no public pages, so no SEO need.
- **Decision:** React 18 + Vite + Tailwind, React Router, TanStack Query for server data, Recharts for charts.
- **Rejected:** Next.js (server rendering adds hosting complexity with no benefit behind a login); Redux (TanStack Query already handles caching, loading and refetching).
- **Consequences:** static build, any web server can host it. Pages are code-split, so the initial download is ~86 kB gzip.

### D-03 Express, not NestJS
- **Context:** 16 endpoints at the start (32 documented in v1.4), small team, readability for reviewers.
- **Decision:** Express with thin routes (validate → scope → service → JSON) and all logic in `services/`.
- **Rejected:** NestJS (decorators and DI add concepts without reducing code at this size); Fastify (faster, but the speed isn't needed: the slowest endpoints, KPIs and trends, take 0.22 s in v1.4, mostly database work).
- **Consequences:** routes stay ~5 lines; services are tested without HTTP.

### D-04 SQLite via Prisma for the MVP, PostgreSQL later
- **Context:** must run on a laptop with no installs beyond Node; data is simulated.
- **Decision:** Prisma ORM on SQLite (a single file, created by `npm run seed`).
- **Rejected:** PostgreSQL now (needs Docker or an install for every reviewer); raw SQL (no migrations or type safety).
- **Consequences:** SQLite is single-writer, fine for one site and a demo. Moving to PostgreSQL is a `provider` change plus a migration; this is a Phase 2 production prerequisite.

### D-05 Stock status is calculated, never stored
- **Context:** status depends on on-hand, reserved, reorder point and max. A stored copy can go stale.
- **Decision:** `getStockStatus()` (pure function) computes status on every read; the seed, API, alerts and AI all use it.
- **Rejected:** a `status` column updated by triggers or jobs (two sources of truth).
- **Consequences:** every page agrees, which the reconciliation proves (29 / 29, 0 variance). Inventory filtering by status happens in memory (2,253 rows in v1.4: 85 ms for the list). At tens of thousands of rows this moves to a SQL view.

### D-06 Seeded 90-day simulation, not random snapshots
- **Context:** charts, KPIs and days of cover must agree with each other for the demo to be credible.
- **Decision:** today's stock is the *result* of 90 days of simulated inbound, outbound, transfer and adjustment movements, generated from a fixed random seed.
- **Rejected:** random current quantities (trend lines and days of cover would contradict the stock); a static fixture file (hard to scale from 60 to 120, then 180 products).
- **Consequences:** demos are repeatable; the trend ends exactly at current value (tested). Since v1.4 the simulation runs 30 unsaved warm-up days first and spreads cycle-count corrections over the last 45 days, so the 90-day trend no longer crashes at the start or jumps on the last day (₹3.87 Cr → ₹5.30 Cr, smooth). Since 17 Dec 2026 the weekend sales dip uses a fixed weekday (the seed treats today as a Thursday) instead of the real calendar, so a reseed on any day produces identical quantities, movements and alerts; only the dates move forward. Before this fix the weekends, and every figure, shifted with the day of the reseed.

### D-07 Alerts synced by a job, with a 24 h cooldown
- **Context:** alerts must follow stock without someone pressing a button. During testing, a resolved alert came straight back 5 minutes later while the reorder was on its way (BUG-05).
- **Decision:** `runAlertSync` runs at start-up and every 5 minutes. `planAlertChanges` (pure) decides what to create, update or auto-resolve. A manually resolved problem isn't re-raised for 24 h, unless it gets worse.
- **Rejected:** creating alerts inside each stock write (no write path exists yet in an MVP fed by simulation); no cooldown (alert ping-pong).
- **Consequences:** alerts can lag stock by up to 5 minutes. The plan logic is unit-tested in isolation.

### D-08 JWT bearer token in localStorage for the MVP
- **Context:** stateless auth that is easy to test from tools like Postman.
- **Decision:** HS256 JWT (8 h), sent as `Authorization: Bearer`, stored in `localStorage`.
- **Rejected for now:** httpOnly cookies + CSRF protection (safer against XSS token theft, but more moving parts); server sessions (state to store).
- **Consequences:** an XSS bug could read the token. This is mitigated by React escaping, plain-text AI output and helmet headers. **Revisit before production:** move to httpOnly cookies.
- **Superseded (15 Dec 2026, v1.4):** by [D-17](#d-17-session-in-an-httponly-cookie). The browser now holds the session in an httpOnly cookie; the Bearer header is kept for API clients.

### D-09 Role and location scoping in one server function
- **Context:** a Store Manager must never see another store, even by editing the URL.
- **Decision:** every stock endpoint calls `resolveLocationScope(user, requestedLocationId)` before querying. Auth is applied by mount order in `routes/index.ts`, so a new route can't forget it.
- **Rejected:** hiding data in the UI only; per-route checks written each time.
- **Consequences:** one place to audit. Out-of-scope alerts return 404, not 403, so they look like they don't exist. Tested in 4 test files; since 17 Dec 2026 also for all 18 location managers (D-21).

### D-10 AI is grounded by construction: the server picks the facts
- **Context:** an LLM that queries data freely can invent numbers or leak other stores' data.
- **Decision:** the server interprets the question, fetches at most 25 rows from the user's permitted locations, and passes only those facts to the writer. Every answer shows the data it was based on and a "review before acting" label.
- **Rejected:** giving the model database or SQL access; RAG over documents (the answers are numbers, not text).
- **Consequences:** the AI can't see data the user can't see. Questions outside the supported intents get a polite "here's what I can answer" instead of a guess.

### D-11 Rule-based question interpreter, not LLM tool calling
- **Context:** questions must work offline, be testable and cost nothing per call.
- **Decision:** `questionInterpreter.ts` maps a question to an intent, category, location, product and time window using keyword rules, synonyms and follow-up merging (`previousQuestion`). `understoodAs` shows the user how the question was read.
- **Rejected for now:** letting Claude choose tools or filters (flexible, but needs a key, adds latency and is harder to test deterministically).
- **Consequences:** fast (~30 ms) and fully unit-tested, but unusual phrasings can be misread. **Revisit:** an LLM interpreter that returns the same structured `Interpretation`, validated by Zod, keeping D-10's grounding.

### D-12 Offline writer by default; Claude optional, with fallback
- **Context:** reviewers may not have an API key; demos must never fail on a network call.
- **Decision:** `AI_PROVIDER=mock` writes answers from templates over the same facts. `AI_PROVIDER=llm` with a key uses Claude (`claude-opus-5-5` by default) through the Anthropic SDK. Any LLM error or refusal falls back to the offline writer, and the UI says so.
- **Rejected:** LLM-only (demo depends on the network and a key); no AI (an internship requirement).
- **Consequences:** every AI test runs without network or cost. Claude's path is tested with a fake API.

### D-13 Hand-written OpenAPI, checked by a contract test
- **Context:** the API needed a machine-readable spec, but routes are validated with Zod and no generator was in place.
- **Decision:** `docs/openapi.json` (OpenAPI 3.1) written by hand. `openapi.contract.test.ts` fails if a mounted route is undocumented, or if real responses (including errors) don't match the schemas.
- **Rejected:** generating the spec from Zod (`zod-to-openapi`: new dependency, and response shapes are TypeScript types, not Zod); no spec (only the Markdown guide).
- **Consequences:** a route change needs a spec edit, and the test enforces it. JSON instead of YAML keeps the test free of a YAML parser.

### D-14 Each store carries its own range
- **Context:** real stores don't stock everything, and the user asked for 18 locations with no repeated product names.
- **Decision:** the 5 warehouses stock all 180 products; each of the 13 stores stocks a share of the catalogue set by `rangeShare` in `server/prisma/seed-data.ts`, and every product is in at least 3 stores (`MIN_STORES_PER_PRODUCT`). The seed fails on a duplicate product name.
- **Rejected:** every product everywhere (18 × 180 = 3,240 identical-looking rows, and 18 repeats of every name in the inventory list).
- **Consequences:** 2,241 stock lines in v1.3 (2,253 after the v1.4 reseed of 17 Dec 2026). Product detail lists only the locations that stock the product, and a Store Manager gets 404 for a product their store doesn't stock (D-09).

### D-15 Covering indexes for movement totals
- **Context:** at ~211k stock movements, KPIs took 2.6 s and the inventory list 335 ms, over the NFR-04 targets.
- **Decision:** two covering indexes on `StockMovement`, (timestamp, type, productId, locationId, quantity) and (type, timestamp, productId, locationId, quantity), in migration `20261215090000_movement_covering_indexes`. The daily value trend is summed in SQL instead of loading every movement.
- **Rejected:** caching (stale numbers on a dashboard meant to be current); a summary table (another thing to keep in sync).
- **Consequences:** inventory list 97 ms, KPIs 0.53 s, trends 0.32 s (v1.3). Re-measured on v1.4 data (~2,14,000 movements, 17 Dec 2026): list 85 ms, KPIs 0.22 s, trends 0.22 s. Inserts are slower, so the seed inserts all movements in one transaction (reseeding takes about 1 minute).

### D-16 Suggest transfers before purchases
- **Context:** the dashboard showed shortages and overstock of the same product at the same time (e.g. Sugar 1kg out of stock at Chennai T. Nagar Store while Nagpur Sitabuldi Store held 133 above max). Buying more while surplus sits elsewhere ties up cash.
- **Decision:** `transferService` suggests moves before any purchase. A receiver is an Out of stock or Low item; it needs enough to reach its reorder point plus **14 days of cover**, capped at its max stock. Donors are other locations with stock above their own reorder point plus 14 days of sales, **Overstock donors first**, then largest surplus. **One suggestion per receiver** (best donor), quantity rounded down to a **multiple of 5** (min 5). A Planner or Ops Head approves it (`POST /api/transfers`): two Transfer movements with a TRF- reference, stock and alerts updated, activity logged, all in one transaction. The **purchase-order draft subtracts** what suggested transfers already cover.
- **Rejected:** a network optimiser / linear programme (better totals in theory, but hard to explain line by line and to test; a planner must see *why* each move is suggested); **auto-executing transfers** (moving physical stock needs a human decision: trucks, store capacity, timing).
- **Consequences:** suggestions are simple, explainable ("Lucknow Amausi Warehouse is out of stock (20/day); Mumbai Central Warehouse holds 2,314, 554 above max") and deterministic. One donor per receiver can leave part of a need uncovered; the PO draft orders the rest (Sugar at Lucknow: 535 transferred, 520 ordered instead of 1,055). In the demo data: 308 suggestions, 25,840 units, ₹48,61,230 at cost.

### D-17 Session in an httpOnly cookie
- **Context:** D-08 kept the JWT in `localStorage`, where any XSS bug could read it; it was marked "revisit before production".
- **Decision:** `POST /api/auth/login` sets the JWT in an **httpOnly, SameSite=Strict** cookie `ivd_token` (Path `/api`, 8 h, `Secure` in production). The browser keeps only the user's name and role, for an instant reload. `POST /api/auth/logout` clears the cookie. `requireAuth` accepts the cookie **or** an `Authorization: Bearer` header, so Postman, scripts and the tests keep working.
- **Rejected:** token in `localStorage` (readable by XSS); **separate CSRF tokens** (SameSite=Strict already stops cross-site requests from carrying the cookie, and the app is served same-origin through the `/api` proxy, so a token would add moving parts without extra protection); server-side sessions (state to store and share).
- **Consequences:** JavaScript can no longer read the session. Everyone signs in once after the upgrade. If the web app and API are ever hosted on different sites, SameSite and CORS (`credentials: true`) must be reviewed.

### D-18 Audit trail as an append-only table
- **Context:** with transfers, imports and exports the app now changes stock; reviewers need to see who did what and when.
- **Decision:** a new `AuditLog` table, written by `recordAudit()` (inside the same transaction as the change it describes, where there is one) and never updated or deleted by the app. Recorded: sign-ins, alert acknowledge/resolve, transfers, imports, exports and notifications. Shown on the Activity log page (Planner, Ops Head) via `GET /api/audit`.
- **Rejected:** log files (hard to filter and show in the app, lost with the server's disk, can't be written in the same transaction as the stock change).
- **Consequences:** each action has one plain-English line plus optional JSON details. The table grows without limit; archiving is a production task.

### D-19 Notifications with an outbox fallback
- **Context:** users asked for alerts by email or chat, but the demo must work on a laptop with no mail account or webhook.
- **Decision:** after each alert sync that creates new alerts at or above `NOTIFY_MIN_SEVERITY` (default High), `notificationService` sends one digest by email (`SMTP_URL`, via nodemailer) and/or to a chat webhook (`ALERT_WEBHOOK_URL`). With neither configured, the message is kept in the **in-app outbox**. Every attempt is a `Notification` row (Sent / Failed / Logged). A send failure is recorded and **never breaks the alert job**. The seed never sends.
- **Rejected:** email-only (needs an account for every demo); sending inside the request that changed stock (a slow mail server would slow the user down); WhatsApp (needs a business account; not built).
- **Consequences:** the Notifications page shows channel status, a test button and history. Production needs a real SMTP account or webhook URL.

### D-20 Import with preview-then-apply
- **Context:** stock counts arrive as spreadsheets; a bad row must not half-update stock.
- **Decision:** `POST /api/import/stock` (CSV or Excel, max 2 MB) runs in two modes. **Preview** checks every row and labels it update / new / unchanged / error, with a message. **Apply** runs only with 0 errors, all-or-nothing in one transaction: one Adjustment movement per changed row with an **IMP-** reference, items created or updated, alerts re-synced, activity logged.
- **Rejected:** applying valid rows and skipping bad ones (a partial import is hard to spot and undo); overwriting quantities without movements (history and trends would no longer add up).
- **Consequences:** imports are traceable in movements and the Activity log, and the trend stays consistent with stock. A template is available (`GET /api/import/template.csv`).

### D-21 One manager for every location
- **Context:** until 17 Dec 2026 the demo had a single Store Manager (Bengaluru), so 17 of the 18 locations had nobody who could sign in and see only their own stock, and the scoping rule was only exercised for one location.
- **Decision:** the seed creates one Store Manager for each of the 18 locations (5 warehouses and 13 stores), 20 users in all. They keep the existing `Manager` role and are tied to their location by `User.locationId`; managers are listed in `LOCATION_MANAGERS` in `prisma/seed-data.ts`, and the seed stops if a location has no manager, two managers, or a manager points at an unknown location.
- **Rejected:** a separate Warehouse Manager role (the rights would be identical, so it would add a role without adding a rule); a many-to-many user-to-location table (no one manages more than one location; the Planner and Ops Head already see all); linking users directly to products (access follows the location's range, D-14).
- **Consequences:** every location can be demonstrated from its own manager's view, with no code change: `resolveLocationScope` (D-09) already handles any `locationId`. A test signs in as all 18 managers and checks each sees exactly their own location's stock. Adding a location now means adding it and its manager to the seed data.

### D-22 ERP/WMS sync is off by default and loads movements, not stock levels
- **Context:** Phase 2 adds a scheduled data sync. The demo figures in every document and deck come from a deterministic seed (D-06); a sync that ran on its own would change them on every start. The real ERP is not available yet, so its format is not known.
- **Decision:** `SYNC_SOURCE` is `off` unless set (`simulated` = a seeded demo feed, `http` = `ERP_URL?since=<cursor>`). The source sends **stock movements**, not stock levels; each is checked (Zod row shape, known SKU and location, sign matches the type, no future timestamp, stock never below zero) and the good ones are written in one transaction with the stock, alerts and backorders. A row whose reference was already loaded is skipped, so a re-run is safe. Bad rows go to `SyncRejection` with the reason and the raw row. Every run is a `SyncRun`. HTTP calls retry 3 times with back-off and honour `Retry-After`.
- **Rejected:** overwriting stock levels from the source (loses the movement history every KPI and chart is built from); rejecting the whole batch on one bad row (one typo would stop all updates); syncing on by default (the demo numbers would drift).
- **Consequences:** a stale-data banner appears on every page when the sync is on and the last success is older than `SYNC_STALE_AFTER_MINUTES`. The HTTP source is tested against a fake endpoint only; it must be checked against the real ERP before go-live (R-01).

### D-23 Forecast with a weekday-seasonal moving average
- **Context:** Planners set reorder points and max stock by hand. Phase 2 asks for suggested levels from demand. There are 90 days of daily sales per item; most items sell a few units a day with a clear weekday pattern.
- **Decision:** level = average daily sales over the last 28 complete days; weekday index = that weekday's average ÷ the overall average (from 90 days); forecast = level × index for the next 28 days. Error σ = RMS of the last 28 days' forecast error. Reorder point = lead-time demand + 1.65 σ √(lead time) (95% service level; lead time 7 days for warehouses, 3 for stores); max stock = reorder point + 14 days of demand, rounded up to packs of 5. Nothing changes until a Planner or the Ops Head presses **Apply** (audit-logged).
- **Rejected:** ARIMA / Prophet / ML models (more moving parts than 90 days of history can support, harder to explain to a planner); changing levels automatically (planners must stay in control).
- **Consequences:** the method is explainable on one line and unit-tested. Lead times are constants per location type until supplier lead times are captured; revisit when a year of history exists (yearly seasonality).

### D-24 PostgreSQL through a generated schema; SQLite stays for development
- **Context:** production needs a server database with backups; SQLite keeps local setup to one command. Prisma ties a schema file to one provider.
- **Decision:** `prisma/schema.prisma` (SQLite) stays the source of truth. `npm run db:pg:schema` writes `prisma/postgres/schema.prisma` with the provider swapped, and `npm run db:pg:check` fails if it is out of date. PostgreSQL has its own migration folder. The one raw SQL query (daily totals) has a PostgreSQL version chosen from `DATABASE_URL`. Docker Compose runs PostgreSQL 16, the app, Caddy (HTTPS) and a nightly `pg_dump`.
- **Rejected:** switching development to PostgreSQL (every contributor would need a database server); two hand-kept schema files (they drift).
- **Consequences:** a schema change needs `npm run db:pg:schema` and a PostgreSQL migration as well; the check script catches a forgotten one. See [DEPLOYMENT.md](DEPLOYMENT.md).

---

### Template

```markdown
### D-NN Title (the decision, not the problem)
- **Context:** what forces the decision (constraints, evidence)
- **Decision:** what we do
- **Rejected:** alternatives and why not
- **Consequences:** what we accept; when to revisit
```
