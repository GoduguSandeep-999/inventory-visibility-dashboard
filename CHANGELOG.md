# Release notes

All notable changes to the Inventory Visibility Dashboard. Versions follow
[semantic versioning](https://semver.org): MAJOR for breaking API changes, MINOR for new features,
PATCH for fixes. Every release runs locally only (no production deployment yet).

Each release lists **what changed**, **upgrade steps** and **known issues**.

---

## Unreleased · 18 Dec 2026: the Docker stack, run and fixed

The Docker Compose stack from 1.5.0 has now been run end to end on a Windows 11 test machine with Docker
Desktop (Docker Engine 29.10): a fresh install, a backup restore and an upgrade
([DEPLOYMENT.md](docs/DEPLOYMENT.md)). The fixes below came out of that run. The app changes are the graceful stop and two
corrected settings hints; the version stays 1.5.0 until the next release.

### Fixed
- **Ports 80 and 443 can be moved** (`HTTP_PORT`, `HTTPS_PORT` in `.env`) on a test machine where they
  are taken; here VMware Workstation held port 443. The HTTP-to-HTTPS redirect now keeps the port (it
  sent `http://localhost:8080/x` to `https://localhost/x`).
- **The first backup is no longer empty.** The backup service started with the app and dumped the
  database before the tables existed (a 371-byte file). It now starts once the app is healthy, and the
  log shows each dump's size.
- **Image 1.47 GB → 0.91 GB.** The app's files are no longer re-owned in an extra 459 MB layer. They stay
  owned by root: the app user can read and run its code but not change it.
- **No HSTS on `localhost`.** Once Caddy's local certificate is trusted, HSTS would make Chrome use HTTPS
  on every localhost port for a year, breaking the dev server on `http://localhost:5173`. Real domains
  still get HSTS.
- **No instant 503 while the app restarts.** The proxy waits up to 20 s for the app and checks it every
  10 s (was 30 s).
- **Stopping is clean.** `docker compose stop` and every upgrade waited for Docker's timeout and then
  killed the app and the backup loop (exit code 137): the app, as its container's first process with
  no handler for the stop signal, ignored it, and the backup loop acted on it only after its current
  30 s sleep. The app now runs under a small init process (`init: true`) that passes the signal on; it
  stops taking new connections, lets running requests finish (up to 8 s; Compose gives it 10 s with
  `stop_grace_period`) and closes its database connections before it exits. The backup loop stops at
  once, after finishing a dump if one is running.
- **The Data sync and Notifications pages name the right settings file.** They said to set
  `SYNC_SOURCE` and the alert settings in `server/.env`, which applies only when running with npm;
  with Docker they go in the `.env` next to `docker-compose.yml`. `NOTIFY_MIN_SEVERITY` is now passed
  to the Docker app too (it could not be set there).
- **Restore works from PowerShell too.** The restore in DEPLOYMENT.md now reads the dump inside the
  `backup` container, so the host needs no `gunzip` and the SQL never passes through the host shell.

### Added (documentation)
- **Required Docs pack** in [`docs/Required Docs/`](docs/Required%20Docs/README.md): a PRD, a User Stories
  document with a backlog of stories not built yet, a High-Level Design, a Low-Level Design and a
  Non-Functional Requirements document. Each is drawn from the code and the existing deliverables and has
  a sign-off table. The NFR document proposes NFR-14 to NFR-27 (HTTPS, sign-in protection, availability,
  backups, capacity, monitoring, browsers, privacy and others) next to the agreed NFR-01 to NFR-13.
- **A deck for each Required Doc** (`01-PRD.pptx` to `05-NFR.pptx`, 12 to 16 slides each) next to the
  documents, in the SDLC deck pack's style, built by `docs/ppt-docs/_build/build-required-docs.js`.
  The deck kit's process-step headers now keep the step number clear of the chevron's notch.

### Upgrade
- `git pull`, `docker compose up -d --build`, then `docker compose restart proxy backup` (they read
  `deploy/Caddyfile` and `deploy/backup.sh` only when they start). The data is kept.

### Known issues
- No company server or domain yet, so a Let's Encrypt certificate and HSTS on a real domain are set up
  but not yet seen working.

---

## 1.5.0 · 18 Dec 2026: Phase 2: live data, forecasting and a production setup

### Added
- **ERP/WMS data sync** ([D-22](docs/DECISIONS.md#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels)).
  Stock movements are loaded on a schedule (`SYNC_INTERVAL_MINUTES`, default 15) from a simulated demo
  feed or a real ERP endpoint (`ERP_URL`, 3 retries with back-off). Every row is checked; good rows are
  loaded in one transaction with stock, alerts and backorders, rows already loaded are skipped, and bad
  rows are kept with the reason. **Off by default** (`SYNC_SOURCE=off`), so the demo figures don't move.
- **Admin → Data sync** page (Planner / Ops Head): source and schedule, last success, run history,
  rejected rows with the row as sent, and **Sync now**.
- **Stale-data banner** on every page when the sync is on and has not succeeded for
  `SYNC_STALE_AFTER_MINUTES` (default 30).
- **Backorders** (FR-14): customer orders waiting for stock. New **Act → Backorders** page with open
  units and value, a "Customers waiting" tile on Home, and a count on the product page. Orders are
  fulfilled automatically, oldest first, as soon as stock covers them; Planners and the Ops Head can also
  **Fulfil** one by hand. The demo data has 64 open and 25 fulfilled backorders.
- **Stockout rate KPI** (FR-18): out-of-stock positions ÷ stocked positions, 5.3% in the demo data
  (0.4% 30 days ago). Home now has 7 KPI cards.
- **Custom date range** (FR-19): the Home value trend and the product charts take any from–to dates
  (up to 180 and 90 days back) as well as the 30 / 60 / 90-day presets.
- **Demand forecast** ([D-23](docs/DECISIONS.md#d-23-forecast-with-a-weekday-seasonal-moving-average)):
  the product page shows the next 28 days' expected sales and **suggested reorder point and max stock**
  per location (95% service level). **Apply** writes them (Planner / Ops Head, audited).
- **Production setup** ([D-24](docs/DECISIONS.md#d-24-postgresql-through-a-generated-schema-sqlite-stays-for-development),
  [DEPLOYMENT.md](docs/DEPLOYMENT.md)): PostgreSQL 16 through a generated Prisma schema and its own
  migrations; `Dockerfile` and `docker-compose.yml` (PostgreSQL, app, Caddy with automatic HTTPS,
  nightly `pg_dump` backups); the API serves the built web app in production.
- **`GET /api/health`** now checks the database and returns version and uptime (`503` when the database
  is unreachable).
- 8 new endpoints (40 documented), 3 new tables, 3 new audit actions (`sync.run`, `backorder.fulfil`,
  `inventory.applyForecast`). 52 new tests: 368 in all (262 server, 106 web app).

### Changed
- `GET /dashboard/trends` and `GET /products/:id/movements` accept `from` + `to`, and return the
  `range` used. `GET /status/freshness` also reports the sync.

### Upgrade
- Run `npm install`, then `npm run seed` (applies migration `20261218090000_phase2_sync_backorders`
  and adds the demo backorders). All other demo figures are unchanged.
- Optional: set `SYNC_SOURCE=simulated` in `server/.env` to watch the sync work.
- To deploy: follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Known issues
- The HTTP ERP source has been tested against a fake endpoint only; check it with the real ERP before
  go-live (risk R-01).
- Forecast lead times are fixed per location type (7 days warehouse, 3 days store) until supplier lead
  times are recorded.
- The Docker image and `docker-compose.yml` had not been run at release (Docker needed administrator
  rights on the build machine); they have been since, see Unreleased above. PostgreSQL itself is tested:
  all 262 server tests pass on PostgreSQL 16.6, the seed gives the same figures, and the production build
  serves the app from PostgreSQL.

---

## Included in 1.5.0 · 17 Dec 2026: Stable demo data and a manager for every location

### Fixed
- **Demo data no longer changes with the day it is generated.** The seed's weekend sales dip used the
  real calendar, so each `npm run seed` on a different day moved the weekends and every figure (stock
  value, alerts, the Sugar example). It now counts weekdays as if today were a Thursday: a reseed on any
  day gives identical stock, movements and alerts, and only the dates move forward
  ([D-06](docs/DECISIONS.md#d-06-seeded-90-day-simulation-not-random-snapshots)).

### Added
- **A Store Manager for every location.** The seed now creates 20 users: the Inventory Planner, the
  Operations Head and one manager for each of the 18 locations (Kakashi at Mumbai Central Warehouse,
  Naruto at Bengaluru, Rock Lee at Guwahati, and so on). Each sees only their own location. The README
  lists every login; the architecture document has a new access-model section
  ([D-21](docs/DECISIONS.md#d-21-one-manager-for-every-location)). 3 new tests (316 in all).

### Changed
- Demo data regenerated on 17 Dec 2026 (2,253 stock lines, ₹5.30 Cr). Tests, documents, screenshots and
  all decks updated to the new figures; reconciliation re-run: 29 / 29, 0 variance.

### Upgrade
- Run `npm run seed` once to get the new data.

---

## 1.4.0 · 15 Dec 2026: From seeing problems to acting on them

### Added
- **Home page** (replaces the dashboard at `/`): greeting and data freshness, a **"Needs action
  today"** panel (suggested transfers, reorders to place, high-severity alerts), a 30/60/90-day value
  trend, clickable category and location charts, **stock ageing** (days of inventory, cash tied up in
  slow stock) and a **regions** summary. **Clicking the logo always returns to Home.**
- **Transfers**: suggested moves from surplus to shortage, approved in one click
  (`GET /api/transfers/suggestions`, `POST /api/transfers`).
- **Purchase orders**: draft orders by supplier, minus what transfers already cover; Excel / CSV.
- **Reports**: a one-page stock report you can print or save as PDF.
- **Import stock**: upload CSV or Excel, preview every row, then apply (Planner, Ops Head).
- **Notifications**: new high-severity alerts by email (SMTP) or chat webhook, or the in-app outbox.
- **Activity log**: who did what and when (new `AuditLog` table).
- **Region filter** across the app, and **Excel export** of the inventory list.
- Menu grouped into Overview / Act / Admin; each role sees only what it may use.

### Changed
- **Sign-in uses a secure httpOnly cookie**; the token is no longer stored in the browser. A new
  `POST /api/auth/logout` clears it. The Bearer header still works for API clients.
- Demo data: 30 unsaved warm-up days and stock corrections spread over the last 45 days, so the
  value trend no longer crashes at the start or jumps on the last day. Figures changed
  (2,264 stock lines, ₹5.54 Cr); docs and decks still quote the 1.3.0 figures.
- 313 tests (219 server, 94 client); `docs/openapi.json` documents all 32 endpoints.

### Upgrade steps
1. Stop the app, then `npm install` (adds `exceljs` and `nodemailer`) and **`npm run seed`**.
2. Everyone signs in again once (old browser sessions held the token, not the cookie).
3. Optional: set `SMTP_URL`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO`, `ALERT_WEBHOOK_URL`,
   `NOTIFY_MIN_SEVERITY` in `server/.env` to send alert notifications.

### Known issues
- `npm audit` reports a moderate advisory in `uuid` (used by `exceljs`). It affects a buffer
  argument this app never uses.
- Not included, because they need accounts or people outside the project: hosting with HTTPS,
  PostgreSQL, Finance sign-off of the KPI formulas, and live Claude answers (needs an API key).

---

## 1.3.0 · 15 Dec 2026: 18 locations, 180 products, a range per store

### Added
- **3 new warehouses** (Hyderabad Gachibowli, Ahmedabad Naroda, Lucknow Amausi) and **9 new stores**
  (Jaipur, Kochi, Chandigarh, Indore, Surat, Coimbatore, Nagpur, Bhubaneswar, Guwahati):
  18 locations in total, 5 warehouses and 13 stores.
- **60 new products** (10 per category): 180 in total. **No product name is repeated.** The seed
  stops with an error on a duplicate name, and `server/tests/seedData.test.ts` checks it.
- **A product range per store:** warehouses stock all 180 products; each store carries its own
  share (71–154 products), and every product is in at least 3 stores. 2,241 stock lines in all
  (not 18 × 180), so each product appears at 8–16 locations instead of everywhere.
- Migration `20261215090000_movement_covering_indexes`: two covering indexes on `StockMovement`.

### Changed
- A Store Manager opening a product their store doesn't stock gets `404 NOT_FOUND`, the same as any
  product outside their scope. The product page lists only the locations that stock the product.
- Dashboard: the *Stock by location* chart grows with the number of locations, shows every label,
  and shortens long names with "…" (the tooltip shows the full name).
- The 90-day value trend is summed in SQL instead of loading every movement into the server.
  With the new indexes: inventory list 97 ms, KPIs 0.53 s, trends 0.32 s (all within NFR-04).
- The seed inserts all movements in one transaction: reseeding takes about 1 minute instead of 5.
- The original 120 products keep their SKUs and ids (Sugar 1kg is still product 67). **Location ids
  changed:** warehouses are 1–5, and the Bengaluru store is now id 6 (was 3).
- 203 tests (157 server, 46 client). Docs, the 13 decks (SDLC pack v1.3) and screenshots refreshed.

### Upgrade steps
1. Stop the app (Windows locks the database while it runs).
2. `npm install`, then **`npm run seed`**. This applies the new migration and reloads the demo data.
3. Bookmarked links with `locationId=` in the URL may now point at a different location.

### Known issues
Unchanged from 1.1.0, plus: the stock value trend starts high on the first simulated days, because
of how the 90-day simulation warms up. It is demo data, not a defect in the calculation.

---

## 1.2.0 · 13 Dec 2026: Documentation set completed

### Added
- **OpenAPI 3.1 spec** ([docs/openapi.json](docs/openapi.json)) for all 17 endpoints, with request
  bodies, parameters, response schemas and the standard error shape. Import it into Postman,
  Swagger UI or Insomnia.
- **API contract test** (`server/tests/openapi.contract.test.ts`, 14 tests): fails if a route is
  added without being documented, or if a real response stops matching its schema.
- **Test report** with requirements traceability (RTM) and measured NFR results
  ([docs/TEST_REPORT.md](docs/TEST_REPORT.md)).
- **Decision log** ([docs/DECISIONS.md](docs/DECISIONS.md)): why we chose X over Y, 13 records.
- These release notes.

### Changed
- Version set to 1.2.0 in all `package.json` files.
- Test count is now 196 (150 server, 46 client).

### Upgrade steps
None. No code, schema or data changes; pull and run `npm test`.

### Known issues
Unchanged from 1.1.0 (see below).

---

## 1.1.0 · 11 Dec 2026: Bigger catalogue, smarter AI assistant, refreshed UI

### Added
- **Catalogue doubled:** 120 products in 6 categories (new *Beverages & Snacks*), 720 stock lines,
  69,504 simulated movements over 90 days.
- **AI assistant: new question types:** a single product by partial name ("how is sugar doing?"),
  best sellers, slow movers, open alerts, comparisons by location and by category, and "what can you do?".
- **Follow-up questions keep context:** "what about Pune?" reuses the previous question's type and
  filters. The client sends `previousQuestion` with `POST /ai/ask`.
- **Every AI answer now shows** how the question was understood (`understoodAs`), a *Follow-up*
  badge, and up to 3 suggested next questions that the data can always answer.
- **Chat UI:** starter cards, typing indicator, copy button, *New chat*.

### Changed
- UI polish: navy sidebar, colour-coded KPI cards, breadcrumb and date in the top bar, page footer,
  new sign-in background.
- `POST /ai/ask` and `/ai/summary` responses gained `intent`, `understoodAs`, `followUp` and
  `suggestions` (additive, so existing clients keep working).
- All documents and 13 slide decks refreshed for the new data; SDLC pack v1.1.

### Upgrade steps
1. `npm install`
2. **Reseed the database:** `npm run seed`. The catalogue changed, so product ids changed too
   (Sugar 1kg is now id 67). Bookmarked product links from 1.0 will open different products.

### Known issues
- BUG-11: phones on public or shared Wi-Fi can't reach the dev server (network isolation). Use a
  hotspot or home Wi-Fi.
- Alert history stores timestamps but not *who* acknowledged or resolved (NFR-09, Phase 2).
- FR-18 region filter and FR-19 custom date range are only partly built.

---

## 1.0.0 · 9 Dec 2026: First complete MVP

### Added
- Sign-in with three roles (Planner, Store Manager, Operations Head); role and location rules
  enforced by the server on every request.
- Dashboard: 6 KPI cards vs 30 days ago, 90-day value trend, health by category, stock by
  location, top 5 at-risk items.
- Inventory explorer: search, filter, sort, paginate, filters kept in the URL, CSV export
  (formula-injection safe).
- Product drill-down: stock per location, days of cover, suggested reorder, movement history.
- Alerts: low / out-of-stock / overstock raised automatically every 5 minutes; acknowledge and
  resolve with role rules; 24 h cooldown after a manual resolve.
- AI Insights: daily summary and Q&A grounded in the user's own data, offline writer by default,
  optional Claude provider with automatic fallback.
- Accessibility: WCAG 2.2 AA, checked by axe in the test suite.
- Documentation: README, architecture, API guide, AI feature guide, 9 deliverables, user stories,
  presentation decks and the SDLC deck pack.

### Changed (during 1.0 stabilisation)
- Demo accounts removed from the sign-in page (still documented in the README).
- Dev server reachable from other devices on the network (`host: true`).

### Fixed
- BUG-05 (P1): resolved alerts re-appeared within 5 minutes. Fixed with a 24 h cooldown.
- BUG-10 (P1): sign-in failed for emails with capital letters. Emails are now stored lowercase.
- BUG-01 to BUG-04, BUG-06 to BUG-09: see
  [deliverable 06 §4.2](docs/deliverables/06-qa-test-plan-and-reconciliation.md#42-bugs-found-during-development-and-testing).

### Upgrade steps
First install: see [README](README.md#getting-started).

---

### Template for the next release

```markdown
## X.Y.Z · DD Mon YYYY: One-line theme
### Added / Changed / Fixed / Removed
- What changed, in user terms (link the FR, story or bug id)
### Upgrade steps
- Commands, migrations, reseed needed? Config changes?
### Known issues
- Anything users should know before upgrading
```
