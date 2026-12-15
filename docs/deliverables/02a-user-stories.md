# User Stories and Acceptance Criteria

| | |
|---|---|
| **Document** | User Stories and Acceptance Criteria (companion to Deliverable 2, the SRS) |
| **System** | Inventory Visibility Dashboard |
| **Author** | Sandeep Godugu |
| **Version / Date** | 1.0 / 9 Dec 2026 |
| **Reviewers** | Product: [Name] · Operations: [Name] |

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
focus on KPIs and trends.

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
| US-18 | Export a report as PDF | Ops Head | Could | FR-13 | ⏭ |
| US-19 | Track backorders | Planner | Could | FR-14 | ⏭ |
| US-20 | Filter by region and by a custom date range | Ops Head | Could | FR-18, FR-19 | 🟡 |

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
2. **Given** a correct email and password, **when** I sign in, **then** I go to the dashboard and see a "Welcome back" message.
3. **Given** a wrong password *or* an unknown email, **when** I sign in, **then** I see the same message, "Invalid email or password", so nobody can find out which emails have accounts.
4. **Given** I type my email with capital letters, **when** I sign in, **then** it still works.
5. **Given** I have been signed in for 8 hours, **when** I use the app, **then** my session has expired and I must sign in again.
6. **Given** I open the sign-in page, **then** no demo accounts or passwords are shown on it.

**Tests:** `auth.api.test.ts › returns a token and the user (never the password hash)`, `› accepts the email in any letter case`, `› rejects a wrong password with a generic 401`, `› uses the SAME message for an unknown email (no account enumeration)`, `› rejects an expired token` · `LoginPage.test.tsx › asks for missing fields without calling the server`, `› shows the server's error message in an alert`, `› signs in with typed details and goes to the dashboard`, `› does not show demo accounts or passwords on the page`

### US-02 See only the data my role allows
**As a** Store Manager, **I want** the app to show me only my own store, **so that** I focus on
what I can act on and cannot see other stores' data.

| Priority | Requirement | Status |
|---|---|---|
| Must | SRS §2 (RBAC matrix) | ✅ |

**Acceptance criteria**
1. **Given** I am a Store Manager, **when** I open any page, **then** I see only my store's items (154 items at the Bengaluru store, not all 2,241) and the location filter is locked.
2. **Given** I am a Store Manager, **when** I ask the server for another location, **then** I get "403 Forbidden", even if I change the address by hand.
3. **Given** I am a Planner or the Ops Head, **then** I see all 18 locations and can pick one.
4. **Given** I am not signed in, **when** any data is requested, **then** the server answers "401" before doing anything else.

**Tests:** `inventory.api.test.ts › Manager sees only their own store’s range (154 items), without asking`, `› Manager asking for another location gets 403`, `› Planner sees all 2,241 items across all locations`, `› OpsHead also sees everything` · `calculations.test.ts › forces Managers to their own location`, `› blocks Managers from other locations` · `app.test.ts › API routes require a token (401 before anything else)`

---

## Epic B: Dashboard

### US-03 See stock health at a glance
**As an** Operations Head, **I want** six KPI cards with their change versus 30 days ago,
**so that** I know in seconds whether stock health is getting better or worse.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-04 | ✅ |

**Acceptance criteria**
1. **Given** I open the dashboard, **then** I see SKUs in stock, total stock value, low-stock items, out-of-stock items, overstock items and inventory turnover.
2. **Given** a KPI, **then** it shows its change versus 30 days ago: a % for money, an absolute number for counts.
3. **Given** a KPI where a fall is good (for example low-stock items), **when** it rises, **then** the change is shown in red.
4. **Given** the dashboard counts, **then** they match the inventory list exactly (for example 256 low-stock items on both).
5. **Given** I am a Store Manager, **then** the KPIs cover my store only.

**Tests:** `dashboard.api.test.ts › returns every KPI with value, previous and change`, `› status counts match the inventory API`, `› scopes Managers to their location` · `DashboardPage.test.tsx › shows KPI values, using absolute change for counts and % for money` · `components.test.tsx › colours an increase red when down is good`

### US-04 See trends over 90 days
**As an** Operations Head, **I want** charts of stock value and stock health, **so that** I can
see the direction over time and where problems sit.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-05 | ✅ |

**Acceptance criteria**
1. **Given** I open the dashboard, **then** I see a 90-day stock value trend that ends at today's stock value.
2. **Given** the health-by-category chart, **then** it covers all 2,241 items across the 6 categories.
3. **Given** the stock-by-location chart, **then** a Planner sees 18 locations and a Store Manager sees 1.

**Tests:** `dashboard.api.test.ts › returns 90 daily points ending at the current stock value`, `› health by category covers all 2,241 items across 6 categories`, `› stock by location: 18 for Planner, 1 for Manager`

### US-05 See the items most at risk
**As an** Inventory Planner, **I want** a list of the 5 items most at risk, **so that** I know
what to reorder first.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-06 | ✅ |

**Acceptance criteria**
1. **Given** I open the dashboard, **then** I see up to 5 at-risk items.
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

**Tests:** `inventory.api.test.ts › searches product name or SKU, case-insensitively`, `› Manager sees only their own store’s range (154 items), without asking`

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
5. **Worked example:** Sugar 1kg shows 5,524 available across 14 locations, 17.7 days of cover (311.24 units a day) and a suggested reorder of 2,700 units. The per-location rows show what the total hides: out of stock at Delhi North Warehouse and Surat Adajan Store, low at Jaipur and Pune, overstock at Mumbai Central Warehouse, so a transfer Mumbai → Delhi is the obvious move.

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
**As an** Inventory Planner, **I want** to download exactly what I am looking at as a CSV file,
**so that** I can share it or work on it in Excel.

| Priority | Requirement | Status |
|---|---|---|
| Must | FR-12 | ✅ |

**Acceptance criteria**
1. **Given** I have filters set, **when** I click Export CSV, **then** the file contains all filtered rows (every page, not just the one on screen).
2. **Given** I am a Store Manager, **then** the file contains only my store's rows.
3. **Given** a value contains a comma, a quote or a line break, **then** it opens correctly in Excel.
4. **Given** a text value that starts like a formula (for example `=` or `+`), **then** it is neutralised so Excel does not run it, while negative numbers stay numbers.

**Tests:** `inventory.api.test.ts › returns a CSV of the filtered view`, `› only exports the Manager's own location` · `calculations.test.ts › quotes values with commas, quotes or newlines`, `› neutralises spreadsheet formulas in text but not negative numbers`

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

## Epic G: Phase 2 (not in this MVP)

These were agreed out of scope in the [Charter](01-project-charter.md). They are written down so
the next phase starts from clear stories.

### US-18 Export a report as PDF ⏭
**As an** Operations Head, **I want** a PDF of the dashboard, **so that** I can send it to
leadership.
*Acceptance criteria to agree in Phase 2.* (FR-13)

### US-19 Track backorders ⏭
**As an** Inventory Planner, **I want** to see orders waiting for stock, **so that** I can
prioritise reorders by customer demand.
*Needs order data the system does not hold yet.* (FR-14)

### US-20 Filter by region and by a custom date range 🟡
**As an** Operations Head, **I want** to filter by region and pick any date range, **so that** I
can compare areas and periods.
*Partly built:* region is stored on each location but is not yet a filter, and charts use fixed
30/60/90-day windows. (FR-18, FR-19)

---

## Traceability: requirement → story → tests

| Requirement | Story | Covered by tests |
|---|---|---|
| FR-01 Sign in, 8 h sessions | US-01 | ✅ |
| RBAC matrix (SRS §2) | US-02, US-11, US-12 | ✅ |
| FR-02, FR-03 Stock per location, status | US-09 | ✅ |
| FR-04 KPI cards | US-03 | ✅ |
| FR-05 Charts | US-04 | ✅ |
| FR-06 Top 5 at risk | US-05 | ✅ |
| FR-07 Search | US-06 | ✅ |
| FR-08 Filter, sort, paginate | US-07 | ✅ |
| FR-09 Product drill-down | US-08 | ✅ |
| FR-10 Automatic alerts | US-10 | ✅ |
| FR-11 Acknowledge and resolve | US-11, US-12 | ✅ |
| FR-12 CSV export | US-13 | ✅ |
| FR-13 PDF export | US-18 | ⏭ |
| FR-14 Backorders | US-19 | ⏭ |
| FR-15 AI summary | US-14 | ✅ |
| FR-16 AI Q&A | US-15, US-16 | ✅ |
| FR-17 Review-before-acting label | US-14, US-15 | ✅ |
| FR-18, FR-19 Region and date-range filters | US-20 | 🟡 |
| Accessibility (SRS §4) | US-17 | ✅ |

**Result:** 17 of 20 stories are built, and every acceptance criterion of those 17 is checked by at
least one of the 203 automated tests or by the reconciliation in deliverable 06. The other 3 are
Phase 2 (2 not started, 1 partly built).

## Sign-off

| Name | Area | Stories agreed | Signature | Date |
|---|---|---|---|---|
| [Name] | Product / Manager | ☐ | | |
| [Name] | Operations | ☐ | | |
