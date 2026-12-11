# QA Test Plan, Data Reconciliation and Bug Report

| | |
|---|---|
| **Document** | QA Test Plan, Reconciliation & Bug Report (Deliverable 6 of 9) |
| **Author / Date** | [Intern Name] / [Date] |
| **Build tested** | Git commit `8398804` (+ docs) · demo dataset from `npm run seed` |
| **Result** | ✅ **182 / 182 automated tests pass · 17 / 17 reconciliation checks at 0% variance · 0 open P0/P1 bugs** |

---

## 1. Approach

| Level | Tool | What it covers | How to run |
|---|---|---|---|
| Unit | Vitest | Stock rules, KPI maths, alert planning, AI interpretation, formatting | `npm.cmd test` |
| API / integration | Vitest + Supertest on a separate test database | Every endpoint, role rules, validation, errors | `npm.cmd test` |
| UI component | Vitest + Testing Library | Pages and components, login flow, alerts actions, AI chat | `npm.cmd test` |
| Accessibility | axe-core (in tests and in a real browser) | WCAG 2.2 AA rules on every page and interaction state | `npm.cmd test` + browser audit |
| Manual / exploratory | Browser at 1440, 1100, 768 and 375 px | Visual layout, responsiveness, end-to-end flows per role | Section 2 "Manual" rows |
| Data reconciliation | SQL on the database vs API results | Dashboard numbers equal the source data | Section 3 |

Test data: the deterministic seed (6 locations, 120 products, 720 items, 69,504 movements). API tests
run against `server/prisma/test.db`, rebuilt before every run, never the dev database.

## 2. Test case table

**Automated** = covered by the named test file (`server/tests/…` or `client/src/…`) and run on every `npm test`.
**Manual** = verified by hand in the browser during development.

### 2.1 Functional flows

| ID | Scenario | Preconditions | Steps | Expected result | Covered by | Result |
|---|---|---|---|---|---|---|
| TC-01 | Successful login | Seeded users | Enter `sandeep@demo.local` / `Sandeep@123`, Sign in | Dashboard opens; "Welcome back, Sandeep" toast | `auth.api.test`, `LoginPage.test`, Manual | ✅ Pass |
| TC-02 | Login with capitals in email | — | Sign in as `Naruto@demo.local` | Signs in (emails are case-insensitive) | `auth.api.test`, Manual | ✅ Pass |
| TC-03 | Wrong password | — | Wrong password | "Invalid email or password"; same message for unknown email | `auth.api.test`, `LoginPage.test` | ✅ Pass |
| TC-04 | Expired / forged token | Token expired or signed with another secret | Call any API | 401; app returns to login with "session expired" | `auth.api.test` | ✅ Pass |
| TC-05 | Dashboard KPIs | Planner | Open Dashboard | 6 KPI cards with change vs 30 days ago; counts equal the inventory filters | `dashboard.api.test`, `DashboardPage.test` | ✅ Pass |
| TC-06 | 90-day trend | Planner | Open Dashboard | 90 points; last point = current stock value | `dashboard.api.test` | ✅ Pass |
| TC-07 | Top 5 at-risk | Planner | Open Dashboard | ≤ 5 items, out of stock first, then lowest days of cover | `dashboard.api.test`, `calculations.test` | ✅ Pass |
| TC-08 | SKU search | Planner | Search "rice" / "gro-001" | 6 rows each (one per location), case-insensitive | `inventory.api.test`, Manual | ✅ Pass |
| TC-09 | Filters + sort + paging | Planner | status=Low, sort by days of cover; page 2 | Only Low items; sorted; 10 per page, correct totals | `inventory.api.test`, `inventoryParams.test` | ✅ Pass |
| TC-10 | CSV export | Planner | Filter Grocery → Export CSV | File with header + 120 rows; opens in Excel | `inventory.api.test`, Manual | ✅ Pass |
| TC-11 | Product drill-down | Planner | Open Sugar 1kg | 6 locations; totals = sum of rows; days of cover 8.0; history ends at current stock | `products.api.test`, Manual | ✅ Pass |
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

### 2.2 Role-based access (RBAC)

| ID | Scenario | Role | Expected result | Covered by | Result |
|---|---|---|---|---|---|
| TC-30 | Inventory scope | Manager | Sees only own location (120 of 720 items) | `inventory.api.test` | ✅ Pass |
| TC-31 | Request another location | Manager | `?locationId=1` → 403 FORBIDDEN | `inventory.api.test`, `calculations.test` | ✅ Pass |
| TC-32 | Export scope | Manager | CSV contains only own location (60 rows) | `inventory.api.test` | ✅ Pass |
| TC-33 | Dashboard / trends scope | Manager | KPIs and charts for own store only | `dashboard.api.test` | ✅ Pass |
| TC-34 | Product scope | Manager | Product page shows own location only | `products.api.test` | ✅ Pass |
| TC-35 | Resolve not allowed | Manager | Resolve → 403; button not shown in UI | `alerts.api.test`, `alerts.test` | ✅ Pass |
| TC-36 | Other store's alert | Manager | Acknowledge another store's alert → 404 (existence not revealed) | `alerts.api.test` | ✅ Pass |
| TC-37 | AI scope | Manager | AI uses own store data even if another city is named | `ai.api.test` | ✅ Pass |
| TC-38 | Full access | Planner, OpsHead | All 720 items; can resolve | `inventory.api.test`, `alerts.api.test` | ✅ Pass |
| TC-39 | No token | — | Every endpoint except login → 401 | `app.test`, `auth.api.test` | ✅ Pass |

### 2.3 Edge cases

| ID | Scenario | Expected result | Covered by | Result |
|---|---|---|---|---|
| TC-50 | **Negative stock adjustments** (damage/shrinkage) | Reduce on-hand; on-hand never below 0; available clamps at 0 | `stockRules.test` ("never goes below zero"); reconciliation: 281 negative adjustments in data, 0 negative balances | ✅ Pass |
| TC-51 | **Zero-quantity SKUs** | Status Out of stock; days of cover 0, or "No recent sales" if nothing sold | `stockRules.test`, `calculations.test`; 14 such items in data | ✅ Pass |
| TC-52 | Reserved ≥ on hand | Treated as Out of stock (nothing available to sell) | `stockRules.test` | ✅ Pass |
| TC-53 | Boundary values | Available = reorder point → Low; on hand = max → Healthy; max + 1 → Overstock | `stockRules.test` | ✅ Pass |
| TC-54 | **Duplicate records** | Database refuses a second row for the same product + location | Unique constraint; reconciliation: 0 duplicates | ✅ Pass |
| TC-55 | **Null supplier dates** | N/A: the model has no supplier date fields; `supplier` is required (never null) | Schema review | N/A |
| TC-56 | **Stale sync job** | Alert sync failure is logged and retried next cycle; the transaction leaves alerts unchanged | Code review; a stale-data banner for source syncs is Phase 2 | 🟡 Partial |
| TC-57 | Invalid input | `status=Banana`, `page=0`, `pageSize=1000`, bad JSON, `question=""` → 400 with a clear message | `inventory.api.test`, `app.test`, `ai.api.test` | ✅ Pass |
| TC-58 | Transfers balance | Each transfer's − and + rows sum to 0 | Reconciliation: 1,154 transfers, 0 unbalanced | ✅ Pass |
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
| Future ERP comparisons (Phase 2) | ≤ **0.5%** of units per location, explained line by line | Timing differences between sync runs |

### 3.3 Results: run on 11 Dec 2026 (all locations)

| # | Check | Dashboard / API | SQL | Variance | Result |
|---|---|---|---|---|---|
| 1 | Total stock value | ₹2,26,66,286 | ₹2,26,66,286 | 0 | ✅ |
| 2 | SKUs in stock | 120 | 120 | 0 | ✅ |
| 3 | Low-stock items | 87 | 87 | 0 | ✅ |
| 4 | Out-of-stock items | 34 | 34 | 0 | ✅ |
| 5 | Overstock items | 75 | 75 | 0 | ✅ |
| 6 | Healthy items | 524 | 524 | 0 | ✅ |
| 7 | Bengaluru stock value (Manager view) | ₹29,76,170 | ₹29,76,170 | 0 | ✅ |
| 8 | Open alerts | 125 | 125 | 0 | ✅ |
| 9 | Acknowledged alerts | 71 | 71 | 0 | ✅ |
| 10 | Resolved alerts | 30 | 30 | 0 | ✅ |
| 11 | Almonds 500g (GRO-008), units on hand, all locations | 817 | 817 | 0 | ✅ |

**By location** (value at cost / units on hand):

| Location | Dashboard value | SQL value | Dashboard units | SQL units | Variance |
|---|---|---|---|---|---|
| Mumbai Central Warehouse | ₹71,87,372 | ₹71,87,372 | 34,785 | 34,785 | 0 |
| Delhi North Warehouse | ₹61,93,314 | ₹61,93,314 | 24,218 | 24,218 | 0 |
| Bengaluru Indiranagar Store | ₹29,76,170 | ₹29,76,170 | 14,983 | 14,983 | 0 |
| Pune Koregaon Park Store | ₹22,42,908 | ₹22,42,908 | 10,328 | 10,328 | 0 |
| Chennai T. Nagar Store | ₹20,55,848 | ₹20,55,848 | 9,199 | 9,199 | 0 |
| Kolkata Park Street Store | ₹20,10,674 | ₹20,10,674 | 8,815 | 8,815 | 0 |

**Integrity:** 0 duplicate item rows · 0 negative or over-reserved quantities · 1,154 transfers, 0 unbalanced ·
34 zero-quantity items (all correctly shown as Out of stock).

**Conclusion:** 17 / 17 checks reconcile with **0 variance**.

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
| 1 | All automated tests pass (`npm test`) | ✅ 182 / 182 |
| 2 | 0 open P0 and P1 bugs | ✅ |
| 3 | Reconciliation: all checks within variance rules | ✅ 17 / 17, 0 variance |
| 4 | Each role (Planner, Manager, OpsHead) completes its key tasks unaided in UAT | ☐ Pending UAT session |
| 5 | Accessibility: 0 axe violations | ✅ |
| 6 | KPI formulas signed off by Finance (`02` §7) | ☐ Pending |

| Name | Role | Decision | Signature | Date |
|---|---|---|---|---|
| [Name] | QA / Engineering lead | ☐ Accept ☐ Reject | | |
| [Name] | Business owner | ☐ Accept ☐ Reject | | |
