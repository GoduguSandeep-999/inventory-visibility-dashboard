# User Stories and Acceptance Criteria

| | |
|---|---|
| **Document** | User Stories and Acceptance Criteria (companion to Deliverable 2, the SRS) |
| **System** | Inventory Visibility Dashboard |
| **Author** | Sandeep Godugu |
| **Version / Date** | 1.5 / 18 Dec 2026 (1.0 of 9 Dec 2026, plus the stories added in v1.4 and v1.5, marked *v1.4* / *v1.5*) |
| **Reviewers** | Product: Meera · Operations: [Name] |

This document turns the requirements in the [SRS](02-srs-and-kpi-dictionary.md) into user stories
with testable acceptance criteria. Every story is linked to its requirement (FR-xx) and to the
automated tests that check it.

**How to read a story**

- **Format:** *As a* role, *I want* something, *so that* a benefit.
- **Acceptance criteria (AC)** use *Given / When / Then*. A story is done only when every AC passes.
- **Priority:** Must (MVP), Should (MVP if time allows), Could (Phase 2).
- **Status:** ✅ built and tested · 🟡 partly built · ⏭ Phase 2 (agreed out of scope, see the Charter).
- **Tests:** `file › test name`. Server tests are in `server/tests/`, client tests in `client/src/`.
  Run them all with `npm.cmd test`.

**Roles** (see SRS §1 and §2): the **Inventory Planner** sees every location and can resolve alerts;
the **Store Manager** sees only their own store; the **Operations Head** sees every location, with a
focus on KPIs and trends. Since v1.4, only the Planner and the Ops Head may **act** (approve
transfers, import stock, manage notifications, read the activity log); since v1.5 also fulfil
backorders, apply suggested stock levels and run the data sync.

---

## Summary

| ID | Story | Role | Priority | FR | Status |
|---|---|---|---|---|---|
| US-01 | Sign in securely | All | Must | FR-01 | ✅ |
| US-02 | See only the data my role allows | Store Manager | Must | RBAC | ✅ |
| US-03 | See stock health at a glance | Ops Head | Must | FR-04 | ✅ |
| US-04 | See trends over 90 days | Ops Head | Must | FR-05 | ✅ |
| US-05 | See the items most at risk | Planner | Must | FR-06 | ✅ |
| US-06 | Find a product quickly | Planner | Must | FR-07 | ✅ |
| US-07 | Filter, sort and page through stock | Planner | Must | FR-08 | ✅ |
| US-08 | Know how long stock will last and how much to reorder | Planner | Must | FR-09 | ✅ |
| US-09 | See stock status per item, worked out the same way everywhere | All | Must | FR-02, FR-03 | ✅ |
| US-10 | Be alerted automatically about stock problems | Planner | Must | FR-10 | ✅ |
| US-11 | Acknowledge an alert I am working on | Store Manager | Must | FR-11 | ✅ |
| US-12 | Resolve an alert, without it bouncing back | Planner | Must | FR-11 | ✅ |
| US-13 | Export the current view to Excel | Planner | Must | FR-12 | ✅ |
| US-14 | Read a daily summary in plain English | Ops Head | Should | FR-15, FR-17 | ✅ |
| US-15 | Ask questions about stock in plain English | Planner | Should | FR-16, FR-17 | ✅ |
| US-16 | Get an answer even if the AI service fails | All | Should | FR-16 | ✅ |
| US-17 | Use the dashboard with a keyboard or screen reader | All | Must | NFR | ✅ |
| US-18 | Export a report as PDF | Ops Head | Could | FR-13, FR-23 | ✅ (v1.4) |
| US-19 | Track backorders | Planner | Could | FR-14 | ✅ (v1.5) |
| US-20 | Filter by region and by a custom date range | Ops Head | Could | FR-18, FR-19 | ✅ (region v1.4, custom range v1.5) |
| US-21 | Know what needs action today (*v1.4*) | Planner | Must | FR-20 | ✅ |
| US-22 | Move stock from surplus to shortage before buying (*v1.4*) | Planner | Must | FR-21 | ✅ |
| US-23 | Get draft purchase orders by supplier (*v1.4*) | Planner | Should | FR-22 | ✅ |
| US-24 | Import a stock file safely (*v1.4*) | Planner | Should | FR-24 | ✅ |
| US-25 | Hear about urgent alerts without opening the app (*v1.4*) | Ops Head | Should | FR-25 | ✅ |
| US-26 | See who did what, and when (*v1.4*) | Ops Head | Should | FR-26, NFR-09 | ✅ |
| US-27 | See how much cash is tied up in slow stock (*v1.4*) | Ops Head | Should | FR-27 | ✅ |
| US-28 | Compare regions (*v1.4*) | Ops Head | Could | FR-28, FR-18 | ✅ |
| US-29 | Get stock movements from the ERP / WMS automatically (*v1.5*) | Planner | Could | FR-29, FR-30, NFR-02 | ✅ (real ERP not yet connected) |
| US-30 | Know when the numbers may be out of date (*v1.5*) | All | Could | FR-31 | ✅ |
| US-31 | Set reorder points from expected demand (*v1.5*) | Planner | Could | FR-32 | ✅ |

---

## Epic A: Access and security

### US-01 Sign in securely
**As a** user of any role, **I want** to sign in with my email and password, **so that** only
people with an account can see stock and cost data.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-01 | ✅ |

**Acceptance criteria**
1. **Given** I leave email or password empty, **when** I click Sign in, **then** I see "Enter your email address" / "Enter your password" and nothing is sent to the server.
2. **Given** a correct email and password, **when** I sign in, **then** I go to Home and see a "Welcome back" message.
3. **Given** a wrong password *or* an unknown email, **when** I sign in, **then** I see the same message, "Invalid email or password", so nobody can find out which emails have accounts.
4. **Given** I type my email with capital letters, **when** I sign in, **then** it still works.
5. **Given** I have been signed in for 8 hours, **when** I use the app, **then** my session has expired and I must sign in again.
6. **Given** I open the sign-in page, **then** no demo accounts or passwords are shown on it.
7. *(v1.4)* **Given** I sign in, **then** my session is kept in an httpOnly, SameSite=Strict cookie that page scripts cannot read, and no token is stored in the browser; a token left by an older version is removed.
8. *(v1.4)* **Given** I click Sign out, **then** the server clears the cookie (`POST /api/auth/logout`) and I am back on the login page; any later 401 also signs me out.
9. *(v1.4)* **Given** a successful sign-in, **then** it is recorded in the activity log (failed attempts are not).

**Tests:** `auth.api.test.ts › returns a token and the user (never the password hash)`, `› accepts the email in any letter case`, `› rejects a wrong password with a generic 401`, `› uses the SAME message for an unknown email (no account enumeration)`, `› rejects an expired token`, `› login sets an httpOnly, SameSite=Strict ivd_token cookie on /api`, `› the cookie alone authenticates a request`, `› logout is public and clears the cookie`, `› records each successful sign-in in the audit trail (not failed ones)` · `LoginPage.test.tsx › asks for missing fields without calling the server`, `› shows the server's error message in an alert`, `› signs in with typed details and goes to the dashboard`, `› does not show demo accounts or passwords on the page` · `auth.test.tsx › restores the session from the cookie via /auth/me when nothing is remembered`, `› drops a token left in storage by an older version`, `› signs out through POST /auth/logout and forgets the profile`, `› signs out when any request comes back 401`

### US-02 See only the data my role allows
**As a** Store Manager, **I want** the app to show me only my own store, **so that** I focus on
what I can act on and cannot see other stores' data.

| Priority | Requirement | Status |
|---|---|---|
| Must | SRS §2 (RBAC matrix) | ✅ |

**Acceptance criteria**
1. **Given** I am a Store Manager, **when** I open any page, **then** I see only my store's items (150 items at the Bengaluru store, not all 2,253) and the location filter is locked; the region filter and the Admin menu group are hidden.
2. **Given** I am a Store Manager, **when** I ask the server for another location, **then** I get "403 Forbidden", even if I change the address by hand.
3. **Given** I am a Planner or the Ops Head, **then** I see all 18 locations and can pick one.
4. **Given** I am not signed in, **when** any data is requested, **then** the server answers "401" before doing anything else.
5. *(v1.4)* **Given** I am a Store Manager, **when** I call an action reserved for Planner / Ops Head (approve a transfer, import, notifications, activity log), **then** the server answers "403".
6. **Given** any of the 18 locations, **then** it has exactly one Store Manager, and when that manager signs in they see exactly their own location's stock (a warehouse manager sees all 180 products there; a store manager sees their store's range).

**Tests:** `auth.api.test.ts › every location has a manager who signs in and sees only that location`, `seedData.test.ts › has one Planner, one Operations Head and one manager for every location (20 users)` · `inventory.api.test.ts › Manager sees only their own store’s range (150 items), without asking`, `› Manager asking for another location gets 403`, `› Planner sees all 2,253 items across all locations`, `› OpsHead also sees everything` · `calculations.test.ts › forces Managers to their own location`, `› blocks Managers from other locations` · `app.test.ts › API routes require a token (401 before anything else)` · `layout.test.tsx › hides admin items from Managers`, `› hides the admin group and the region filter from Managers` · 403 tests in `transfers`, `import`, `notifications` and `audit` API tests (see US-22 to US-26)

---

## Epic B: Home (the Dashboard until v1.3)

### US-03 See stock health at a glance
**As an** Operations Head, **I want** KPI cards (six, seven since v1.5) with their change versus 30 days ago,
**so that** I know in seconds whether stock health is getting better or worse.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-04 | ✅ |

**Acceptance criteria**
1. **Given** I open Home, **then** I see SKUs in stock, total stock value, low-stock items, out-of-stock items, overstock items and inventory turnover.
2. **Given** a KPI, **then** it shows its change versus 30 days ago: a % for money, an absolute number for counts.
3. **Given** a KPI where a fall is good (for example low-stock items), **when** it rises, **then** the change is shown in red.
4. **Given** the Home counts, **then** they match the inventory list exactly (for example 279 low-stock items on both).
5. **Given** I am a Store Manager, **then** the KPIs cover my store only.
6. *(v1.5)* **Given** Home, **then** a seventh card shows the **Stockout rate** = out-of-stock positions ÷ stocked positions (today 120 of 2,253 = 5.3%), with its change in percentage points; a rise is shown in red.

**Tests:** `phase2.api.test.ts › = out-of-stock positions ÷ all positions, in %, 1 decimal`, `› pure function: 120 of 2,253 is 5.3%, no positions is 0` · `dashboard.api.test.ts › returns every KPI with value, previous and change`, `› status counts match the inventory API`, `› scopes Managers to their location` · `DashboardPage.test.tsx › shows KPI values, using absolute change for counts and % for money` · `components.test.tsx › colours an increase red when down is good`

### US-04 See trends over 90 days
**As an** Operations Head, **I want** charts of stock value and stock health, **so that** I can
see the direction over time and where problems sit.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-05 | ✅ |

**Acceptance criteria**
1. **Given** I open Home, **then** I see a 90-day stock value trend that ends at today's stock value.
2. **Given** the health-by-category chart, **then** it covers all 2,253 items across the 6 categories.
3. **Given** the stock-by-location chart, **then** a Planner sees 18 locations and a Store Manager sees 1.
4. *(v1.4)* **Given** the trend, **when** I switch between 30, 60 and 90 days, **then** the chart redraws for that window with an average line (the API accepts 7–180 days and rejects other values).
5. *(v1.4)* **Given** the location chart, **then** the top 10 are shown with "Show all 18"; **when** I click a bar or a category segment, **then** Inventory opens filtered to those items.
6. *(v1.5)* **Given** the trend, **when** I choose Custom and pick a from and a to date, **then** the chart shows exactly those days (see US-20).

**Tests:** `dashboard.api.test.ts › returns 90 daily points ending at the current stock value`, `› health by category covers all 2,253 items across 6 categories`, `› stock by location: 18 for Planner, 1 for Manager`, `› ?days= sets the trend length (7-180) and rejects values outside it` · `DashboardPage.test.tsx › switches the trend range`, `› offers the top 10 locations with a toggle to show all`

### US-05 See the items most at risk
**As an** Inventory Planner, **I want** a list of the 5 items most at risk, **so that** I know
what to reorder first.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-06 | ✅ |

**Acceptance criteria**
1. **Given** I open Home, **then** I see up to 5 at-risk items (today the first is Potato Chips 100g at Delhi North Warehouse).
2. **Given** the list, **then** out-of-stock items come first (fastest sellers first), then low-stock items by fewest days of cover.
3. **Given** an item in the list, **when** I click it, **then** its product page opens.

**Tests:** `dashboard.api.test.ts › lists up to 5 at-risk items, out of stock first` · `calculations.test.ts › puts out-of-stock first (fastest sellers first), then low by days of cover`, `› respects the limit` · `DashboardPage.test.tsx › lists at-risk items with a link to the product`

---

## Epic C: Inventory and products

### US-06 Find a product quickly
**As an** Inventory Planner, **I want** to search by product name or SKU code, **so that** I
can find an item without scrolling.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-07 | ✅ |

**Acceptance criteria**
1. **Given** I type part of a product name or SKU, in any letter case, **when** I search, **then** only matching items are listed.
2. **Given** I am a Store Manager, **then** search results cover my store only.

**Tests:** `inventory.api.test.ts › searches product name or SKU, case-insensitively`, `› Manager sees only their own store’s range (150 items), without asking`

### US-07 Filter, sort and page through stock
**As an** Inventory Planner, **I want** to filter by location, category and status, sort any
column and page through results, **so that** I can build the exact list I need.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-08 | ✅ |

**Acceptance criteria**
1. **Given** the inventory page, **when** I choose a status, category or location, **then** only matching items are shown.
2. **Given** a column, **when** I click its header, **then** the list sorts by it, and the header says which way it is sorted (also for screen readers).
3. **Given** more items than fit on a page, **then** I can move between pages.
4. **Given** I have set filters, **then** they are kept in the page address, so I can bookmark or share the view.
5. **Given** an invalid filter value in the address, **then** the server answers "400" instead of guessing.

**Tests:** `inventory.api.test.ts › filters by status`, `› filters by category`, `› Planner can filter to one location`, `› sorts by a numeric field descending`, `› paginates`, `› rejects invalid query values with 400` · `components.test.tsx › announces sort state and reports sort clicks`, `› paginates`

### US-08 Know how long stock will last and how much to reorder
**As an** Inventory Planner, **I want** each product page to show stock per location, days of
cover and a suggested reorder quantity, **so that** I can decide what to order without a
spreadsheet.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-09 | ✅ |

**Acceptance criteria**
1. **Given** I open a product, **then** I see its stock at every location that carries it and that I am allowed to see (all stocking locations for a Planner, e.g. 14 of 18 for Sugar 1kg; only my own store for a Store Manager). A Store Manager who opens a product their store doesn't stock gets "not found" (404).
2. **Given** an item, **then** days of cover = available ÷ average units sold per day over the last 30 days; if nothing has sold, it says "no recent sales" instead of a number.
3. **Given** available stock is at or below the reorder point, **then** the suggested reorder refills it to max stock, rounded down to packs of 5; otherwise it is 0.
4. **Given** the movement history, **then** I can view 30, 60 or 90 days, and the last point equals today's stock.
5. **Worked example:** Sugar 1kg shows 5,990 available across 14 locations, 19.1 days of cover (313.0 units a day) and a suggested reorder of 2,620 units. The per-location rows show what the total hides: out of stock at Lucknow Amausi Warehouse, while Mumbai Central Warehouse holds 2,314 (554 above its max), so a transfer Mumbai → Lucknow is the obvious move. Since v1.4 the app suggests it for you (535 units, see US-22).

**Tests:** `products.api.test.ts › returns the product with stock at every location that carries it, for a Planner`, `› shows a Manager only their own location`, `› gives a Manager 404 for a product their store does not stock`, `› returns 90 daily points whose last stock level equals current stock`, `› supports a shorter window` · `calculations.test.ts › = available ÷ average daily outbound`, `› is null (unlimited) when nothing is selling`, `› is 0 while stock is above the reorder point`, `› refills to max stock, rounded down to packs of 5`, `› accounts for reserved stock (uses available)` · Worked example: reconciliation in [06 §3.3](06-qa-test-plan-and-reconciliation.md)

### US-09 See stock status per item, worked out the same way everywhere
**As a** user of any role, **I want** every item labelled Healthy, Low, Out of stock or Overstock
by one fixed set of rules, **so that** every page and every person sees the same answer.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-02, FR-03 | ✅ |

**Acceptance criteria**
1. **Given** an item, **then** available stock = on hand − reserved, and never below 0.
2. **Given** available stock is 0, **then** the item is Out of stock, even if units are on the shelf but reserved.
3. **Given** available stock is at or below the reorder point, **then** it is Low (the reorder point itself counts as Low).
4. **Given** available stock is above max stock, **then** it is Overstock (exactly max is still Healthy).
5. **Given** a status badge, **then** it always shows a text label, not only a colour.

**Tests:** `stockRules.test.ts › subtracts reserved stock from on-hand`, `› never goes below zero`, `› is OutOfStock when nothing is available, even if units are on the shelf`, `› is Low at or below the reorder point (boundary included)`, `› is Overstock only ABOVE max stock (max itself is fine)` · `components.test.tsx › always shows a text label, not just a colour`

### US-13 Export the current view to Excel
**As an** Inventory Planner, **I want** to download exactly what I am looking at as a CSV or Excel
file, **so that** I can share it or work on it in Excel.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-12 | ✅ |

**Acceptance criteria**
1. **Given** I have filters set, **when** I click Export CSV, **then** the file contains all filtered rows (every page, not just the one on screen).
2. **Given** I am a Store Manager, **then** the file contains only my store's rows.
3. **Given** a value contains a comma, a quote or a line break, **then** it opens correctly in Excel.
4. **Given** a text value that starts like a formula (for example `=` or `+`), **then** it is neutralised so Excel does not run it, while negative numbers stay numbers.
5. *(v1.4)* **Given** I click Export Excel, **then** I get an .xlsx file of the same filtered rows, and the export is recorded in the activity log.

**Tests:** `inventory.api.test.ts › returns a CSV of the filtered view`, `› only exports the Manager's own location`, `› returns an Excel file of the filtered view and records the export` · `calculations.test.ts › quotes values with commas, quotes or newlines`, `› neutralises spreadsheet formulas in text but not negative numbers`

---

## Epic D: Alerts

### US-10 Be alerted automatically about stock problems
**As an** Inventory Planner, **I want** the system to raise alerts for low, out-of-stock and
overstock items by itself, **so that** I hear about problems before customers or Finance do.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-10 | ✅ |

**Acceptance criteria**
1. **Given** an item develops a problem, **when** the check runs (at start-up and every 5 minutes), **then** one alert is created for it.
2. **Given** the severity rules, **then** Out of stock is always High; Low is High at or below half the reorder point, otherwise Medium; Overstock is Medium above 1.5 × max stock, otherwise Low.
3. **Given** a problem already has an alert, **then** no duplicate is created; if it gets worse, the severity is updated.
4. **Given** a problem changes type (Low → Out of stock), **then** the old alert is closed and a new one opened.
5. **Given** the stock recovers, **then** the alert closes itself.
6. **Given** the alerts page, **then** alerts are grouped by severity, High first, and I can filter by type.
7. *(v1.4)* **Given** I acknowledge or resolve an alert, **then** one readable row is written to the activity log (for example "Acknowledged: Sugar 1kg at … (Out of stock)"); a rejected change writes nothing. See US-26.

**Tests:** `stockRules.test.ts › OutOfStock is always High`, `› LowStock is High at or below half the reorder point, otherwise Medium`, `› Overstock is Medium above 1.5x max, otherwise Low`, `› creates an alert for a new problem`, `› does nothing when the same problem already has an alert`, `› updates severity when the same problem gets worse`, `› replaces the alert when the problem changes type (Low -> OutOfStock)`, `› auto-resolves the alert when stock recovers` · `alerts.test.tsx › groups active alerts by severity`, `› filters by type`

### US-11 Acknowledge an alert I am working on
**As a** Store Manager, **I want** to acknowledge an alert at my store, **so that** others know
someone is dealing with it.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-11 | ✅ |

**Acceptance criteria**
1. **Given** an open alert at my store, **when** I click Acknowledge, **then** its status changes and I see a confirmation message.
2. **Given** an alert at another store, **then** I cannot see it, and the server answers "404" if I try.
3. **Given** I am a Store Manager, **then** I only ever see my store's alerts.

**Tests:** `alerts.api.test.ts › Managers can acknowledge alerts at their location`, `› Managers get 404 for alerts at other locations`, `› shows Managers only their location's alerts` · `alerts.test.tsx › acknowledges an alert and shows a confirmation toast`

### US-12 Resolve an alert, without it bouncing back
**As an** Inventory Planner, **I want** to resolve an alert once I have acted, and have it stay
closed while the reorder arrives, **so that** the alert list shows only real, open work.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-11 | ✅ |

**Acceptance criteria**
1. **Given** I am a Planner or the Ops Head, **when** I click Resolve and confirm, **then** the alert is resolved.
2. **Given** I am a Store Manager, **then** the Resolve button is hidden with a note explaining why, and the server refuses with "403" if I try anyway.
3. **Given** an alert is already resolved, **when** someone resolves it again, **then** the server answers "409 Conflict".
4. **Given** I resolved an alert, **when** the next automatic check runs within 24 hours, **then** the same problem is **not** raised again (this fixed bug BUG-05).
5. **Given** a *different* problem appears on that item within the 24 hours (Low → Out of stock), **then** it is still raised.

**Tests:** `alerts.api.test.ts › Planners can resolve; resolving again is a 409 conflict`, `› OpsHead can resolve too`, `› Managers cannot resolve alerts (403)`, `› a resolved alert is not re-created by the next automatic check (cooldown)` · `stockRules.test.ts › does not re-raise an alert someone resolved recently (24h cooldown)`, `› still raises a DIFFERENT problem during the cooldown (Low -> OutOfStock)` · `alerts.test.tsx › lets Planners resolve, with a confirmation step`, `› hides Resolve from Managers and explains why`

---

## Epic E: AI Insights

### US-14 Read a daily summary in plain English
**As an** Operations Head, **I want** a short written summary of today's stock position,
**so that** I get the picture without reading every chart.

| Priority | Requirement | Status |
|---|---|---|
| Should | FR-15, FR-17 | ✅ |

**Acceptance criteria**
1. **Given** I open AI Insights, **then** I see a daily summary written only from the system's own figures.
2. **Given** the summary, **then** I can see the data it was based on.
3. **Given** any AI text, **then** a "review before acting" notice is always shown.
4. **Given** I am a Store Manager, **then** the summary covers my store only, and asking for another store is refused.

**Tests:** `ai.api.test.ts › returns a summary with the data it was based on and a disclaimer`, `› keeps Managers to their own location`, `› rejects a Manager asking about another location` · `ai.test.tsx › always shows the review-before-acting notice`, `› shows the daily summary with the data it was based on`

### US-15 Ask questions about stock in plain English
**As an** Inventory Planner, **I want** to ask questions such as "Which items will run out this
week?", **so that** I get answers without building a report.

| Priority | Requirement | Status |
|---|---|---|
| Should | FR-16, FR-17 | ✅ |

**Acceptance criteria**
1. **Given** a stock question, **then** the app works out what it is about (topic, category, location, time window) and answers only from facts fetched from the database (at most 25 rows).
2. **Given** an answer, **then** it shows "Based on N items" and I can expand the data used.
3. **Given** nothing matches, **then** the answer says so instead of inventing items.
4. **Given** an off-topic question (for example "capital of France"), **then** it politely declines without using any data (this fixed bug BUG-06).
5. **Given** I am a Store Manager and name another city, **then** the answer still uses only my store's data.
6. **Given** I am not signed in or send an empty question, **then** the request is refused.

**Tests:** `ai.api.test.ts › answers "run out this week" from items with ≤ 7 days of cover`, `› filters by category for "excess stock in electronics"`, `› only uses the Manager's location, even if another city is named`, `› declines off-topic questions without using any data`, `› validates the question`, `› requires login` · `ai.test.ts › understands the example questions`, `› answers with the facts it was given, and only those`, `› says so when nothing matches, instead of inventing` · `ai.test.tsx › asks an example question and shows the grounded answer`, `› sends a typed question and clears the box`

### US-16 Get an answer even if the AI service fails
**As a** user of any role, **I want** AI Insights to keep working if Claude is unavailable,
**so that** I am never left without an answer.

| Priority | Requirement | Status |
|---|---|---|
| Should | FR-16 | ✅ |

**Acceptance criteria**
1. **Given** no API key is set, **then** the built-in offline writer answers, and the page says "Offline assistant".
2. **Given** Claude is switched on but fails or refuses, **then** the offline writer answers that question, and the page says the fallback was used.
3. **Given** Claude works, **then** its text is used, written from the same fetched facts.

**Tests:** `ai.test.ts › uses the offline writer by default`, `› falls back to the offline writer, with a warning, when llm has no key`, `› treats a refusal as a failure (so the offline writer can answer)` · `ai.api.test.ts › answers with the offline writer and says so when the LLM fails`, `› uses the LLM text when it works` · `ai.test.tsx › shows the fallback notice when the offline assistant stepped in`

---

## Epic F: Quality for every user

### US-17 Use the dashboard with a keyboard or screen reader
**As a** user who relies on a keyboard or screen reader, **I want** every page to be accessible,
**so that** I can do my job like anyone else.

| Priority | Requirement | Status |
|---|---|---|
| Must | SRS §4 (non-functional) | ✅ |

**Acceptance criteria**
1. **Given** the login, alerts and AI Insights pages and the data table, **when** they are scanned with axe, **then** there are 0 accessibility violations.
2. **Given** a status, **then** it is shown with text and not only colour.
3. **Given** a page crashes, **then** a friendly message is shown instead of a blank page.
4. **Given** I open a page, **then** the browser tab title names it.

**Tests:** `a11y.test.tsx › login page`, `› alerts page with an alert`, `› AI Insights page with a summary`, `› data table with sorting and pagination`, `› shows a friendly message instead of a blank page when a page crashes`, `› PageHeader sets the browser tab title` · `components.test.tsx › always shows a text label, not just a colour`

---

## Epic G: Phase 2 (built in v1.5, 18 Dec 2026)

These were agreed out of scope in the [Charter](01-project-charter.md) for the MVP. US-20's region
part was built in v1.4; the rest of both stories was built in v1.5.

*US-18 (PDF report) was built in v1.4 and moved to Epic H.*

### US-19 Track backorders
**As an** Inventory Planner, **I want** to see orders waiting for stock, **so that** I can
prioritise reorders by customer demand.

| Priority | Requirement | Status |
|---|---|---|
| Could | FR-14 | ✅ (v1.5) |

**Acceptance criteria**
1. **Given** I open Act → Backorders, **then** I see open customer orders, oldest first, with the units and the value (at selling price) customers are waiting for. Demo data: 64 open orders (1,009 units, ₹10.1 L) and 25 fulfilled.
2. **Given** an open order, **when** the item's available stock at that location covers it, **then** it is fulfilled automatically, oldest first; a newer order never jumps an older one for the same item. This runs every 5 minutes and after each data sync.
3. **Given** I am a Planner or the Ops Head and stock covers an order, **when** I click **Fulfil**, **then** an Outbound movement with reference `BO-<id>` is written, stock goes down, the order is Fulfilled and the activity log records it. If stock is short the server refuses with "409".
4. **Given** I am a Store Manager, **then** I see only my own location's orders, without a Fulfil button, and the server refuses a fulfil with "403".
5. **Given** Home, **then** a "Customers waiting" tile lists the open orders; **given** a product page, **then** it shows how many orders are waiting for it.
6. **Given** the status and product filters, **then** the list follows them, and the summary follows the product filter.

**Tests:** `backorders.api.test.ts › lists every backorder for a Planner, open first, with a summary that matches the database`, `› a Store Manager sees only their own location, and 403 for another`, `› filters by status and validates input`, `› a product filter narrows the summary too, not only the rows`, `› Store Managers may not fulfil (403)`, `› 409 when available stock does not cover the order`, `› ships the order: Outbound movement BO-<id>, stock down, audit row`, `› fulfils covered orders first in, first out, and never lets a newer order jump an older one` · `backorders.test.tsx › lists open orders with a summary; Fulfil only works when stock covers the order`, `› switching to Fulfilled asks the server for fulfilled orders`, `› Store Managers see their orders but no Fulfil button`

### US-20 Filter by region and by a custom date range
**As an** Operations Head, **I want** to filter by region and pick any date range, **so that** I
can compare areas and periods.

| Priority | Requirement | Status |
|---|---|---|
| Could | FR-18, FR-19 | ✅ (region v1.4, custom range v1.5) |

**Acceptance criteria**
1. *(v1.4)* **Given** the region filter in the top bar (North / South / East / West / Central), **then** Home, Inventory, KPIs, trends, transfers, purchase orders and analytics follow it, together with the location filter.
2. *(v1.5)* **Given** the Home value trend, **when** I choose Custom and pick from and to dates (up to 180 days back), **then** the chart shows exactly those days; the 30 / 60 / 90-day presets still work.
3. *(v1.5)* **Given** a product page, **then** its charts take a custom range too (up to 90 days back, the length of the history).
4. *(v1.5)* **Given** an invalid range (from after to, a date in the future, or too far back), **then** the picker explains the problem and does not apply it; the API answers "400".
5. *(v1.5)* **Given** a day shown in a custom range, **then** its value is the same as in the "last 90 days" view.

**Tests:** `inventory.api.test.ts › limits rows to locations in that region, and intersects with locationId`, `› a Manager filtering by another region sees nothing; a bad region is a 400` · `dashboard.api.test.ts › ?region= limits KPIs and trends to that region, matching the inventory API` · `layout.test.tsx › filters locations by the chosen region` · `phase2.api.test.ts › trends: from/to returns exactly those days, marked custom`, `› trends: the same day in a custom range and in "last 90 days" has the same value`, `› product movements: custom range within the 90-day history` · `PeriodPicker.test.tsx › accepts a valid range and explains every problem`, `› labels and counts periods`, `› switches presets, then applies a valid custom range and rejects an invalid one`

---

## Epic H: Acting on problems (added in v1.4, 15 Dec 2026)

### US-21 Know what needs action today
**As an** Inventory Planner, **I want** the first page I see to list what needs doing today,
**so that** I start with the actions, not with the charts.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-20 | ✅ |

**Acceptance criteria**
1. **Given** I sign in, **then** Home greets me by first name and shows my scope and how fresh the data is ("Data updated N min ago", amber when older than 24 hours).
2. **Given** Home, **then** a "Needs action today" panel shows the suggested transfers, the reorders to place and the open high-severity alerts, each with a link to the page that acts on it, and an empty state when there is nothing to do.
3. **Given** one of the Home tiles fails to load, **then** the other tiles still work.
4. **Given** any page, **when** I click the logo (sidebar, collapsed sidebar, top bar or mobile drawer), **then** I return to Home.
5. **Given** the menu, **then** it is grouped Overview (Home, Inventory, Alerts, AI Insights) · Act (Transfers, Purchase orders, Reports) · Admin (Import stock, Notifications, Activity log), and I see only the items my role may use. *(v1.5: Backorders joins Act, Data sync joins Admin.)*
6. *(v1.5)* **Given** open backorders, **then** the panel also shows a "Customers waiting" tile (see US-19).

**Tests:** `DashboardPage.test.tsx › greets the user by first name and shows the scope and data freshness`, `› shows what needs action today, with empty states`, `› keeps the other tiles working when one endpoint fails` · `layout.test.tsx › links the logo to Home in the sidebar and the top bar`, `› links the logo to Home when the sidebar is collapsed`, `› closes the mobile drawer when its logo is clicked, and offers the region filter`, `› groups the menu and shows the admin group to Planners`, `› shows how fresh the data is, with a warning when stale` · `status.api.test.ts › reports the latest movement and the later of movement and import`

### US-22 Move stock from surplus to shortage before buying
**As an** Inventory Planner, **I want** the app to suggest moving stock from a location that has
too much to one that is short, and to approve it in one click, **so that** I don't buy stock the
business already owns.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-21 | ✅ |

**Acceptance criteria**
1. **Given** an item that is out of stock or low, **then** the Transfers page suggests one move from the best donor (overstocked locations first, then the largest surplus), with a plain-English reason.
2. **Given** a suggestion, **then** the quantity tops the receiver up to its reorder point plus 14 days of its sales, capped at its max stock and at the donor's surplus, in multiples of 5; the same spare units are never promised twice.
3. **Given** the list, **then** out-of-stock receivers come first, then the largest value.
4. **Given** I am a Planner or the Ops Head, **when** I approve (optionally editing the quantity), **then** two Transfer movements with the next TRF- reference are written, both stock levels and alerts update, and the activity log records it, all in one transaction.
5. **Given** a quantity above the source's available stock, the same location twice, or a product not stocked at either location, **then** the server refuses with "400" and nothing changes.
6. **Given** I am a Store Manager, **then** I see only suggestions to or from my store, without an Approve button, and the server refuses a transfer with "403".
7. **Worked example:** Sugar 1kg is out of stock at Lucknow Amausi Warehouse while Mumbai Central Warehouse holds 2,314 (554 above max). The page suggests moving **535 units Mumbai → Lucknow**; after approval the Lucknow alert closes.

**Tests:** `transfers.api.test.ts › covers reorder point + 14 days of sales, capped by maxStock, in packs of 5 from the best donor`, `› never promises the same spare units twice and skips receivers with no donor`, `› sorts Out of Stock first, then by value`, `› returns scoped suggestions in the contract shape, Out of Stock first`, `› Managers only see suggestions to or from their store; another store is 403`, `› filters by region and validates the query`, `› Managers cannot transfer (403)`, `› rejects same location, too much, unknown product and bad bodies (400)`, `› moves stock with two movements, the next TRF reference and an audit row; then back` · `transfers.test.tsx › caps the quantity at the source’s available stock`, `› shows the summary and suggestions, and approves a transfer with an edited quantity`, `› shows Managers the suggestions without an Approve button`, `› shows an empty state when nothing needs moving`

### US-23 Get draft purchase orders by supplier
**As an** Inventory Planner, **I want** draft orders grouped by supplier for everything at or
below its reorder point, **so that** I can place orders without building a spreadsheet.

| Priority | Requirement | Status |
|---|---|---|
| Should | FR-22 | ✅ |

**Acceptance criteria**
1. **Given** items at or below their reorder point, **then** the draft lists them by supplier, largest supplier total first, with units and value at cost.
2. **Given** a suggested transfer already covers part of an item's need, **then** the draft orders only the rest (an item fully covered is left out). Example: Sugar 1kg at Lucknow Amausi Warehouse needs 1,055; the transfer brings 535, so the draft orders **520** (FreshFields Foods, ₹19,760).
3. **Given** filters (location, region, category), **then** the draft follows them; a Store Manager sees only their store.
4. **Given** the draft, **when** I click Excel or CSV, **then** I get the same lines with a Supplier column, and the export is recorded in the activity log; I can also print it.

**Tests:** `purchaseOrders.api.test.ts › lists reorder lines minus transfer cover, grouped by supplier, biggest first`, `› filters by category and region`, `› Managers see only their store; another store is 403`, `› downloads Excel and records purchaseOrder.export`, `› downloads CSV with a Supplier column and records the export` · `purchaseOrders.test.tsx › shows totals, one card per supplier and the transfers note`, `› downloads Excel and CSV for the same filters`, `› shows an empty state when nothing needs ordering`

### US-18 Export a report as PDF (built in v1.4)
**As an** Operations Head, **I want** a one-page report I can save as PDF, **so that** I can send
it to leadership.

| Priority | Requirement | Status |
|---|---|---|
| Could | FR-13, FR-23 | ✅ |

**Acceptance criteria**
1. **Given** the Reports page, **then** it shows the KPIs, the at-risk items, the actions needed and stock ageing for the current scope (location or region).
2. **Given** I click Print / Save as PDF, **then** the browser's print dialog opens with a print-friendly page (no menu).
3. **Given** one block fails to load, **then** the other blocks are still shown.

**Tests:** `reports.test.tsx › shows KPIs, at-risk items, actions and ageing, and prints`, `› keeps the other blocks when one fails`

### US-24 Import a stock file safely
**As an** Inventory Planner, **I want** to upload a stock count from CSV or Excel and see exactly
what will change before I apply it, **so that** a bad file never corrupts the stock figures.

| Priority | Requirement | Status |
|---|---|---|
| Should | FR-24 | ✅ |

**Acceptance criteria**
1. **Given** the Import page, **then** I can download a template (`SKU, Location, OnHand, Reserved, ReorderPoint, MaxStock`) and upload only .csv or .xlsx files up to 2 MB.
2. **Given** I upload a file, **then** every row is previewed as update, new, unchanged or error, with a clear message (unknown SKU, unknown location, negative on hand, reserved above on hand, missing reorder point / max stock for a product new to that location).
3. **Given** column names in any case or spacing, and a location written as its full name, its city or the start of its name, **then** they are still matched.
4. **Given** the preview has any error, **then** there is no Apply button, and the server refuses to apply it and saves nothing.
5. **Given** a clean preview, **when** I apply it, **then** all rows are saved in one transaction as Adjustment movements with an IMP- reference, alerts re-sync, and the activity log records the import.
6. **Given** I am a Store Manager, **then** the page is not in my menu and the server answers "403".

**Tests:** `import.api.test.ts › returns the header and two example rows`, `› flags unknown SKU, unknown location, negative OnHand and Reserved above OnHand`, `› matches columns ignoring case/spaces, locations by city or name start; marks new, unchanged and duplicate rows`, `› requires ReorderPoint and MaxStock for a product new to the location`, `› reads Excel files the same way`, `› refuses to apply a file with errors, and saves nothing`, `› applies a clean file: updates stock, writes an Adjustment movement and an audit row`, `› Managers get 403` · `import.test.tsx › accepts only .csv / .xlsx up to 2 MB`, `› previews a file with errors and offers no Apply`, `› applies a clean preview and shows the IMP reference`, `› is not available to Store Managers`

### US-25 Hear about urgent alerts without opening the app
**As an** Operations Head, **I want** new high-severity alerts sent to my email or our team chat,
**so that** urgent problems reach me even when I am not looking at the app.

| Priority | Requirement | Status |
|---|---|---|
| Should | FR-25 | ✅ |

**Acceptance criteria**
1. **Given** the alert check creates new alerts at or above the minimum severity (default High), **then** one digest is sent by email (if `SMTP_URL` is set) and/or to the chat webhook (if `ALERT_WEBHOOK_URL` is set); with neither, it is kept in the in-app outbox.
2. **Given** no new alert reaches the minimum severity, **then** nothing is sent.
3. **Given** a send fails, **then** it is recorded as Failed with the error, the alert job carries on, and the webhook address is never shown.
4. **Given** the Notifications page, **then** I see which channels are set up (without secrets), the history, and a "Send test" button (recorded in the activity log).
5. **Given** I am a Store Manager, **then** the page is not in my menu and the server answers "403".

**Tests:** `notifications.api.test.ts › Managers get 403 everywhere`, `› shows the settings without secrets`, `› sends a test message (outbox when nothing is set up), lists it and audits it`, `› sends nothing when no new alert reaches the minimum severity`, `› sends ONE digest for several alerts; a failing webhook is recorded, not thrown, and its URL stays secret` · `notifications.test.tsx › shows channels, history, and sends a test`, `› is not available to Store Managers`

### US-26 See who did what, and when
**As an** Operations Head, **I want** a log of sign-ins, alert actions, transfers, imports, exports
and notifications, **so that** I can answer "who changed this?" without asking around.

| Priority | Requirement | Status |
|---|---|---|
| Should | FR-26, NFR-09 | ✅ |

**Acceptance criteria**
1. **Given** someone signs in, acknowledges or resolves an alert, approves a transfer, imports a file, exports a list or sends a notification, **then** one readable row is added with who, their role, what and when.
2. **Given** a change that is rejected, **then** no row is written.
3. **Given** the Activity log page, **then** I can page through the entries and filter by action.
4. **Given** I am a Store Manager, **then** the page is not in my menu and the server answers "403".

**Tests:** `audit.api.test.ts › Managers get 403`, `› returns a page in the contract shape and validates the query`, `› acknowledge and resolve each write one readable row`, `› a rejected change writes no row` · `activity.test.tsx › lists entries and filters by action`, `› is not available to Store Managers`

### US-27 See how much cash is tied up in slow stock
**As an** Operations Head, **I want** to see stock grouped by how long it will last, and the value
of slow stock, **so that** I can free up cash.

| Priority | Requirement | Status |
|---|---|---|
| Should | FR-27 | ✅ |

**Acceptance criteria**
1. **Given** Home, **then** Stock ageing shows the value of in-stock items in six groups (0–7, 8–30, 31–60, 61–90, over 90 days of cover, no sales in 30 days), covering every in-stock item.
2. **Given** the panel, **then** it shows days of inventory (DIO = stock value ÷ average daily cost of goods sold over 30 days) and the value tied up in slow stock (over 90 days of cover or no sales in 30 days), with the top slow movers. Today: DIO 19.9 days, ₹73,26,131 tied up (13.8% of stock value).
3. **Given** a region or a Store Manager's scope, **then** the figures cover that scope only.

**Tests:** `analytics.api.test.ts › puts cover into the right bucket`, `› DIO = stock value ÷ average daily cost of goods sold`, `› returns DIO, six buckets covering every in-stock item, and slow movers`, `› applies region and Manager scope` · `DashboardPage.test.tsx › shows stock ageing callouts and the region summary`

### US-28 Compare regions
**As an** Operations Head, **I want** stock value and health per region, **so that** I can see
which part of the country needs attention.

| Priority | Requirement | Status |
|---|---|---|
| Could | FR-28, FR-18 | ✅ |

**Acceptance criteria**
1. **Given** Home, **then** the Regions summary lists the five regions by value, with their share and stock health, and the totals add up to the inventory totals.
2. **Given** I click a region, **then** the whole app is filtered to it.
3. **Given** I am a Store Manager, **then** I see only my own region and location.

**Tests:** `analytics.api.test.ts › lists the five regions by value, adding up to the inventory totals`, `› shows a Manager only their own region and location` · `DashboardPage.test.tsx › shows stock ageing callouts and the region summary`

---

## Epic I: Live data and forecasting (added in v1.5, 18 Dec 2026)

### US-29 Get stock movements from the ERP / WMS automatically
**As an** Inventory Planner, **I want** stock movements loaded from the ERP / warehouse system on a
schedule, with bad rows set aside and explained, **so that** the dashboard stays current without
uploading files.

| Priority | Requirement | Status |
|---|---|---|
| Could | FR-29, FR-30, NFR-02 | ✅ (tested against a simulated feed and a fake HTTP endpoint; the real ERP is not connected yet, risk R-01) |

**Acceptance criteria**
1. **Given** `SYNC_SOURCE` is `simulated` or `http`, **then** a sync runs at start-up and every `SYNC_INTERVAL_MINUTES` (default 15); with `off` (the default) nothing runs and the demo figures never move.
2. **Given** a batch of rows, **then** every row is checked (shape, known SKU and location, the location stocks the product, sign matches the type, not in the future, stock never below zero); good rows are loaded in one transaction with stock, alerts and backorders, and each bad row is kept with the reason and the row as sent.
3. **Given** the same rows again, **then** rows whose reference was already loaded are skipped, so nothing is loaded twice.
4. **Given** the ERP fails, **then** the run is marked Failed with the error and the next run continues from the last good cursor. HTTP calls retry 3 times (1, 2, 4 s, or what `Retry-After` says) and give up at once on a 4xx other than 429.
5. **Given** I am a Planner or the Ops Head, **when** I open Admin → Data sync, **then** I see the source, schedule, last success, run history and rejected rows, and can press **Sync now** (disabled while the sync is off; the server answers "409"). Each run is in the activity log.
6. **Given** I am a Store Manager, **then** the page is not in my menu and the server answers "403".

**Tests:** `sync.api.test.ts › loads valid rows, rejects bad ones with a reason, and logs the run`, `› is idempotent: running the same rows again loads nothing new`, `› records a failed run with the error, and the next run continues from the last good cursor`, `› the simulated ERP feed sends valid rows plus two bad ones`, `› retries 503 / 429 with back-off (honouring Retry-After), then reads rows and cursor`, `› gives up on a 401 without retrying`, `› retry delays: Retry-After wins, otherwise 1s, 2s, 4s`, `› Planner sees the run history and rejected rows; a Store Manager gets 403`, `› POST /sync/run is refused (409) while the sync is switched off` · `sync.test.tsx › shows the source, run history and rejected rows, and runs a sync on demand`, `› Sync now is disabled while the sync is switched off`, `› is not available to Store Managers`

### US-30 Know when the numbers may be out of date
**As a** user, **I want** a clear warning when the data hasn't been refreshed from the source for a
while, **so that** I don't act on old numbers without knowing.

| Priority | Requirement | Status |
|---|---|---|
| Could | FR-31 | ✅ |

**Acceptance criteria**
1. **Given** the sync is on and its last success is older than `SYNC_STALE_AFTER_MINUTES` (default 30), **then** every page shows an amber banner with the time of the last sync.
2. **Given** I am a Planner or the Ops Head, **then** the banner links to the Data sync page ("Check the data sync"); a Store Manager gets the warning without the link.
3. **Given** the sync is up to date, or switched off, **then** no banner is shown.

**Tests:** `sync.api.test.ts › freshness reports the last successful sync; no banner while the sync is off` · `sync.test.tsx › warns on every page when the sync is behind, with a link for Planners`, `› Store Managers get the warning without the admin link`, `› stays hidden when the sync is up to date or switched off` · checked in the browser with a 2-minute threshold

### US-31 Set reorder points from expected demand
**As an** Inventory Planner, **I want** a demand forecast and suggested reorder point and max stock
per location, **so that** stock levels follow what actually sells instead of old guesses.

| Priority | Requirement | Status |
|---|---|---|
| Could | FR-32 | ✅ |

**Acceptance criteria**
1. **Given** a product page, **then** a chart shows the last 28 days of actual sales and the next 28 days of forecast (weekday-seasonal moving average).
2. **Given** each location that stocks the product, **then** a "Suggested stock levels" table shows the current and suggested reorder point and max stock: reorder point = lead-time demand + 1.65 × σ × √(lead time) (95% service level; 7 days for a warehouse, 3 for a store); max stock = reorder point + 14 days of demand, rounded up to packs of 5. A location with no sales in 28 days gets no suggestion.
3. **Given** I am a Planner or the Ops Head, **when** I press **Apply**, **then** the suggested levels are saved for that location, its alerts are re-checked and the activity log records the before and after. Nothing changes until Apply.
4. **Given** I am a Store Manager, **then** I see the forecast for my location only, and the server refuses Apply with "403".

**Tests:** `forecast.test.ts › learns the level and the weekday pattern, with no error on a perfect pattern`, `› suggests reorder point = lead-time demand + safety stock, and max = ROP + 14 days, in packs of 5`, `› returns no suggestion when nothing sold`, `› forecasts every location carrying the product: 28 days of actuals then 28 days ahead`, `› a Store Manager gets only their location; unknown product is 404`, `› Store Managers get 403; a Planner sets the suggested levels, logged in the activity log` · Apply checked in the browser

---

## Traceability: requirement → story → tests

| Requirement | Story | Covered by tests |
|---|---|---|
| FR-01 Sign in, 8 h sessions, cookie session and sign-out | US-01 | ✅ |
| RBAC matrix (SRS §2) | US-02, US-11, US-12 | ✅ |
| FR-02, FR-03 Stock per location, status | US-09 | ✅ |
| FR-04 KPI cards (Home) | US-03 | ✅ |
| FR-05 Charts | US-04 | ✅ |
| FR-06 Top 5 at risk | US-05 | ✅ |
| FR-07 Search | US-06 | ✅ |
| FR-08 Filter, sort, paginate | US-07 | ✅ |
| FR-09 Product drill-down | US-08 | ✅ |
| FR-10 Automatic alerts | US-10 | ✅ |
| FR-11 Acknowledge and resolve | US-11, US-12 | ✅ |
| FR-12 CSV and Excel export | US-13 | ✅ |
| FR-13 PDF export (Reports) | US-18 | ✅ (v1.4) |
| FR-14 Backorders | US-19 | ✅ (v1.5) |
| FR-15 AI summary | US-14 | ✅ |
| FR-16 AI Q&A | US-15, US-16 | ✅ |
| FR-17 Review-before-acting label | US-14, US-15 | ✅ |
| FR-18 Region filter | US-20, US-28 | ✅ (v1.4) |
| FR-19 Custom date range | US-20 | ✅ (v1.5) |
| FR-20 Home and "Needs action today" | US-21 | ✅ |
| FR-21 Transfers | US-22 | ✅ |
| FR-22 Purchase-order drafts | US-23 | ✅ |
| FR-23 Reports (Print / Save as PDF) | US-18 | ✅ |
| FR-24 Import stock | US-24 | ✅ |
| FR-25 Notifications | US-25 | ✅ |
| FR-26 Activity log, NFR-09 Audit logging | US-26 | ✅ |
| FR-27 Stock ageing | US-27 | ✅ |
| FR-28 Regions summary | US-28 | ✅ |
| FR-29, FR-30 ERP / WMS sync and Data sync page, NFR-02 | US-29 | ✅ (v1.5) |
| FR-31 Stale-data banner | US-30 | ✅ (v1.5) |
| FR-32 Demand forecast and Apply | US-31 | ✅ (v1.5) |
| Stockout rate KPI (SRS §5) | US-03 | ✅ (v1.5) |
| Accessibility (SRS §4) | US-17 | ✅ |

**Result (v1.5):** all 31 stories are built, and every acceptance criterion is checked by at least one
of the 368 automated tests (262 server, 106 client), by the reconciliation in deliverable 06 or, where
marked, in the browser. US-29 is tested against a simulated feed and a fake HTTP endpoint; the real ERP
is not connected yet (risk R-01). *(v1.4: 26 of 28 stories, 316 tests. v1.0: 17 of 20 stories, 203 tests.)*

## Sign-off

| Name | Area | Stories agreed | Signature | Date |
|---|---|---|---|---|
| Meera | Product owner | ☐ | | |
| [Name] | Operations | ☐ | | |
