# QA Test Plan, Data Reconciliation and Bug Report

| | |
|---|---|
| **Document** | QA Test Plan, Reconciliation & Bug Report (Deliverable 6 of 9) |
| **Author / Date** | [Intern Name] / [Date] |
| **Build tested** | Version 1.5.0 (18 Dec 2026) · demo dataset from `npm run seed`; server suite also on PostgreSQL 16.6 *(v1.4.0 was tested at git commit `b86de33`)* |
| **Result** | ✅ **368 / 368 automated tests pass (262 server, 106 client); the 262 server tests also pass on PostgreSQL 16.6 · 29 / 29 reconciliation checks at 0% variance (v1.4 data, unchanged in v1.5) · 0 open P0/P1 bugs** · Docker Compose stack run, incl. a backup restore (TC-78) |

---

## 1. Approach

| Level | Tool | What it covers | How to run |
|---|---|---|---|
| Unit | Vitest | Stock rules, KPI maths, alert planning, AI interpretation, formatting | `npm.cmd test` |
| API / integration | Vitest + Supertest on a separate test database | Every endpoint, role rules, validation, errors | `npm.cmd test` |
| UI component | Vitest + Testing Library | Pages and components, login and cookie session, home page, menu groups, alerts actions, AI chat, transfers, purchase orders, reports, import, notifications, activity log; v1.5: backorders, data sync, stale-data banner, period picker (custom date range) | `npm.cmd test` |
| Accessibility | axe-core (in tests and in a real browser) | WCAG 2.2 AA rules on every page and interaction state | `npm.cmd test` + browser audit |
| Manual / exploratory | Browser at 1440, 1100, 768 and 375 px | Visual layout, responsiveness, end-to-end flows per role | Section 2 "Manual" rows |
| Data reconciliation | SQL on the database vs API results | Dashboard numbers equal the source data | Section 3 |
| PostgreSQL (*v1.5*) | The same server tests with `TEST_DATABASE_URL` on PostgreSQL 16.6 | Every server test on the production database; seed figures identical to SQLite | [DEPLOYMENT.md §9](../DEPLOYMENT.md#9-changing-the-database-schema-developers) |

Test data: the deterministic seed (18 locations: 5 warehouses and 13 stores; 180 products; 2,253 items;
2,14,034 movements). Warehouses stock every product and each store its own range. API tests
run against `server/prisma/test.db`, rebuilt before every run, never the dev database. Since v1.5 the seed
also adds 89 backorders (64 open, 25 fulfilled); the data sync is off, so no other figure changed.

## 2. Test case table

**Automated** = covered by the named test file (`server/tests/…` or `client/src/…`) and run on every `npm test`.
**Manual** = verified by hand in the browser during development.

### 2.1 Functional flows

| ID | Scenario | Preconditions | Steps | Expected result | Covered by | Result |
|---|---|---|---|---|---|---|
| TC-01 | Successful login | Seeded users | Enter `sandeep@demo.local` / `Sandeep@123`, Sign in | Home opens; "Welcome back, Sandeep" toast; session held in an httpOnly cookie, no token in browser storage | `auth.api.test`, `LoginPage.test`, Manual | ✅ Pass |
| TC-02 | Login with capitals in email | — | Sign in as `Naruto@demo.local` | Signs in (emails are case-insensitive) | `auth.api.test`, Manual | ✅ Pass |
| TC-03 | Wrong password | — | Wrong password | "Invalid email or password"; same message for unknown email | `auth.api.test`, `LoginPage.test` | ✅ Pass |
| TC-04 | Expired / forged token | Token expired or signed with another secret | Call any API | 401; app returns to login with "session expired" | `auth.api.test` | ✅ Pass |
| TC-05 | Home KPIs | Planner | Open Home | 6 KPI cards (7 since v1.5, see TC-72) with change vs 30 days ago; counts equal the inventory filters | `dashboard.api.test`, `DashboardPage.test` | ✅ Pass |
| TC-06 | 30/60/90-day trend | Planner | Open Home; switch 30 / 60 / 90 days | 90 points by default (`days` 7–180); last point = current stock value | `dashboard.api.test`, `DashboardPage.test` | ✅ Pass |
| TC-07 | Top 5 at-risk | Planner | Open Home | ≤ 5 items, out of stock first, then lowest days of cover | `dashboard.api.test`, `calculations.test` | ✅ Pass |
| TC-08 | SKU search | Planner | Search "rice" / "gro-001" | One row per location that stocks the product, case-insensitive | `inventory.api.test`, Manual | ✅ Pass |
| TC-09 | Filters + sort + paging | Planner | status=Low, sort by days of cover; page 2 | Only Low items; sorted; 10 per page, correct totals | `inventory.api.test`, `inventoryParams.test` | ✅ Pass |
| TC-10 | CSV export | Planner | Filter Grocery → Export CSV | File with header + 386 rows; opens in Excel | `inventory.api.test`, Manual | ✅ Pass |
| TC-11 | Product drill-down | Planner | Open Sugar 1kg | 14 of 18 locations (the ones that stock it); totals = sum of rows; days of cover 19.1 overall, 0 at Lucknow Amausi Warehouse and Kochi MG Road Store (out of stock); Mumbai Central Warehouse shown as Overstock; history ends at current stock | `products.api.test`, Manual | ✅ Pass |
| TC-12 | Alerts generated automatically | Item crosses reorder point / max | Run alert sync | Alert created with correct type and severity; cleared problem auto-resolved | `stockRules.test` | ✅ Pass |
| TC-13 | Acknowledge alert | Open alert | Acknowledge | Status Acknowledged; counts and sidebar badge update | `alerts.api.test`, `alerts.test`, Manual | ✅ Pass |
| TC-14 | Resolve alert | Planner, open alert | Resolve → Confirm | Status Resolved; resolving again → 409 | `alerts.api.test`, `alerts.test`, Manual | ✅ Pass |
| TC-15 | Resolved alert not re-raised | Alert resolved, problem persists | Next alert sync | No new alert for 24 h; a worse problem is still raised | `stockRules.test`, `alerts.api.test` | ✅ Pass |
| TC-16 | AI daily summary | Any role | Open AI Insights | Summary + "Based on N items" + review label | `ai.api.test`, `ai.test.tsx` | ✅ Pass |
| TC-17 | AI question grounded | Planner | Ask "Which items will run out this week?" | Every item named is in the data shown; headline count = matching items | `ai.api.test` | ✅ Pass |
| TC-18 | AI off-topic | — | Ask "What is the capital of France?" | Polite decline; no data used; never sent to the LLM | `ai.test`, `ai.api.test`, Manual | ✅ Pass |
| TC-19 | AI service failure | LLM errors / refuses | Ask a question | Offline assistant answers; notice explains the fallback | `ai.test`, `ai.api.test` | ✅ Pass |
| TC-20 | Responsive layout | — | View every page at 375, 768, 1100, 1440 px | No sideways page scroll; drawer menu on phones | Manual | ✅ Pass |
| TC-21 | Accessibility | — | axe audit on every page and open menu/drawer/confirm states | 0 violations | `a11y.test.tsx`, Manual (browser) | ✅ Pass |
| TC-22 | Logo returns Home | — | Click the logo in the sidebar, collapsed sidebar, top bar and phone drawer | Home opens each time | `layout.test` | ✅ Pass |
| TC-23 | Menu groups by role | Planner, Manager | Open the menu | Planner: Overview, Act, Admin; Manager: no Admin group and no region filter | `layout.test` | ✅ Pass |
| TC-24 | Needs action today | Planner | Open Home | Suggested transfers, reorders to place and high-severity alerts, each with an empty state; one failing tile doesn't break the rest | `DashboardPage.test` | ✅ Pass |
| TC-25 | Region filter | Planner | Choose region West | Inventory, KPIs, trends, transfers, POs and analytics show only West locations; region + location = intersection; bad region → 400 | `inventory.api.test`, `dashboard.api.test`, `transfers.api.test`, `purchaseOrders.api.test`, `analytics.api.test`, `layout.test` | ✅ Pass |
| TC-26 | Excel export | Planner | Filter → Export Excel | `.xlsx` of the filtered view; activity log row `export.inventory` | `inventory.api.test`, `inventory.test` | ✅ Pass |
| TC-27 | Transfer suggestions | Planner | Open Transfers | Out of stock first; quantity reaches reorder point + 14 days of sales, capped by max, multiple of 5, one per receiver; reason shown | `transfers.api.test`, `transfers.test` | ✅ Pass |
| TC-28 | Approve transfer (Sugar 1kg) | Planner | Approve the suggested 535 × Sugar 1kg, Mumbai Central Warehouse → Lucknow Amausi Warehouse | Two Transfer movements with the next TRF- reference (− at Mumbai, + at Lucknow); stock and alerts update; activity log row; quantity above source available → 400 | `transfers.api.test`, `transfers.test`, Manual | ✅ Pass |
| TC-29 | Purchase-order draft | Planner | Open Purchase orders; download Excel and CSV | Lines at/below reorder point minus transfer cover, grouped by supplier, biggest first (Sugar 1kg at Lucknow Amausi Warehouse: 520, not 1,055); files contain a Supplier column; export audited | `purchaseOrders.api.test`, `purchaseOrders.test` | ✅ Pass |
| TC-40 | Reports print | Any role | Open Reports → Print / Save as PDF | One-page report for the current scope; browser print dialog opens | `reports.test`, Manual | ✅ Pass |
| TC-41 | Import preview with errors | Planner | Upload a file with an unknown SKU, unknown location, negative OnHand, Reserved > OnHand | Each row marked error with a message; no Apply button; nothing saved | `import.api.test`, `import.test` | ✅ Pass |
| TC-42 | Import apply | Planner | Upload a clean CSV or Excel file (≤ 2 MB) → Preview → Apply | Stock updated; one Adjustment movement per changed row with an IMP- reference; alerts re-synced; activity log row | `import.api.test`, `import.test` | ✅ Pass |
| TC-43 | Notifications | OpsHead | Open Notifications → Send test | Channel status without secrets; with no SMTP/webhook set the message goes to the outbox; history lists it | `notifications.api.test`, `notifications.test` | ✅ Pass |
| TC-44 | Alert digest | New alerts at/above `NOTIFY_MIN_SEVERITY` | Alert sync | One digest per sync; nothing below the minimum; a failing webhook is recorded as Failed and the alert job carries on | `notifications.api.test` | ✅ Pass |
| TC-45 | Activity log | Planner | Acknowledge an alert, then open Activity log | One readable row (who, when, what); filter by action; a rejected change writes no row | `audit.api.test`, `activity.test` | ✅ Pass |
| TC-46 | Logout | Any role | Sign out | `POST /auth/logout` clears the cookie; next request → login page | `auth.api.test`, `auth.test` | ✅ Pass |
| TC-47 | Data freshness | Any role | Open Home | "Data updated N min ago", amber when older than 24 h | `status.api.test`, `layout.test`, `DashboardPage.test` | ✅ Pass |
| TC-66 | Data sync loads good rows (*v1.5*) | `SYNC_SOURCE=simulated`, Planner | Admin → Data sync → Sync now | A run of 12 rows: 10 loaded (movements, stock and alerts updated in one transaction), 2 rejected with the reason; run in the history and the activity log (`sync.run`) | `sync.api.test`, `sync.test`, Manual | ✅ Pass |
| TC-67 | Rejected rows shown (*v1.5*) | After TC-66 | Open Rejected rows | Each row: reason (e.g. "Unknown SKU UNKNOWN-999", "Stock would go below zero …") and the row exactly as sent | `sync.api.test`, `sync.test`, Manual | ✅ Pass |
| TC-68 | Sync re-run is safe (*v1.5*) | Rows already loaded | Run the same rows again | 0 loaded, all counted as already loaded (skipped); stock unchanged | `sync.api.test` | ✅ Pass |
| TC-69 | ERP failure and retries (*v1.5*) | `SYNC_SOURCE=http`, fake endpoint | Endpoint answers 503 / 429, then 200; another answers 401 | 3 retries waiting 1 / 2 / 4 s or `Retry-After`, then rows and cursor read; 401 gives up at once; a failed run is logged with the error and the next run continues from the last good cursor | `sync.api.test` (fake endpoint; real ERP not tested, R-01) | ✅ Pass |
| TC-70 | Stale-data banner (*v1.5*) | Sync on, last success older than `SYNC_STALE_AFTER_MINUTES` | Open any page as Planner, then as Store Manager | Amber banner with the last sync time; "Check the data sync" link for Planner / Ops Head only; hidden when fresh or when the sync is off | `sync.api.test`, `sync.test`, Manual (threshold set to 2 minutes) | ✅ Pass |
| TC-71 | Backorders list (*v1.5*) | Planner | Open Act → Backorders | 64 open orders, oldest first; 1,009 units; ₹10.1 L waiting; Open / Fulfilled / All switch; summary matches the database; "Customers waiting" tile on Home; count on the product page | `backorders.api.test`, `backorders.test`, Manual | ✅ Pass |
| TC-72 | Stockout rate KPI (*v1.5*) | Planner | Open Home | 7th card: 5.3% (120 out-of-stock ÷ 2,253 stock lines), change in points vs 30 days ago (0.4%); equals the inventory API | `phase2.api.test`, `DashboardPage.test` | ✅ Pass |
| TC-73 | Custom date range (*v1.5*) | Planner | Home trend → Custom, pick From / To; then on a product page | Exactly those days; the same day has the same value as in "last 90 days"; up to 180 days back (Home) / 90 (product) | `phase2.api.test`, `PeriodPicker.test`, Manual | ✅ Pass |
| TC-74 | Demand forecast (*v1.5*) | Planner | Open a product (e.g. Sugar 1kg) | Chart: 28 days of actual sales then 28 days of forecast; per location the suggested reorder point and max stock (packs of 5); no suggestion where nothing sold | `forecast.test`, Manual | ✅ Pass |
| TC-75 | Apply suggested levels (*v1.5*) | Planner | Press Apply on one location | Reorder point and max stock saved; toast shows before → after; alerts re-checked; activity log row `inventory.applyForecast`; nothing changes before Apply | `forecast.test`, Manual | ✅ Pass |
| TC-76 | Fulfil a backorder (*v1.5*) | Planner, stock covers the order | Click Fulfil | Outbound movement `BO-<id>`, stock down by the quantity, status Fulfilled, audit row `backorder.fulfil`; short stock → 409 | `backorders.api.test`, `backorders.test` | ✅ Pass |
| TC-77 | Health check (*v1.5*) | No sign-in | `GET /api/health` | `200`, `"status": "ok"`, version 1.5.0, database `ok`, uptime; `503` when the database is unreachable | `phase2.api.test` (200 case); health `ok` on PostgreSQL checked by hand; the 503 path by code review only | ✅ Pass |
| TC-78 | Production run on PostgreSQL and Docker Compose (*v1.5*) | PostgreSQL 16.6; Docker Desktop on Windows 11 | `TEST_DATABASE_URL=… npm test -w server`; `npm run seed:pg`; production build with `NODE_ENV=production`; `docker compose up -d --build` on empty volumes, then the restore and upgrade steps in `DEPLOYMENT.md` §6–7 | All 262 server tests pass; seed figures identical (2,253 stock lines, 2,14,034 movements, 680 active alerts, 64 open + 25 fulfilled backorders, 20 users; Healthy 1,573 / Low 279 / Out 120 / Over 281); app and API served from one port, health `ok`. Docker: every container healthy in about 50 s with the same figures, HTTPS through Caddy with the redirect, sign-in, first backup 2.1 MB, restore with identical row counts, upgrade kept the data | Manual | ✅ Pass |

### 2.2 Role-based access (RBAC)

| ID | Scenario | Role | Expected result | Covered by | Result |
|---|---|---|---|---|---|
| TC-30 | Inventory scope | Manager | Sees only own store's range (150 of 2,253 items) | `inventory.api.test` | ✅ Pass |
| TC-31 | Request another location | Manager | `?locationId=1` → 403 FORBIDDEN | `inventory.api.test`, `calculations.test` | ✅ Pass |
| TC-32 | Export scope | Manager | CSV and Excel contain only own location (150 rows unfiltered) | `inventory.api.test` | ✅ Pass |
| TC-33 | Dashboard / trends scope | Manager | KPIs and charts for own store only | `dashboard.api.test` | ✅ Pass |
| TC-34 | Product scope | Manager | Product page shows own location only; a product the store doesn't stock → 404 | `products.api.test` | ✅ Pass |
| TC-35 | Resolve not allowed | Manager | Resolve → 403; button not shown in UI | `alerts.api.test`, `alerts.test` | ✅ Pass |
| TC-36 | Other store's alert | Manager | Acknowledge another store's alert → 404 (existence not revealed) | `alerts.api.test` | ✅ Pass |
| TC-37 | AI scope | Manager | AI uses own store data even if another city is named | `ai.api.test` | ✅ Pass |
| TC-38 | Full access | Planner, OpsHead | All 2,253 items; can resolve, approve transfers, import | `inventory.api.test`, `alerts.api.test` | ✅ Pass |
| TC-39 | No token or cookie | — | Every endpoint except login and logout → 401 | `app.test`, `auth.api.test`, `import.api.test`, `status.api.test` | ✅ Pass |
| TC-60 | Admin and act endpoints | Manager | Approve transfer, import, notifications, activity log → 403; Admin menu hidden; transfer suggestions only to or from own store, without Approve | `transfers.api.test`, `import.api.test`, `notifications.api.test`, `audit.api.test`, `transfers.test`, `layout.test` | ✅ Pass |
| TC-61 | Purchase orders and analytics scope | Manager | PO draft, ageing and regions for own store only; another store → 403 | `purchaseOrders.api.test`, `analytics.api.test` | ✅ Pass |
| TC-79 | Backorders scope (*v1.5*) | Manager | Sees only own location's backorders (Kakashi, Mumbai Central Warehouse: 3 open), no Fulfil button; another location → 403; Fulfil → 403 | `backorders.api.test`, `backorders.test`, Manual | ✅ Pass |
| TC-80 | Sync, forecast and Apply scope (*v1.5*) | Manager | Data sync not in menu, its endpoints → 403; forecast for own location only; Apply → 403 | `sync.api.test`, `sync.test`, `forecast.test` | ✅ Pass |
| TC-65 | One manager per location | All 18 managers | Each of the 18 location managers signs in and sees exactly their own location's stock (row count equals that location's range) | `auth.api.test`, `seedData.test` | ✅ Pass |

### 2.3 Edge cases

| ID | Scenario | Expected result | Covered by | Result |
|---|---|---|---|---|
| TC-50 | **Negative stock adjustments** (damage/shrinkage) | Reduce on-hand; on-hand never below 0; available clamps at 0 | `stockRules.test` ("never goes below zero"); reconciliation: 1,748 negative adjustments in data, 0 negative balances | ✅ Pass |
| TC-51 | **Zero-quantity SKUs** | Status Out of stock; days of cover 0, or "No recent sales" if nothing sold | `stockRules.test`, `calculations.test`; 120 such items in data | ✅ Pass |
| TC-52 | Reserved ≥ on hand | Treated as Out of stock (nothing available to sell) | `stockRules.test` | ✅ Pass |
| TC-53 | Boundary values | Available = reorder point → Low; on hand = max → Healthy; max + 1 → Overstock | `stockRules.test` | ✅ Pass |
| TC-54 | **Duplicate records** | Database refuses a second row for the same product + location | Unique constraint; reconciliation: 0 duplicates | ✅ Pass |
| TC-55 | **Null supplier dates** | N/A: the model has no supplier date fields; `supplier` is required (never null) | Schema review | N/A |
| TC-56 | **Stale sync job** | Alert sync failure is logged and retried next cycle; the transaction leaves alerts unchanged. v1.5: a failed data sync is logged as Failed with the error and keeps its cursor; the stale-data banner appears after `SYNC_STALE_AFTER_MINUTES` | Code review; `sync.api.test`, `sync.test` (see TC-69, TC-70) | ✅ Pass |
| TC-57 | Invalid input | `status=Banana`, `page=0`, `pageSize=1000`, bad JSON, `question=""` → 400 with a clear message | `inventory.api.test`, `app.test`, `ai.api.test` | ✅ Pass |
| TC-58 | Transfers balance | Each transfer's − and + rows sum to 0, including transfers approved in the app | Reconciliation: 4,390 transfers, 0 unbalanced; `transfers.api.test` | ✅ Pass |
| TC-62 | Transfer larger than available, or same location | 400 VALIDATION_ERROR; nothing saved | `transfers.api.test`, `transfers.test` | ✅ Pass |
| TC-63 | Bad import file | Missing columns, unsupported type or file over 2 MB → 400 or refused before upload; a file with any error row cannot be applied | `import.api.test`, `import.test` | ✅ Pass |
| TC-64 | Notification channel down | A failing email/webhook is stored as Failed with the error; the alert job never stops; the webhook URL is never shown | `notifications.api.test` | ✅ Pass |
| TC-81 | Bad sync rows (*v1.5*) | Unknown SKU or location, product not stocked there, wrong sign for the type, future timestamp, stock below zero → that row rejected with the reason; the other rows still load | `sync.api.test` | ✅ Pass |
| TC-82 | Invalid date range (*v1.5*) | From after To, a future date, too far back, or only one date → message, range not applied; API → 400 | `PeriodPicker.test`, `phase2.api.test` | ✅ Pass |
| TC-83 | Backorder first in, first out (*v1.5*) | New stock covers only some orders → the oldest are fulfilled first; a newer order never jumps an older one for the same item | `backorders.api.test` | ✅ Pass |
| TC-84 | Product with no recent sales (*v1.5*) | No forecast suggestion; Apply disabled; API → 409 | `forecast.test` (no suggestion); disabled Apply and the 409 by code review | ✅ Pass |
| TC-59 | Formula / CSV injection | Text starting `= + - @` is neutralised in CSV | `calculations.test` | ✅ Pass |

## 3. Data reconciliation

### 3.1 Method
For each check, the **dashboard/API value** (what users see) is compared with an **independent SQL
query** run directly on the database. The status rules are re-implemented in SQL, so a bug in the
application logic would show up as a variance.

```sql
-- Total stock value
SELECT ROUND(SUM(i.quantityOnHand * p.unitCost), 2)
FROM InventoryItem i JOIN Product p ON p.id = i.productId;

-- Item counts by status (rules re-implemented independently)
SELECT CASE WHEN (i.quantityOnHand - i.quantityReserved) <= 0 THEN 'OutOfStock'
            WHEN (i.quantityOnHand - i.quantityReserved) <= i.reorderPoint THEN 'Low'
            WHEN i.quantityOnHand > i.maxStock THEN 'Overstock'
            ELSE 'Healthy' END AS status, COUNT(*)
FROM InventoryItem i GROUP BY status;

-- Stock value and units per location
SELECT l.name, SUM(i.quantityOnHand), ROUND(SUM(i.quantityOnHand * p.unitCost))
FROM InventoryItem i JOIN Product p ON p.id = i.productId JOIN Location l ON l.id = i.locationId
GROUP BY l.id;

-- Integrity: duplicates, impossible quantities, unbalanced transfers
SELECT COUNT(*) FROM (SELECT productId, locationId FROM InventoryItem GROUP BY 1, 2 HAVING COUNT(*) > 1);
SELECT COUNT(*) FROM InventoryItem WHERE quantityOnHand < 0 OR quantityReserved < 0 OR quantityReserved > quantityOnHand;
SELECT reference FROM StockMovement WHERE type = 'Transfer' GROUP BY reference HAVING SUM(quantity) <> 0;
```

### 3.2 Acceptable variance rules

| Measure | Acceptable variance | Reason |
|---|---|---|
| Item counts (status, SKUs, alerts) | **0** | Counts must match exactly |
| Quantities (units) | **0** | Integers, no rounding |
| Money totals | ≤ **₹1 per row** and ≤ **0.01%** of the total | Rounding to whole rupees in charts |
| ERP comparisons (once the real feed is connected) | ≤ **0.5%** of units per location, explained line by line | Timing differences between sync runs |

### 3.3 Results: run on 17 Dec 2026 (all locations)

Dataset (v1.4 seed, re-run 17 Dec 2026): 18 locations (5 warehouses, 13 stores), 180 products, 2,253 stock lines (warehouses stock
every product; each store carries its own range).

| # | Check | Dashboard / API | SQL | Variance | Result |
|---|---|---|---|---|---|
| 1 | Total stock value | ₹5,29,56,461 | ₹5,29,56,461 | 0 | ✅ |
| 2 | SKUs in stock | 180 | 180 | 0 | ✅ |
| 3 | Low-stock items | 279 | 279 | 0 | ✅ |
| 4 | Out-of-stock items | 120 | 120 | 0 | ✅ |
| 5 | Overstock items | 281 | 281 | 0 | ✅ |
| 6 | Healthy items | 1,573 | 1,573 | 0 | ✅ |
| 7 | Bengaluru stock value (Manager view) | ₹33,27,551 | ₹33,27,551 | 0 | ✅ |
| 8 | Open alerts | 468 | 468 | 0 | ✅ |
| 9 | Acknowledged alerts | 212 | 212 | 0 | ✅ |
| 10 | Resolved alerts | 30 | 30 | 0 | ✅ |
| 11 | Almonds 500g (GRO-008), units on hand, all locations (13 locations) | 1,239 | 1,239 | 0 | ✅ |

**By location** (value at cost / units on hand), largest first:

| Location | Dashboard value | SQL value | Dashboard units | SQL units | Variance |
|---|---|---|---|---|---|
| Mumbai Central Warehouse | ₹82,28,735 | ₹82,28,735 | 41,651 | 41,651 | 0 |
| Hyderabad Gachibowli Warehouse | ₹72,56,529 | ₹72,56,529 | 29,298 | 29,298 | 0 |
| Delhi North Warehouse | ₹71,40,524 | ₹71,40,524 | 33,782 | 33,782 | 0 |
| Ahmedabad Naroda Warehouse | ₹55,35,391 | ₹55,35,391 | 26,432 | 26,432 | 0 |
| Lucknow Amausi Warehouse | ₹49,51,431 | ₹49,51,431 | 24,748 | 24,748 | 0 |
| Bengaluru Indiranagar Store | ₹33,27,551 | ₹33,27,551 | 14,346 | 14,346 | 0 |
| Pune Koregaon Park Store | ₹23,02,743 | ₹23,02,743 | 11,270 | 11,270 | 0 |
| Chennai T. Nagar Store | ₹19,86,052 | ₹19,86,052 | 8,799 | 8,799 | 0 |
| Jaipur MI Road Store | ₹15,26,900 | ₹15,26,900 | 6,886 | 6,886 | 0 |
| Kolkata Park Street Store | ₹14,92,206 | ₹14,92,206 | 6,736 | 6,736 | 0 |
| Kochi MG Road Store | ₹14,75,006 | ₹14,75,006 | 6,715 | 6,715 | 0 |
| Chandigarh Sector 17 Store | ₹14,16,042 | ₹14,16,042 | 6,326 | 6,326 | 0 |
| Indore Vijay Nagar Store | ₹12,95,791 | ₹12,95,791 | 4,991 | 4,991 | 0 |
| Surat Adajan Store | ₹12,66,693 | ₹12,66,693 | 6,684 | 6,684 | 0 |
| Coimbatore RS Puram Store | ₹11,23,164 | ₹11,23,164 | 5,310 | 5,310 | 0 |
| Guwahati Paltan Bazaar Store | ₹10,43,371 | ₹10,43,371 | 4,498 | 4,498 | 0 |
| Bhubaneswar Saheed Nagar Store | ₹8,48,120 | ₹8,48,120 | 3,866 | 3,866 | 0 |
| Nagpur Sitabuldi Store | ₹7,40,212 | ₹7,40,212 | 4,469 | 4,469 | 0 |

Warehouses hold ₹3,31,12,610 (62.5%) of stock value; stores ₹1,98,43,851 (37.5%).

**Integrity:** 0 duplicate item rows · 0 negative or over-reserved quantities · 4,390 transfers, 0 unbalanced ·
120 zero-quantity items (all correctly shown as Out of stock).

**Conclusion:** 29 / 29 checks (11 headline + 18 locations) reconcile with **0 variance**.

**v1.5 note (18 Dec 2026):** v1.5 adds backorders only; with the sync off no stock figure changed, so these
results still hold. The PostgreSQL seed gave the same figures (Healthy 1,573 / Low 279 / Out 120 / Over 281).
A reconciliation against the real ERP is still to do (R-01).

### 3.4 Reconciliation audit template (for future runs)

| Run date | Run by | Scope (location / SKUs) | Check | Dashboard value | Source value (SQL / ERP) | Variance | Within rule? | Explanation / action |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | ☐ Yes ☐ No | |

## 4. Bug report tracker

### 4.1 Severity definitions

| Severity | Definition | Example | Target fix |
|---|---|---|---|
| **P0: Critical** | Wrong numbers, data loss, security hole, or the app is unusable | Managers can see other stores' data | Immediately; blocks release |
| **P1: High** | A core feature fails with no workaround | Users cannot sign in | Before UAT sign-off |
| **P2: Medium** | A feature misbehaves but a workaround exists, or a clear UX/accessibility defect | Page scrolls sideways on phones | Before release if possible |
| **P3: Low** | Cosmetic or minor | Overlapping chart labels | Backlog |

### 4.2 Bugs found during development and testing

| ID | Summary | Severity | Found in | Status | Fix |
|---|---|---|---|---|---|
| BUG-01 | API started on the wrong port when another tool set `PORT` | P2 | Setup | ✅ Fixed | Dedicated `API_PORT` variable |
| BUG-02 | Login page scrolled sideways on narrow screens | P2 | UI build | ✅ Fixed | Grid column could shrink |
| BUG-03 | Large blank area below the dashboard (hidden data tables stretched the page) | P2 | UI build | ✅ Fixed | Wrapped hidden tables correctly |
| BUG-04 | Category labels overlapped on the health chart | P3 | UI build | ✅ Fixed | Labels wrap to two lines |
| BUG-05 | **Resolved alerts re-appeared within 5 minutes** while a reorder was pending | P1 | Alerts testing | ✅ Fixed | 24-hour cooldown after manual resolve |
| BUG-06 | Off-topic AI question ("capital of France") answered as a stock-value question | P2 | AI testing | ✅ Fixed | Generic words need an inventory word too |
| BUG-07 | App crashed if the session check returned malformed data | P2 | AI testing | ✅ Fixed | Session kept unless a valid user returns |
| BUG-08 | Button names didn't match visible text (Refresh, Confirm resolve), so voice control failed | P2 | Accessibility audit | ✅ Fixed | Names include the visible text |
| BUG-09 | KPI labels broke heading order for screen readers | P3 | Accessibility audit | ✅ Fixed | Labels are text, not headings |
| BUG-10 | **Sign-in failed for seeded emails containing capital letters** | P1 | Account change | ✅ Fixed | Seed stores emails in lowercase |
| BUG-11 | App not reachable from a phone on the same Wi-Fi | P3 | Demo setup | Open (environment) | Not a code defect: shared/public Wi-Fi blocks device-to-device traffic. Workaround: phone hotspot or home Wi-Fi |

### 4.3 New-bug template

| ID | Summary | Steps to reproduce | Expected | Actual | Severity | Role / browser / screen size | Screenshot | Status |
|---|---|---|---|---|---|---|---|---|

## 5. UAT sign-off criteria

| # | Criterion | Status |
|---|---|---|
| 1 | All automated tests pass (`npm test`) | ✅ 368 / 368 (and the 262 server tests on PostgreSQL 16.6) |
| 2 | 0 open P0 and P1 bugs | ✅ |
| 3 | Reconciliation: all checks within variance rules | ✅ 29 / 29, 0 variance |
| 4 | Each role (Planner, Manager, OpsHead) completes its key tasks unaided in UAT | ☐ Pending UAT session |
| 5 | Accessibility: 0 axe violations | ✅ |
| 6 | KPI formulas signed off by Finance (`02` §7) | ☐ Pending (now incl. the Stockout rate) |
| 7 | Data sync checked against the real ERP in a test environment (*v1.5*) | ☐ Pending (R-01) |
| 8 | Production stack run with Docker Compose, incl. a backup restore (*v1.5*) | ✅ On a test machine, 18 Dec 2026 (TC-78); repeat on the real server |

| Name | Role | Decision | Signature | Date |
|---|---|---|---|---|
| [Name] | QA / Engineering lead | ☐ Accept ☐ Reject | | |
| Meera | Product owner | ☐ Accept ☐ Reject | | |
