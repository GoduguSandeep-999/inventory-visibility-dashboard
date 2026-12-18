# Test Report: Requirements Traceability (RTM) and NFR Results

**Product:** Inventory Visibility Dashboard · **Version tested:** 1.5.0 (see [CHANGELOG](../CHANGELOG.md))
**Run date:** 18 Dec 2026 · **Environment:** Windows 11, Node.js, SQLite seeded demo data (180 products, 18 locations: 5 warehouses stock every product, each of 13 stores its own range = 2,253 stock lines); the server suite again on PostgreSQL 16.6; the Docker Compose stack on Docker Desktop

This report answers two questions: *is every requirement tested?* (the RTM) and *does the system
meet its non-functional targets?* (NFR results). Test cases, the SQL reconciliation and the bug
log are in [deliverable 06](deliverables/06-qa-test-plan-and-reconciliation.md); the requirements
are in the [SRS](deliverables/02-srs-and-kpi-dictionary.md).

## 1. Summary

| Measure | Result |
|---|---|
| Automated tests | **368 / 368 passed** (262 server, 106 client), `npm test`; the 262 server tests also pass on PostgreSQL 16.6 |
| Functional requirements | **19 of 19 built and tested** (FR-14 backorders and FR-19 custom date range finished in v1.5); plus 10 features added in v1.4 and 5 in v1.5, all tested (sections 2.1, 2.2) |
| Requirements with no test | **0** of the built ones |
| NFRs | **13 of 13 met** (NFR-02 source refresh now met by the ERP/WMS sync, v1.5) |
| API contract | All 40 endpoints are in [openapi.json](openapi.json) and real responses match it (`openapi.contract.test.ts`) |
| Data reconciliation | 29 / 29 checks (11 headline + 18 locations), 0 variance, re-run on the v1.4 data on 17 Dec 2026 (deliverable 06 §3.3) |
| Accessibility | axe-core: 0 violations on every page (login, Home, layout, alerts, AI, tables, and the six v1.4 pages: transfers incl. the approve dialog, purchase orders, reports, import, notifications, activity log; WCAG 2.2 AA), and the v1.5 pages (backorders, data sync, the stale-data banner) |
| Open defects | 1 (BUG-11, environment: public Wi-Fi blocks phone access; not a code defect) |

### Tests per file

| Server file | Tests | Client file | Tests |
|---|---:|---|---:|
| `ai.test.ts` (interpreter, rules, writers, Claude provider) | 29 | `DashboardPage.test.tsx` (home page) | 9 |
| `openapi.contract.test.ts` (incl. Phase 2 routes) | 28 | `layout.test.tsx` (menu groups, logo → Home, region filter, freshness) | 9 |
| `calculations.test.ts` (KPIs, reorder, scoping, CSV) | 20 | `components.test.tsx` | 8 |
| `stockRules.test.ts` | 20 | `transfers.test.tsx` | 8 |
| `ai.api.test.ts` | 17 | `a11y.test.tsx` (axe, error boundary) | 7 |
| `inventory.api.test.ts` (incl. region, Excel export) | 16 | `alerts.test.tsx` | 7 |
| `auth.api.test.ts` (incl. cookie, logout, sign-in audit, all 18 managers) | 15 | `ai.test.tsx` (AI page) | 7 |
| `phase2.api.test.ts` (custom date range, stockout rate, health) | 11 | `LoginPage.test.tsx` | 6 |
| `alerts.api.test.ts` | 10 | `inventoryParams.test.ts` | 6 |
| `import.api.test.ts` | 10 | `sync.test.tsx` (data sync page, stale-data banner) | 6 |
| `sync.api.test.ts` (ERP/WMS sync, retries, rejections) | 10 | `auth.test.tsx` (cookie session, logout) | 5 |
| `transfers.api.test.ts` | 10 | `format.test.ts` | 5 |
| `dashboard.api.test.ts` (incl. `days`, `region`) | 9 | `import.test.tsx` | 5 |
| `backorders.api.test.ts` (scope, fulfil, first in first out) | 8 | `activity.test.tsx` | 3 |
| `seedData.test.ts` (seed catalogue, demo users) | 8 | `backorders.test.tsx` | 3 |
| `products.api.test.ts` | 7 | `PeriodPicker.test.tsx` (custom date range) | 3 |
| `analytics.api.test.ts` (ageing, regions) | 6 | `purchaseOrders.test.tsx` | 3 |
| `forecast.test.ts` (forecast maths, apply by role) | 6 | `inventory.test.tsx` (region in URL and exports) | 2 |
| `app.test.ts` | 5 | `notifications.test.tsx` | 2 |
| `notifications.api.test.ts` | 5 | `reports.test.tsx` | 2 |
| `purchaseOrders.api.test.ts` | 5 | | |
| `audit.api.test.ts` | 4 | | |
| `status.api.test.ts` (data freshness) | 3 | | |
| **Server total (23 files)** | **262** | **Client total (20 files)** | **106** |

## 2. Requirements Traceability Matrix (RTM)

Each row links a requirement to its user story ([02a](deliverables/02a-user-stories.md)), the
code that implements it and the tests that prove it. "Manual" means a step in the UAT script or the
reconciliation, not an automated test.

| Req | Requirement | Story | Implemented in | Verified by | Result |
|---|---|---|---|---|---|
| FR-01 | Email/password sign-in, sessions expire | US-01 | `authService.ts`, `middleware/auth.ts` | `auth.api`: token + user, any letter case, generic 401, same message for unknown email, 400 on bad input, no/foreign/expired token rejected; `LoginPage.test` | ✅ Pass |
| RBAC | Role matrix: Planner, Manager, OpsHead | US-02, US-11, US-12 | `accessScope.ts`, `routes/index.ts` | `calculations`: role scoping (4); `inventory.api`: Manager sees only their store's range (150 items), 403 for another location; `products.api`: Manager gets 404 for a product their store doesn't stock; `alerts.api`: Manager can't resolve (403), 404 for other stores; `ai.api`: Manager scoped even if another city is named | ✅ Pass |
| FR-02 | Stock per product per location (on hand, reserved, available) | US-09 | `inventoryService.ts`, `stockRules.ts` | `stockRules`: available = on hand − reserved, never < 0; `inventory.api`: Planner sees 2,253 items, warehouses stock every product; `seedData`: 5 warehouses and 13 stores, unique product names, every store a partial range, 180 products (30 per category); reconciliation checks 1–6 | ✅ Pass |
| FR-03 | Status: Healthy / Low / Out / Overstock | US-09 | `stockRules.getStockStatus` | `stockRules`: 5 boundary tests (reorder point inclusive, max exclusive, reservations count); `components`: badge always has a text label | ✅ Pass |
| FR-04 | 6 KPI cards with change vs 30 days | US-03 | `dashboardService.ts`, `kpiCalculations.ts` | `calculations`: kpiChange, turnover, null % when previous = 0; `dashboard.api`: every KPI present, counts match inventory API; `DashboardPage.test`; reconciliation checks 7–10 | ✅ Pass |
| FR-05 | Trend, category health, location charts | US-04 | `dashboardService.getTrends` | `dashboard.api`: 90 daily points ending at current value; `?days=` sets 7–180; 2,253 items across 6 categories; 18 locations for Planner, 1 for Manager; `DashboardPage.test`: 30/60/90 switch, top 10 locations with "Show all" | ✅ Pass |
| FR-06 | Top 5 at-risk items | US-05 | `rankAtRisk` | `calculations`: out of stock first, then by days of cover, limit; `dashboard.api`: ≤ 5 items, out of stock first; `DashboardPage.test`: links to product | ✅ Pass |
| FR-07 | Search by name or SKU | US-06 | `queryInventory` | `inventory.api`: case-insensitive name/SKU search | ✅ Pass |
| FR-08 | Filter, sort, paginate | US-07 | `routes/inventory.ts`, `inventoryParams.ts` | `inventory.api`: status, category, location filters, numeric sort, paging, 400 on bad values; `inventoryParams.test` (URL state); `components`: DataTable sort + paging | ✅ Pass |
| FR-09 | Product drill-down, days of cover, reorder qty, movements | US-08 | `productService.ts` | `products.api`: every location that carries the product, Manager scope, Manager 404 for a product their store doesn't stock, 404/400, 90 points ending at current stock, newest-first movements, shorter window; `calculations`: days of cover, reorder in packs of 5 | ✅ Pass |
| FR-10 | Automatic alerts | US-10 | `alertService.ts` (`runAlertSync`, scheduled in `index.ts`) | `stockRules`: severity rules, `planAlertChanges` (create, no duplicate, auto-resolve, type change, severity change, de-duplicate); reconciliation check 12 | ✅ Pass |
| FR-11 | Acknowledge / resolve with role rules | US-11, US-12 | `alertService.updateAlertStatus` | `alerts.api`: Manager acknowledges own, can't resolve, Planner/OpsHead resolve, second resolve = 409, cooldown stops re-creation; `alerts.test` (UI confirm step, Resolve hidden for Managers) | ✅ Pass |
| FR-12 | CSV and Excel export of filtered view | US-13 | `routes/inventory.ts`, `utils/csv.ts`, `utils/xlsx.ts` | `calculations`: quoting, formula neutralising; `inventory.api`: filtered CSV, Manager's location only, Excel file of the filtered view + `export.inventory` audit row (v1.4) | ✅ Pass |
| FR-13 | PDF export | US-18 | Reports page (`pages/reports`), browser Print / Save as PDF (v1.4) | `reports.test`: KPIs, at-risk items, actions and ageing shown, Print calls the browser; a failing block doesn't break the rest | ✅ Pass |
| FR-14 | Backorder tracking | US-19 | `backorderService.ts`, `routes/backorders.ts`, `pages/backorders` (v1.5) | `backorders.api` (8): Planner list and summary match the database, Manager own location only + 403 for another, status and product filters (summary follows the product), Manager 403 on fulfil, 409 when stock is short, fulfil writes `BO-` movement + stock down + audit row, first-in-first-out auto-fulfil never lets a newer order jump an older one; `backorders.test` (3) | ✅ Pass |
| FR-15 | AI daily summary | US-14 | `aiService.ts`, `insightContext.ts` | `ai.api`: summary with grounding data + disclaimer, Manager scoped; `ai`: mock writer summary; `ai.test.tsx`: summary shows its data | ✅ Pass |
| FR-16 | AI Q&A from system data only | US-15, US-16 | `questionInterpreter.ts`, `insightContext.ts`, `suggestions.ts`, providers | `ai`: 9 interpreter tests (intents, time windows, products, synonyms, follow-ups), row selection per intent, suggestions; `ai.api`: run-out-soon, category filter, off-topic declined, product lookup, follow-up context, LLM fallback; `ai.test.tsx` | ✅ Pass |
| FR-17 | "Review before acting" label | US-14, US-15 | `AI_DISCLAIMER`, `AiInsightsPage.tsx` | `ai.api`: disclaimer present; `ai.test.tsx`: notice always shown | ✅ Pass |
| FR-18 | Region filter | US-20 | `region` param on inventory, export, KPIs, trends, transfers, POs, analytics; region picker in the top bar (v1.4) | `inventory.api`: rows limited to the region, intersected with `locationId`, bad region 400, Manager sees nothing outside their region; `dashboard.api`: KPIs and trends match the inventory API; `transfers.api`, `purchaseOrders.api`, `analytics.api`: region filter; `layout.test`: picker filters locations, hidden from Managers | ✅ Pass |
| FR-19 | Custom date range | US-20 | `from` + `to` on trends and product movements (`utils/dateRange.ts`), `PeriodPicker` with a Custom option (v1.5) | `phase2.api`: custom range returns exactly those days, both dates required, from after to / future / too far back = 400; `PeriodPicker.test` (3): presets, custom applied, invalid range explained and not applied | ✅ Pass |
| API | Documented contract (OpenAPI) | – | `docs/openapi.json` | `openapi.contract.test.ts` (28 tests): all 40 endpoints documented, real responses incl. errors match their schemas | ✅ Pass |

### 2.1 Features added in v1.4

| Feature | Story | Implemented in | Verified by | Result |
|---|---|---|---|---|
| FR-20, FR-27, FR-28 Home page ("Needs action today", ageing, regions, freshness) | v1.4 | `pages/DashboardPage.tsx`, `analyticsService.ts`, `routes/status.ts` | `DashboardPage.test` (9): greeting + freshness, KPIs, at-risk links, needs-action with empty states, one failing tile doesn't break the rest, ageing and regions, trend switch; `analytics.api` (6): buckets, DIO formula, slow movers, region and Manager scope, regions add up to inventory totals; `status.api` (3) | ✅ Pass |
| FR-20 Logo → Home, menu groups by role | v1.4 | `components/layout/navigation.ts`, `Sidebar.tsx` | `layout.test`: logo links to Home (sidebar, collapsed sidebar, top bar, mobile drawer); Overview / Act / Admin groups; Admin and region filter hidden from Managers | ✅ Pass |
| FR-21 Transfers (suggest + approve) | v1.4 | `transferService.ts`, `routes/transfers.ts`, `pages/transfers` | `transfers.api` (10): reorder point + 14 days capped by max, packs of 5, best donor, no double promises, Out of Stock first, Manager scope, Manager 403 on approve, 400 on bad requests, two movements + next TRF reference + audit row; `transfers.test` (8): quantity capped and validated, approve with edited quantity, Managers see no Approve button | ✅ Pass |
| FR-22 Purchase-order drafts | v1.4 | `purchaseOrderService.ts`, `routes/purchaseOrders.ts`, `pages/purchaseOrders` | `purchaseOrders.api` (5): reorder lines minus transfer cover, by supplier, filters, Manager scope, Excel/CSV + `purchaseOrder.export` audit; `purchaseOrders.test` (3) | ✅ Pass |
| FR-24 Import stock (preview, apply) | v1.4 | `importService.ts`, `routes/import.ts`, `pages/import` | `import.api` (10): template, row errors, column/location matching, new items need ReorderPoint/MaxStock, Excel, bad files 400, no apply with errors, clean apply writes Adjustment + audit, Manager 403; `import.test` (5) | ✅ Pass |
| FR-25 Notifications (email, webhook, outbox) | v1.4 | `notificationService.ts`, `routes/notifications.ts`, `pages/notifications` | `notifications.api` (5): Manager 403, settings without secrets, test message to outbox + audit, nothing below min severity, one digest per sync, failing webhook recorded not thrown; `notifications.test` (2) | ✅ Pass |
| FR-26 Activity log (audit trail) | v1.4 | `auditService.ts`, `routes/audit.ts`, `pages/activity` | `audit.api` (4): Manager 403, contract shape, acknowledge/resolve write one readable row each, rejected change writes none; `activity.test` (3); sign-in, transfer, import, export audit rows checked in their own API tests | ✅ Pass |
| Cookie sign-in and logout | v1.4 | `routes/auth.ts`, `middleware/auth.ts`, `auth/` | `auth.api`: httpOnly SameSite=Strict `ivd_token` cookie on `/api`, cookie alone authenticates, logout public and clears it, sign-ins audited; `auth.test` (5): session restored from cookie, old stored token dropped, logout, 401 signs out; `LoginPage.test` | ✅ Pass |
| Region filter | v1.4 | see FR-18 | see FR-18 | ✅ Pass |
| Excel export | v1.4 | see FR-12 | see FR-12 | ✅ Pass |

### 2.2 Features added in v1.5 (Phase 2)

| Feature | Story | Implemented in | Verified by | Result |
|---|---|---|---|---|
| FR-29, FR-30 ERP/WMS data sync and Data sync page (NFR-02) | US-29 | `services/sync/`, `routes/sync.ts`, `pages/sync`, scheduled in `index.ts` | `sync.api` (10): good rows loaded with stock and alerts, bad rows rejected with the reason and raw row, re-run skips loaded references, failure logged with the error and the next run continues from the last good cursor, simulated feed, 409 while switched off, Manager 403, HTTP source retries 503/429 with back-off and honours `Retry-After`, gives up on a 401; `sync.test` (3 page tests) | ✅ Pass |
| FR-31 Stale-data banner | US-30 | `components/layout/StaleDataBanner.tsx`, `/status/freshness` sync fields | `sync.api`: freshness reports the last successful sync, no banner while the sync is off; `sync.test` (3): banner with the time and link for Planners, no link for Managers, hidden when fresh or off; stale banner checked in the browser with a 2-minute threshold | ✅ Pass |
| Stockout rate KPI (KPI dictionary) | US-03 | `kpiCalculations.stockoutRate`, `dashboardService.getKpis` | `phase2.api`: rate = out-of-stock ÷ stocked positions, matches the inventory API; `DashboardPage.test`: 7th card | ✅ Pass |
| FR-32 Demand forecast and suggested levels | US-31 | `services/forecast.ts`, `forecastService.ts`, `ForecastChart.tsx`, product page | `forecast` (6): level and weekday pattern (zero error on a perfect pattern), reorder point and max stock maths in packs of 5, no sales = no suggestion, every location gets 28 days of actuals + 28 ahead, Manager scope and 404, apply = Manager 403 / Planner writes the levels + audit row; Apply checked in the browser | ✅ Pass |
| FR-33, FR-34 Health check and production setup (PostgreSQL, Docker) | – | `prisma/postgres/`, `Dockerfile`, `docker-compose.yml`, `deploy/`, `GET /api/health` | All 262 server tests on PostgreSQL 16.6; seed gives identical figures; production build served from PostgreSQL; `phase2.api`: health 200 with version and database `ok`. Docker Compose stack on Docker Desktop: fresh install with the demo data, HTTPS through Caddy, sign-in, backup restore with identical row counts, upgrade keeping the data (deliverable 06, TC-78) | ✅ Pass |

**Coverage result:** every requirement (FR-01 to FR-19, RBAC), every v1.4 feature and every v1.5
feature has at least one automated test. No built requirement relies on manual testing alone.

## 3. Non-functional requirement (NFR) results

Performance was measured on 17 Dec 2026 on the v1.4 seeded database (2,253 stock lines, 2,14,034 movements),
calling each endpoint 7 times and taking the median (maximum in brackets). The v1.5 reads were timed the
same way on 18 Dec 2026 as service calls on the same data.

| NFR | Target | Measured / evidence | Result |
|---|---|---|---|
| NFR-01 Data freshness | Current data on load; manual refresh; "updated X ago" | Client cache 30 s; alerts re-evaluated every 5 min and at start-up; "Data updated N min ago" on Home and in the top bar, amber when older than 24 h (`GET /status/freshness`, v1.4) | ✅ Met |
| NFR-02 Source refresh SLA | Synced every [15] min | ERP/WMS sync every `SYNC_INTERVAL_MINUTES` (default 15) with run history; amber banner on every page after `SYNC_STALE_AFTER_MINUTES` (30) without a success (v1.5). A simulated run of 12 rows took 0.8–1.3 s. Not yet run against the real ERP (risk R-01) | ✅ Met |
| NFR-03 First load | Login loads quickly | Small initial bundle; every page, including the v1.4 pages, loads on demand (code-split) | ✅ Met |
| NFR-04 API performance | Inventory < 200 ms; KPIs < 1.5 s | Inventory list **85 ms** (94); KPIs **0.22 s** (0.25); trends **0.22 s** (0.24); alerts 39 ms; product 9 ms; CSV export 88 ms; transfer suggestions 97 ms; PO draft 102 ms; ageing 134 ms; AI answer (offline) 78 ms; v1.5: product forecast **34 ms** (37), backorders 4 ms, custom-range trend 0.21 s. Two covering indexes on stock movements keep these within target ([D-15](DECISIONS.md#d-15-covering-indexes-for-movement-totals)) | ✅ Met |
| NFR-05 Authentication | Hashed passwords; signed, expiring tokens; generic errors | bcrypt; JWT HS256 in an httpOnly, SameSite=Strict cookie (8 h), token not stored in the browser (v1.4); `auth.api` tests (expired/foreign token, same message, cookie flags, logout) | ✅ Met |
| NFR-06 Authorisation | Role + location checks on every request | Server-side scoping; RBAC tests in 7 files (incl. sync, backorders, forecast) | ✅ Met |
| NFR-07 Input validation | All input validated; one error shape | Zod on every route; `Error` schema checked by contract test | ✅ Met |
| NFR-08 AI abuse/cost | Per-user AI rate limit | 20 requests/min, `429` + `Retry-After` | ✅ Met |
| NFR-09 Audit logging | Who changed which alert, when | `AuditLog` table (v1.4): user, role, action, time and a readable summary for sign-ins, alert acknowledge/resolve, transfers, imports, exports and notifications; v1.5 adds sync runs, fulfilled backorders and applied forecasts; `audit.api` tests | ✅ Met |
| NFR-10 Accessibility | WCAG 2.2 AA | axe: 0 violations on every page, including the six v1.4 pages (checked inside each page test); runs in `npm test` | ✅ Met |
| NFR-11 Responsiveness | Desktop, tablet, phone | Checked at 1440, 1100, 768 and 375 px | ✅ Met |
| NFR-12 AI reliability | Works with no key; falls back if LLM fails | `ai.api` fallback test; `createProvider` tests | ✅ Met |
| NFR-13 Maintainability | Typed, tested, documented | Strict TypeScript; 368 tests; OpenAPI (40 endpoints) + this report; [DEPLOYMENT.md](DEPLOYMENT.md) | ✅ Met |

## 4. Defects

10 of 11 logged defects are fixed (2 were P1: alerts re-appearing within 5 minutes, and sign-in failing
for capitalised emails). The open item, BUG-11, is an environment limit, not a code defect. Full log:
[deliverable 06 §4](deliverables/06-qa-test-plan-and-reconciliation.md#4-bug-report-tracker).

## 5. How to reproduce

```powershell
npm test                                  # all 368 tests (server + client)
npm run test -w server -- openapi         # only the API contract test
# server tests on PostgreSQL: see DEPLOYMENT.md §9 (TEST_DATABASE_URL)
```

Reconciliation SQL: deliverable 06 §3.1. Re-run it after reseeding. Since 17 Dec 2026 the seed gives the same figures whatever day it runs (only the dates move forward).

## 6. Sign-off

| Name | Role | Decision | Date |
|---|---|---|---|
| [Name] | QA / reviewer | ☐ Accept ☐ Accept with conditions ☐ Reject | |
| Meera | Product owner | ☐ Accept ☐ Accept with conditions ☐ Reject | |
