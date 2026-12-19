# User Stories and Acceptance Criteria

| | |
|---|---|
| **Document** | User Stories and Acceptance Criteria |
| **System** | Inventory Visibility Dashboard, version 1.5.0 |
| **Author** | Sandeep Godugu |
| **Version / Date** | 1.0 / 18 Dec 2026 |
| **Reviewers** | Mentor: Harish · Product owner: Meera |
| **Status** | Draft for review |

This document says what each user needs from the dashboard and how we know it works, as user stories
with testable acceptance criteria. It is arranged for planning and review: a story map by role, a summary
with each story's release, every story by epic, and a backlog of stories not built yet. The 31 stories,
their criteria and their tests are the same as in [deliverable 02a](../deliverables/02a-user-stories.md).
It draws on the [Project Charter](../deliverables/01-project-charter.md), the
[SRS and KPI Dictionary](../deliverables/02-srs-and-kpi-dictionary.md), the
[risk log](../deliverables/05-weekly-status-and-risk-log.md), the
[QA test plan](../deliverables/06-qa-test-plan-and-reconciliation.md), the
[final report](../deliverables/09-final-report-and-deck.md), the [CHANGELOG](../../CHANGELOG.md) and the
[PRD](01-PRD.md).

---

## 1. Purpose and how to read a story

Use this document to plan a release, to review what was built against what was asked for, and to agree
the backlog with the product owner.

| Part of a story | What it means |
|---|---|
| **Story** | *As a* role, *I want* something, *so that* a benefit. The roles are described in §2. |
| **Role** | The story's main user: Planner, Store Manager, Ops Head, or All. Most stories also serve the other roles, within what each may see (§2). |
| **Priority** (MoSCoW) | **Must**: needed for the MVP. **Should**: in the MVP if time allows. **Could**: Phase 2. **Won't** is not used: work agreed out of scope is in the backlog (§6), priority *To be agreed*. A story keeps the priority it was given when written, so several Could stories are now built. |
| **Release** | The version in which the story was first built: 1.0.0 (9 Dec 2026), 1.4.0 (15 Dec 2026) or 1.5.0 (18 Dec 2026). Acceptance criteria added later are marked *(v1.4)* or *(v1.5)*. |
| **Requirements** | The functional (FR-xx) and non-functional (NFR-xx) requirements in the SRS that the story delivers. A story names an NFR only where one of its criteria checks it directly. |
| **Acceptance criteria** | Numbered *Given / When / Then* checks. A story is done only when every criterion passes and the Definition of Done (§8) is met. |
| **Status** | ✅ built and tested · 🟡 partly built · ⏭ not built |
| **Tests** | `file › test name`. Server tests are in `server/tests/`, client tests in `client/src/`. Run them all with `npm test` (`npm.cmd test` in Windows PowerShell): 368 tests, 262 server and 106 client. Checks done by hand in the browser are marked as such. |

Releases 1.1.0 to 1.3.0 added no stories. They doubled the catalogue and added new AI question types
(1.1), completed the documentation (1.2), and grew the demo data to 18 locations and 180 products (1.3).

**What this document adds to deliverable 02a:** each story's main role and release, a story map, the NFRs
a story checks, a backlog of stories not built yet, and a Definition of Ready and of Done. When a story
changes, update both documents.

**Related documents**

| Document | What it adds |
|---|---|
| [Product Requirements Document](01-PRD.md) | The problem, goals, scope and releases these stories deliver; what is out of scope (§5.2) |
| [High-Level Design](03-HLD.md) and [Low-Level Design](04-LLD.md) | How the stories are built |
| [Non-Functional Requirements](05-NFR.md) | The quality requirements, how each is measured, and the results |
| [SRS and KPI Dictionary](../deliverables/02-srs-and-kpi-dictionary.md) | The full wording of each FR and NFR, the access matrix (§2), the KPI formulas (§5) and the business rules (§6) |
| [User stories, deliverable 02a](../deliverables/02a-user-stories.md) | The original stories document |
| [QA test plan, deliverable 06](../deliverables/06-qa-test-plan-and-reconciliation.md) | The test cases (TC-xx), including the checks done by hand, and the reconciliation |

---

## 2. Personas and roles

Three roles use the dashboard. The demo data has one Inventory Planner, one Operations Head and one Store
Manager for each of the 18 locations: 20 users in all. Their sign-ins are listed in the
[README](../../README.md) under "Demo logins", never on the sign-in page.

| Persona | Goals | Pain today | Key screens |
|---|---|---|---|
| **Inventory Planner** (demo user: Sandeep) | Keep every location in stock without over-ordering | Finds shortages too late; compiles reports by hand | Home ("Needs action today"), Inventory, Product page with the demand forecast, Transfers, Backorders, Purchase orders, Import stock, Data sync, Alerts, AI Insights |
| **Store Manager**: one per location, 18 in all (demo users: Naruto at Bengaluru Indiranagar Store, Kakashi at Mumbai Central Warehouse) | Know what their own location is about to run out of | Can't see their own stock status at a glance | Home (own location), Alerts (acknowledge), Transfers (suggestions for their own location) |
| **Operations Head** (demo user: Hinata) | See overall health, trends and the cash tied up in stock | No single, trusted set of numbers | Home (KPIs, stock ageing, regions), Reports, Activity log, AI daily summary |

The role is called Store Manager at a warehouse too: Kakashi manages Mumbai Central Warehouse.

**What each role may do** (from [SRS §2](../deliverables/02-srs-and-kpi-dictionary.md#2-role-based-access-control-rbac-matrix); rows with the same rules are combined)

| Capability | Inventory Planner | Store Manager | Operations Head |
|---|---|---|---|
| Sign in | ✅ | ✅ | ✅ |
| Locations they see | All 18, and can pick one | Own location only; the location filter is locked | All 18, and can pick one |
| Region filter | ✅ | ❌ (hidden) | ✅ |
| Home KPIs and charts | All, or a chosen location or region | Own location | All, or a chosen location or region |
| Inventory explorer and search, alerts, purchase-order draft, Reports, backorders, demand forecast | ✅ | Own location | ✅ |
| CSV / Excel export | ✅ | Own location's rows only | ✅ |
| Product page | ✅ | Own location's stock only; 404 for a product their location doesn't stock | ✅ |
| Acknowledge an alert | ✅ | ✅ (own location) | ✅ |
| AI summary and questions | All, or a chosen location | Own location's data only | All, or a chosen location |
| Transfer suggestions | ✅ | Only moves to or from their own location | ✅ |
| Resolve an alert, approve a transfer, fulfil a backorder, apply suggested stock levels | ✅ | ❌ | ✅ |
| Admin pages: Import stock, Notifications, Activity log, Data sync (with **Sync now**) | ✅ | ❌ (not in the menu) | ✅ |

The server checks every rule on every request; the screens only hide what a role cannot use.
`resolveLocationScope` keeps a Store Manager to their own location, `assertMayAct` (and `requireRole` on
the import routes) keeps the actions to the Planner and the Ops Head, and `canResolveAlerts` guards
Resolve. A Store Manager who asks for another location, or calls an action reserved for the Planner or the
Ops Head, gets `403 FORBIDDEN`; a single alert or product outside their location answers `404`. The
Planner and the Ops Head have the same access; they differ in what they focus on.

---

## 3. Story map

Epics run down the side and roles across the top. Each story sits under its main user, the *As a* role.
Store Managers use most pages within their own location (US-02), so only two stories name them as the
main user.

| Epic | Inventory Planner | Store Manager | Operations Head | All roles | Built in |
|---|---|---|---|---|---|
| A. Access and security | — | US-02 | — | US-01 | 1.0 |
| B. Home | US-05 | — | US-03, US-04 | — | 1.0 |
| C. Inventory and products | US-06, US-07, US-08, US-13 | — | — | US-09 | 1.0 |
| D. Alerts | US-10, US-12 | US-11 | — | — | 1.0 |
| E. AI Insights | US-15 | — | US-14 | US-16 | 1.0 |
| F. Quality for every user | — | — | — | US-17 | 1.0 |
| G. Phase 2 | US-19 | — | US-20 | — | 1.4, 1.5 |
| H. Acting on problems | US-21, US-22, US-23, US-24 | — | US-18, US-25, US-26, US-27, US-28 | — | 1.4 |
| I. Live data and forecasting | US-29, US-31 | — | — | US-30 | 1.5 |
| **Backlog** (§6, not built) | BL-01, BL-02, BL-03, BL-05, BL-06, BL-08 | — | BL-04, BL-07, BL-09, BL-12, BL-13 | BL-10, BL-11 | — |

**Stories by release**

| Release | Date | Stories first built | Stories built so far |
|---|---|---|---|
| 1.0.0 | 9 Dec 2026 | US-01 to US-17 | 17 of 20 (US-18 to US-20 were written as Phase 2) |
| 1.4.0 | 15 Dec 2026 | US-18, US-21 to US-28, and the region filter of US-20 | 26 of 28 |
| 1.5.0 | 18 Dec 2026 | US-19, US-29 to US-31, and the custom date range of US-20 | 31 of 31 |

---

## 4. Summary of all stories

| ID | Story | Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|---|---|
| US-01 | Sign in securely | All | Must | 1.0 | FR-01, NFR-05 | ✅ |
| US-02 | See only the data my role allows | Store Manager | Must | 1.0 | SRS §2 (RBAC), NFR-06 | ✅ |
| US-03 | See stock health at a glance | Ops Head | Must | 1.0 | FR-04; Stockout rate (SRS §5) | ✅ |
| US-04 | See trends over 90 days | Ops Head | Must | 1.0 | FR-05 | ✅ |
| US-05 | See the items most at risk | Planner | Must | 1.0 | FR-06 | ✅ |
| US-06 | Find a product quickly | Planner | Must | 1.0 | FR-07 | ✅ |
| US-07 | Filter, sort and page through stock | Planner | Must | 1.0 | FR-08 | ✅ |
| US-08 | Know how long stock will last and how much to reorder | Planner | Must | 1.0 | FR-09 | ✅ |
| US-09 | See stock status per item, worked out the same way everywhere | All | Must | 1.0 | FR-02, FR-03 | ✅ |
| US-10 | Be alerted automatically about stock problems | Planner | Must | 1.0 | FR-10 | ✅ |
| US-11 | Acknowledge an alert I am working on | Store Manager | Must | 1.0 | FR-11 | ✅ |
| US-12 | Resolve an alert, without it bouncing back | Planner | Must | 1.0 | FR-11 | ✅ |
| US-13 | Export the current view to Excel | Planner | Must | 1.0 | FR-12 | ✅ |
| US-14 | Read a daily summary in plain English | Ops Head | Should | 1.0 | FR-15, FR-17 | ✅ |
| US-15 | Ask questions about stock in plain English | Planner | Should | 1.0 | FR-16, FR-17 | ✅ |
| US-16 | Get an answer even if the AI service fails | All | Should | 1.0 | FR-16, NFR-12 | ✅ |
| US-17 | Use the dashboard with a keyboard or screen reader | All | Must | 1.0 | NFR-10 | ✅ |
| US-18 | Export a report as PDF | Ops Head | Could | 1.4 | FR-13, FR-23 | ✅ |
| US-19 | Track backorders | Planner | Could | 1.5 | FR-14 | ✅ |
| US-20 | Filter by region and by a custom date range | Ops Head | Could | 1.4 (region), 1.5 (custom range) | FR-18, FR-19 | ✅ |
| US-21 | Know what needs action today | Planner | Must | 1.4 | FR-20, NFR-01 | ✅ |
| US-22 | Move stock from surplus to shortage before buying | Planner | Must | 1.4 | FR-21 | ✅ |
| US-23 | Get draft purchase orders by supplier | Planner | Should | 1.4 | FR-22 | ✅ |
| US-24 | Import a stock file safely | Planner | Should | 1.4 | FR-24 | ✅ |
| US-25 | Hear about urgent alerts without opening the app | Ops Head | Should | 1.4 | FR-25 | ✅ |
| US-26 | See who did what, and when | Ops Head | Should | 1.4 | FR-26, NFR-09 | ✅ |
| US-27 | See how much cash is tied up in slow stock | Ops Head | Should | 1.4 | FR-27 | ✅ |
| US-28 | Compare regions | Ops Head | Could | 1.4 | FR-28, FR-18 | ✅ |
| US-29 | Get stock movements from the ERP / WMS automatically | Planner | Could | 1.5 | FR-29, FR-30, NFR-02 | ✅ (real ERP not yet connected) |
| US-30 | Know when the numbers may be out of date | All | Could | 1.5 | FR-31, NFR-02 | ✅ |
| US-31 | Set reorder points from expected demand | Planner | Could | 1.5 | FR-32 | ✅ |

---

## 5. The stories, by epic

Within each epic the stories are in ID order. The epics are those of deliverable 02a.

### Epic A: Access and security

#### US-01 Sign in securely
**As a** user of any role, **I want** to sign in with my email and password, **so that** only
people with an account can see stock and cost data.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| All | Must | 1.0 | FR-01, NFR-05 | ✅ |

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

**Tests:** `auth.api.test.ts › returns a token and the user (never the password hash)`, `› accepts the email in any letter case`, `› rejects a wrong password with a generic 401`, `› uses the SAME message for an unknown email (no account enumeration)`, `› rejects an expired token`, `› login sets an httpOnly, SameSite=Strict ivd_token cookie on /api`, `› the cookie alone authenticates a request`, `› logout is public and clears the cookie`, `› records each successful sign-in in the audit trail (not failed ones)` · `LoginPage.test.tsx › asks for missing fields without calling the server`, `› shows the server’s error message in an alert`, `› signs in with typed details and goes to the dashboard`, `› does not show demo accounts or passwords on the page` · `auth.test.tsx › restores the session from the cookie via /auth/me when nothing is remembered`, `› drops a token left in storage by an older version`, `› signs out through POST /auth/logout and forgets the profile`, `› signs out when any request comes back 401`

#### US-02 See only the data my role allows
**As a** Store Manager, **I want** the app to show me only my own store, **so that** I focus on
what I can act on and cannot see other stores' data.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Store Manager | Must | 1.0 | SRS §2 (RBAC), NFR-06 | ✅ |

**Acceptance criteria**
1. **Given** I am a Store Manager, **when** I open any page, **then** I see only my store's items (150 items at the Bengaluru store, not all 2,253) and the location filter is locked; the region filter and the Admin menu group are hidden.
2. **Given** I am a Store Manager, **when** I ask the server for another location, **then** I get "403 Forbidden", even if I change the address by hand.
3. **Given** I am a Planner or the Ops Head, **then** I see all 18 locations and can pick one.
4. **Given** I am not signed in, **when** any data is requested, **then** the server answers "401" before doing anything else.
5. *(v1.4)* **Given** I am a Store Manager, **when** I call an action reserved for Planner / Ops Head (approve a transfer, import, notifications, activity log), **then** the server answers "403".
6. *(v1.5)* **Given** any of the 18 locations, **then** it has exactly one Store Manager, and when that manager signs in they see exactly their own location's stock (a warehouse manager sees all 180 products there; a store manager sees their store's range).

**Tests:** `auth.api.test.ts › every location has a manager who signs in and sees only that location`, `seedData.test.ts › has one Planner, one Operations Head and one manager for every location (20 users)` · `inventory.api.test.ts › Manager sees only their own store’s range (150 items), without asking`, `› Manager asking for another location gets 403`, `› Planner sees all 2,253 items across all locations`, `› OpsHead also sees everything` · `calculations.test.ts › forces Managers to their own location`, `› blocks Managers from other locations` · `app.test.ts › API routes require a token (401 before anything else)` · `layout.test.tsx › hides admin items from Managers`, `› hides the admin group and the region filter from Managers` · 403 tests in `transfers`, `import`, `notifications` and `audit` API tests (see US-22 to US-26)

---

### Epic B: Home (the Dashboard until v1.3)

#### US-03 See stock health at a glance
**As an** Operations Head, **I want** KPI cards (six, seven since v1.5) with their change versus 30 days ago,
**so that** I know in seconds whether stock health is getting better or worse.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Ops Head | Must | 1.0 | FR-04; Stockout rate (SRS §5) | ✅ |

**Acceptance criteria**
1. **Given** I open Home, **then** I see SKUs in stock, total stock value, low-stock items, out-of-stock items, overstock items and inventory turnover.
2. **Given** a KPI, **then** it shows its change versus 30 days ago: a % for money, an absolute number for counts.
3. **Given** a KPI where a fall is good (for example low-stock items), **when** it rises, **then** the change is shown in red.
4. **Given** the Home counts, **then** they match the inventory list exactly (for example 279 low-stock items on both).
5. **Given** I am a Store Manager, **then** the KPIs cover my store only.
6. *(v1.5)* **Given** Home, **then** a seventh card shows the **Stockout rate** = out-of-stock positions ÷ stocked positions (today 120 of 2,253 = 5.3%), with its change in percentage points; a rise is shown in red.

**Tests:** `phase2.api.test.ts › = out-of-stock positions ÷ all positions, in %, 1 decimal`, `› pure function: 120 of 2,253 is 5.3%, no positions is 0` · `dashboard.api.test.ts › returns every KPI with value, previous and change`, `› status counts match the inventory API`, `› scopes Managers to their location` · `DashboardPage.test.tsx › shows KPI values, using absolute change for counts and % for money` · `components.test.tsx › colours an increase red when down is good`

#### US-04 See trends over 90 days
**As an** Operations Head, **I want** charts of stock value and stock health, **so that** I can
see the direction over time and where problems sit.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Ops Head | Must | 1.0 | FR-05 | ✅ |

**Acceptance criteria**
1. **Given** I open Home, **then** I see a 90-day stock value trend that ends at today's stock value.
2. **Given** the health-by-category chart, **then** it covers all 2,253 items across the 6 categories.
3. **Given** the stock-by-location chart, **then** a Planner sees 18 locations and a Store Manager sees 1.
4. *(v1.4)* **Given** the trend, **when** I switch between 30, 60 and 90 days, **then** the chart redraws for that window with an average line (the API accepts 7–180 days and rejects other values).
5. *(v1.4)* **Given** the location chart, **then** the top 10 are shown with "Show all 18"; **when** I click a bar or a category segment, **then** Inventory opens filtered to those items.
6. *(v1.5)* **Given** the trend, **when** I choose Custom and pick a from and a to date, **then** the chart shows exactly those days (see US-20).

**Tests:** `dashboard.api.test.ts › returns 90 daily points ending at the current stock value`, `› health by category covers all 2,253 items across 6 categories`, `› stock by location: 18 for Planner, 1 for Manager`, `› ?days= sets the trend length (7-180) and rejects values outside it` · `DashboardPage.test.tsx › switches the trend range`, `› offers the top 10 locations with a toggle to show all`

#### US-05 See the items most at risk
**As an** Inventory Planner, **I want** a list of the 5 items most at risk, **so that** I know
what to reorder first.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Must | 1.0 | FR-06 | ✅ |

**Acceptance criteria**
1. **Given** I open Home, **then** I see up to 5 at-risk items (today the first is Potato Chips 100g at Delhi North Warehouse).
2. **Given** the list, **then** out-of-stock items come first (fastest sellers first), then low-stock items by fewest days of cover.
3. **Given** an item in the list, **when** I click it, **then** its product page opens.

**Tests:** `dashboard.api.test.ts › lists up to 5 at-risk items, out of stock first` · `calculations.test.ts › puts out-of-stock first (fastest sellers first), then low by days of cover`, `› respects the limit` · `DashboardPage.test.tsx › lists at-risk items with a link to the product`

---

### Epic C: Inventory and products

#### US-06 Find a product quickly
**As an** Inventory Planner, **I want** to search by product name or SKU code, **so that** I
can find an item without scrolling.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Must | 1.0 | FR-07 | ✅ |

**Acceptance criteria**
1. **Given** I type part of a product name or SKU, in any letter case, **when** I search, **then** only matching items are listed.
2. **Given** I am a Store Manager, **then** search results cover my store only.

**Tests:** `inventory.api.test.ts › searches product name or SKU, case-insensitively`, `› Manager sees only their own store’s range (150 items), without asking`

#### US-07 Filter, sort and page through stock
**As an** Inventory Planner, **I want** to filter by location, category and status, sort any
column and page through results, **so that** I can build the exact list I need.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Must | 1.0 | FR-08 | ✅ |

**Acceptance criteria**
1. **Given** the inventory page, **when** I choose a status, category or location, **then** only matching items are shown.
2. **Given** a column, **when** I click its header, **then** the list sorts by it, and the header says which way it is sorted (also for screen readers).
3. **Given** more items than fit on a page, **then** I can move between pages.
4. **Given** I have set filters, **then** they are kept in the page address, so I can bookmark or share the view.
5. **Given** an invalid filter value in the address, **then** the server answers "400" instead of guessing.

**Tests:** `inventory.api.test.ts › filters by status`, `› filters by category`, `› Planner can filter to one location`, `› sorts by a numeric field descending`, `› paginates`, `› rejects invalid query values with 400` · `components.test.tsx › announces sort state and reports sort clicks`, `› paginates`

#### US-08 Know how long stock will last and how much to reorder
**As an** Inventory Planner, **I want** each product page to show stock per location, days of
cover and a suggested reorder quantity, **so that** I can decide what to order without a
spreadsheet.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Must | 1.0 | FR-09 | ✅ |

**Acceptance criteria**
1. **Given** I open a product, **then** I see its stock at every location that carries it and that I am allowed to see (all stocking locations for a Planner, e.g. 14 of 18 for Sugar 1kg; only my own store for a Store Manager). A Store Manager who opens a product their store doesn't stock gets "not found" (404).
2. **Given** an item, **then** days of cover = available ÷ average units sold per day over the last 30 days; if nothing has sold, it says "no recent sales" instead of a number.
3. **Given** available stock is at or below the reorder point, **then** the suggested reorder refills it to max stock, rounded down to packs of 5; otherwise it is 0.
4. **Given** the movement history, **then** I can view 30, 60 or 90 days, and the last point equals today's stock.
5. **Worked example:** Sugar 1kg shows 5,990 available across 14 locations, 19.1 days of cover (313.0 units a day) and a suggested reorder of 2,620 units. The per-location rows show what the total hides: out of stock at Lucknow Amausi Warehouse, while Mumbai Central Warehouse holds 2,314 (554 above its max), so a transfer Mumbai → Lucknow is the obvious move. Since v1.4 the app suggests it for you (535 units, see US-22).

**Tests:** `products.api.test.ts › returns the product with stock at every location that carries it, for a Planner`, `› shows a Manager only their own location`, `› gives a Manager 404 for a product their store does not stock`, `› returns 90 daily points whose last stock level equals current stock`, `› supports a shorter window` · `calculations.test.ts › = available ÷ average daily outbound`, `› is null (unlimited) when nothing is selling`, `› is 0 while stock is above the reorder point`, `› refills to max stock, rounded down to packs of 5`, `› accounts for reserved stock (uses available)` · Worked example: reconciliation in [deliverable 06 §3.3](../deliverables/06-qa-test-plan-and-reconciliation.md)

#### US-09 See stock status per item, worked out the same way everywhere
**As a** user of any role, **I want** every item labelled Healthy, Low, Out of stock or Overstock
by one fixed set of rules, **so that** every page and every person sees the same answer.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| All | Must | 1.0 | FR-02, FR-03 | ✅ |

**Acceptance criteria**
1. **Given** an item, **then** available stock = on hand − reserved, and never below 0.
2. **Given** available stock is 0, **then** the item is Out of stock, even if units are on the shelf but reserved.
3. **Given** available stock is at or below the reorder point, **then** it is Low (the reorder point itself counts as Low).
4. **Given** available stock is above max stock, **then** it is Overstock (exactly max is still Healthy).
5. **Given** a status badge, **then** it always shows a text label, not only a colour.

**Tests:** `stockRules.test.ts › subtracts reserved stock from on-hand`, `› never goes below zero`, `› is OutOfStock when nothing is available, even if units are on the shelf`, `› is Low at or below the reorder point (boundary included)`, `› is Overstock only ABOVE max stock (max itself is fine)` · `components.test.tsx › always shows a text label, not just a colour`

#### US-13 Export the current view to Excel
**As an** Inventory Planner, **I want** to download exactly what I am looking at as a CSV or Excel
file, **so that** I can share it or work on it in Excel.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Must | 1.0 | FR-12 | ✅ |

**Acceptance criteria**
1. **Given** I have filters set, **when** I click Export CSV, **then** the file contains all filtered rows (every page, not just the one on screen).
2. **Given** I am a Store Manager, **then** the file contains only my store's rows.
3. **Given** a value contains a comma, a quote or a line break, **then** it opens correctly in Excel.
4. **Given** a text value that starts like a formula (for example `=` or `+`), **then** it is neutralised so Excel does not run it, while negative numbers stay numbers.
5. *(v1.4)* **Given** I click Export Excel, **then** I get an .xlsx file of the same filtered rows, and the export is recorded in the activity log.

**Tests:** `inventory.api.test.ts › returns a CSV of the filtered view`, `› only exports the Manager’s own location`, `› returns an Excel file of the filtered view and records the export` · `calculations.test.ts › quotes values with commas, quotes or newlines`, `› neutralises spreadsheet formulas in text but not negative numbers`

---

### Epic D: Alerts

#### US-10 Be alerted automatically about stock problems
**As an** Inventory Planner, **I want** the system to raise alerts for low, out-of-stock and
overstock items by itself, **so that** I hear about problems before customers or Finance do.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Must | 1.0 | FR-10 | ✅ |

**Acceptance criteria**
1. **Given** an item develops a problem, **when** the check runs (at start-up and every 5 minutes), **then** one alert is created for it.
2. **Given** the severity rules, **then** Out of stock is always High; Low is High at or below half the reorder point, otherwise Medium; Overstock is Medium above 1.5 × max stock, otherwise Low.
3. **Given** a problem already has an alert, **then** no duplicate is created; if it gets worse, the severity is updated.
4. **Given** a problem changes type (Low → Out of stock), **then** the old alert is closed and a new one opened.
5. **Given** the stock recovers, **then** the alert closes itself.
6. **Given** the alerts page, **then** alerts are grouped by severity, High first, and I can filter by type.
7. *(v1.4)* **Given** I acknowledge or resolve an alert, **then** one readable row is written to the activity log (for example "Acknowledged: Sugar 1kg at … (Out of stock)"); a rejected change writes nothing. See US-26.

**Tests:** `stockRules.test.ts › OutOfStock is always High`, `› LowStock is High at or below half the reorder point, otherwise Medium`, `› Overstock is Medium above 1.5x max, otherwise Low`, `› creates an alert for a new problem`, `› does nothing when the same problem already has an alert`, `› updates severity when the same problem gets worse`, `› replaces the alert when the problem changes type (Low -> OutOfStock)`, `› auto-resolves the alert when stock recovers` · `alerts.test.tsx › groups active alerts by severity`, `› filters by type`

#### US-11 Acknowledge an alert I am working on
**As a** Store Manager, **I want** to acknowledge an alert at my store, **so that** others know
someone is dealing with it.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Store Manager | Must | 1.0 | FR-11 | ✅ |

**Acceptance criteria**
1. **Given** an open alert at my store, **when** I click Acknowledge, **then** its status changes and I see a confirmation message.
2. **Given** an alert at another store, **then** I cannot see it, and the server answers "404" if I try.
3. **Given** I am a Store Manager, **then** I only ever see my store's alerts.

**Tests:** `alerts.api.test.ts › Managers can acknowledge alerts at their location`, `› Managers get 404 for alerts at other locations`, `› shows Managers only their location’s alerts` · `alerts.test.tsx › acknowledges an alert and shows a confirmation toast`

#### US-12 Resolve an alert, without it bouncing back
**As an** Inventory Planner, **I want** to resolve an alert once I have acted, and have it stay
closed while the reorder arrives, **so that** the alert list shows only real, open work.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Must | 1.0 | FR-11 | ✅ |

**Acceptance criteria**
1. **Given** I am a Planner or the Ops Head, **when** I click Resolve and confirm, **then** the alert is resolved.
2. **Given** I am a Store Manager, **then** the Resolve button is hidden with a note explaining why, and the server refuses with "403" if I try anyway.
3. **Given** an alert is already resolved, **when** someone resolves it again, **then** the server answers "409 Conflict".
4. **Given** I resolved an alert, **when** the next automatic check runs within 24 hours, **then** the same problem is **not** raised again (this fixed bug BUG-05).
5. **Given** a *different* problem appears on that item within the 24 hours (Low → Out of stock), **then** it is still raised.

**Tests:** `alerts.api.test.ts › Planners can resolve; resolving again is a 409 conflict`, `› OpsHead can resolve too`, `› Managers cannot resolve alerts (403)`, `› a resolved alert is not re-created by the next automatic check (cooldown)` · `stockRules.test.ts › does not re-raise an alert someone resolved recently (24h cooldown)`, `› still raises a DIFFERENT problem during the cooldown (Low -> OutOfStock)` · `alerts.test.tsx › lets Planners resolve, with a confirmation step`, `› hides Resolve from Managers and explains why`

---

### Epic E: AI Insights

#### US-14 Read a daily summary in plain English
**As an** Operations Head, **I want** a short written summary of today's stock position,
**so that** I get the picture without reading every chart.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Ops Head | Should | 1.0 | FR-15, FR-17 | ✅ |

**Acceptance criteria**
1. **Given** I open AI Insights, **then** I see a daily summary written only from the system's own figures.
2. **Given** the summary, **then** I can see the data it was based on.
3. **Given** any AI text, **then** a "review before acting" notice is always shown.
4. **Given** I am a Store Manager, **then** the summary covers my store only, and asking for another store is refused.

**Tests:** `ai.api.test.ts › returns a summary with the data it was based on and a disclaimer`, `› keeps Managers to their own location`, `› rejects a Manager asking about another location` · `ai.test.tsx › always shows the review-before-acting notice`, `› shows the daily summary with the data it was based on`

#### US-15 Ask questions about stock in plain English
**As an** Inventory Planner, **I want** to ask questions such as "Which items will run out this
week?", **so that** I get answers without building a report.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Should | 1.0 | FR-16, FR-17 | ✅ |

**Acceptance criteria**
1. **Given** a stock question, **then** the app works out what it is about (topic, category, location, time window) and answers only from facts fetched from the database (at most 25 rows).
2. **Given** an answer, **then** it shows "Based on N items" and I can expand the data used.
3. **Given** nothing matches, **then** the answer says so instead of inventing items.
4. **Given** an off-topic question (for example "capital of France"), **then** it politely declines without using any data (this fixed bug BUG-06).
5. **Given** I am a Store Manager and name another city, **then** the answer still uses only my store's data.
6. **Given** I am not signed in or send an empty question, **then** the request is refused.

**Tests:** `ai.api.test.ts › answers "run out this week" from items with ≤ 7 days of cover`, `› filters by category for "excess stock in electronics"`, `› only uses the Manager’s location, even if another city is named`, `› declines off-topic questions without using any data`, `› validates the question`, `› requires login` · `ai.test.ts › understands the example questions`, `› answers with the facts it was given, and only those`, `› says so when nothing matches, instead of inventing` · `ai.test.tsx › asks an example question and shows the grounded answer`, `› sends a typed question and clears the box`

#### US-16 Get an answer even if the AI service fails
**As a** user of any role, **I want** AI Insights to keep working if Claude is unavailable,
**so that** I am never left without an answer.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| All | Should | 1.0 | FR-16, NFR-12 | ✅ |

**Acceptance criteria**
1. **Given** no API key is set, **then** the built-in offline writer answers, and the page says "Offline assistant".
2. **Given** Claude is switched on but fails or refuses, **then** the offline writer answers that question, and the page says the fallback was used.
3. **Given** Claude works, **then** its text is used, written from the same fetched facts.

**Tests:** `ai.test.ts › uses the offline writer by default`, `› falls back to the offline writer, with a warning, when llm has no key`, `› treats a refusal as a failure (so the offline writer can answer)` · `ai.api.test.ts › answers with the offline writer and says so when the LLM fails`, `› uses the LLM text when it works` · `ai.test.tsx › shows the fallback notice when the offline assistant stepped in`

---

### Epic F: Quality for every user

#### US-17 Use the dashboard with a keyboard or screen reader
**As a** user who relies on a keyboard or screen reader, **I want** every page to be accessible,
**so that** I can do my job like anyone else.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| All | Must | 1.0 | NFR-10 | ✅ |

**Acceptance criteria**
1. **Given** the login, alerts and AI Insights pages and the data table, **when** they are scanned with axe, **then** there are 0 accessibility violations.
2. **Given** a status, **then** it is shown with text and not only colour.
3. **Given** a page crashes, **then** a friendly message is shown instead of a blank page.
4. **Given** I open a page, **then** the browser tab title names it.

**Tests:** `a11y.test.tsx › login page`, `› alerts page with an alert`, `› AI Insights page with a summary`, `› data table with sorting and pagination`, `› shows a friendly message instead of a blank page when a page crashes`, `› PageHeader sets the browser tab title` · `components.test.tsx › always shows a text label, not just a colour`

---

### Epic G: Phase 2 (built in v1.5, 18 Dec 2026)

These were agreed out of scope in the [Charter](../deliverables/01-project-charter.md) for the MVP. US-20's region
part was built in v1.4; the rest of both stories was built in v1.5.

*US-18 (PDF report) was built in v1.4 and moved to Epic H.*

#### US-19 Track backorders
**As an** Inventory Planner, **I want** to see orders waiting for stock, **so that** I can
prioritise reorders by customer demand.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Could | 1.5 | FR-14 | ✅ |

**Acceptance criteria**
1. **Given** I open Act → Backorders, **then** I see open customer orders, oldest first, with the units and the value (at selling price) customers are waiting for. Demo data: 64 open orders (1,009 units, ₹10.1 L) and 25 fulfilled.
2. **Given** an open order, **when** the item's available stock at that location covers it, **then** it is fulfilled automatically, oldest first; a newer order never jumps an older one for the same item. This runs every 5 minutes and after each data sync.
3. **Given** I am a Planner or the Ops Head and stock covers an order, **when** I click **Fulfil**, **then** an Outbound movement with reference `BO-<id>` is written, stock goes down, the order is Fulfilled and the activity log records it. If stock is short the server refuses with "409".
4. **Given** I am a Store Manager, **then** I see only my own location's orders, without a Fulfil button, and the server refuses a fulfil with "403".
5. **Given** Home, **then** a "Customers waiting" tile lists the open orders; **given** a product page, **then** it shows how many orders are waiting for it.
6. **Given** the status and product filters, **then** the list follows them, and the summary follows the product filter.

**Tests:** `backorders.api.test.ts › lists every backorder for a Planner, open first, with a summary that matches the database`, `› a Store Manager sees only their own location, and 403 for another`, `› filters by status and validates input`, `› a product filter narrows the summary too, not only the rows`, `› Store Managers may not fulfil (403)`, `› 409 when available stock does not cover the order`, `› ships the order: Outbound movement BO-<id>, stock down, audit row`, `› fulfils covered orders first in, first out, and never lets a newer order jump an older one` · `backorders.test.tsx › lists open orders with a summary; Fulfil only works when stock covers the order`, `› switching to Fulfilled asks the server for fulfilled orders`, `› Store Managers see their orders but no Fulfil button` · The Home tile and the product-page count: checked in the browser (deliverable 06, TC-71)

#### US-20 Filter by region and by a custom date range
**As an** Operations Head, **I want** to filter by region and pick any date range, **so that** I
can compare areas and periods.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Ops Head | Could | 1.4 (region), 1.5 (custom range) | FR-18, FR-19 | ✅ |

**Acceptance criteria**
1. *(v1.4)* **Given** the region filter in the top bar (North / South / East / West / Central), **then** Home, Inventory, KPIs, trends, transfers, purchase orders and analytics follow it, together with the location filter.
2. *(v1.5)* **Given** the Home value trend, **when** I choose Custom and pick from and to dates (up to 180 days back), **then** the chart shows exactly those days; the 30 / 60 / 90-day presets still work.
3. *(v1.5)* **Given** a product page, **then** its charts take a custom range too (up to 90 days back, the length of the history).
4. *(v1.5)* **Given** an invalid range (from after to, a date in the future, or too far back), **then** the picker explains the problem and does not apply it; the API answers "400".
5. *(v1.5)* **Given** a day shown in a custom range, **then** its value is the same as in the "last 90 days" view.

**Tests:** `inventory.api.test.ts › limits rows to locations in that region, and intersects with locationId`, `› a Manager filtering by another region sees nothing; a bad region is a 400` · `dashboard.api.test.ts › ?region= limits KPIs and trends to that region, matching the inventory API` · `layout.test.tsx › filters locations by the chosen region` · `phase2.api.test.ts › trends: from/to returns exactly those days, marked custom`, `› trends: the same day in a custom range and in "last 90 days" has the same value`, `› product movements: custom range within the 90-day history` · `PeriodPicker.test.tsx › accepts a valid range and explains every problem`, `› labels and counts periods`, `› switches presets, then applies a valid custom range and rejects an invalid one`

---

### Epic H: Acting on problems (added in v1.4, 15 Dec 2026)

#### US-18 Export a report as PDF
**As an** Operations Head, **I want** a one-page report I can save as PDF, **so that** I can send
it to leadership.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Ops Head | Could | 1.4 | FR-13, FR-23 | ✅ |

**Acceptance criteria**
1. **Given** the Reports page, **then** it shows the KPIs, the at-risk items, the actions needed and stock ageing for the current scope (location or region).
2. **Given** I click Print / Save as PDF, **then** the browser's print dialog opens with a print-friendly page (no menu).
3. **Given** one block fails to load, **then** the other blocks are still shown.

**Tests:** `reports.test.tsx › shows KPIs, at-risk items, actions and ageing, and prints`, `› keeps the other blocks when one fails`

#### US-21 Know what needs action today
**As an** Inventory Planner, **I want** the first page I see to list what needs doing today,
**so that** I start with the actions, not with the charts.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Must | 1.4 | FR-20, NFR-01 | ✅ |

**Acceptance criteria**
1. **Given** I sign in, **then** Home greets me by first name and shows my scope and how fresh the data is ("Data updated N min ago", amber when older than 24 hours).
2. **Given** Home, **then** a "Needs action today" panel shows the suggested transfers, the reorders to place and the open high-severity alerts, each with a link to the page that acts on it, and an empty state when there is nothing to do.
3. **Given** one of the Home tiles fails to load, **then** the other tiles still work.
4. **Given** any page, **when** I click the logo (sidebar, collapsed sidebar, top bar or mobile drawer), **then** I return to Home.
5. **Given** the menu, **then** it is grouped Overview (Home, Inventory, Alerts, AI Insights) · Act (Transfers, Purchase orders, Reports) · Admin (Import stock, Notifications, Activity log), and I see only the items my role may use. *(v1.5: Backorders joins Act, Data sync joins Admin.)*
6. *(v1.5)* **Given** open backorders, **then** the panel also shows a "Customers waiting" tile (see US-19).

**Tests:** `DashboardPage.test.tsx › greets the user by first name and shows the scope and data freshness`, `› shows what needs action today, with empty states`, `› keeps the other tiles working when one endpoint fails` · `layout.test.tsx › links the logo to Home in the sidebar and the top bar`, `› links the logo to Home when the sidebar is collapsed`, `› closes the mobile drawer when its logo is clicked, and offers the region filter`, `› groups the menu and shows the admin group to Planners`, `› shows how fresh the data is, with a warning when stale` · `status.api.test.ts › reports the latest movement and the later of movement and import` · The "Customers waiting" tile (criterion 6): checked in the browser (deliverable 06, TC-71)

#### US-22 Move stock from surplus to shortage before buying
**As an** Inventory Planner, **I want** the app to suggest moving stock from a location that has
too much to one that is short, and to approve it in one click, **so that** I don't buy stock the
business already owns.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Must | 1.4 | FR-21 | ✅ |

**Acceptance criteria**
1. **Given** an item that is out of stock or low, **then** the Transfers page suggests one move from the best donor (overstocked locations first, then the largest surplus), with a plain-English reason.
2. **Given** a suggestion, **then** the quantity tops the receiver up to its reorder point plus 14 days of its sales, capped at its max stock and at the donor's surplus, in multiples of 5; the same spare units are never promised twice.
3. **Given** the list, **then** out-of-stock receivers come first, then the largest value.
4. **Given** I am a Planner or the Ops Head, **when** I approve (optionally editing the quantity), **then** two Transfer movements with the next TRF- reference are written, both stock levels and alerts update, and the activity log records it, all in one transaction.
5. **Given** a quantity above the source's available stock, the same location twice, or a product not stocked at either location, **then** the server refuses with "400" and nothing changes.
6. **Given** I am a Store Manager, **then** I see only suggestions to or from my store, without an Approve button, and the server refuses a transfer with "403".
7. **Worked example:** Sugar 1kg is out of stock at Lucknow Amausi Warehouse while Mumbai Central Warehouse holds 2,314 (554 above max). The page suggests moving **535 units Mumbai → Lucknow**; after approval the Lucknow alert closes.

**Tests:** `transfers.api.test.ts › covers reorder point + 14 days of sales, capped by maxStock, in packs of 5 from the best donor`, `› never promises the same spare units twice and skips receivers with no donor`, `› sorts Out of Stock first, then by value`, `› returns scoped suggestions in the contract shape, Out of Stock first`, `› Managers only see suggestions to or from their store; another store is 403`, `› filters by region and validates the query`, `› Managers cannot transfer (403)`, `› rejects same location, too much, unknown product and bad bodies (400)`, `› moves stock with two movements, the next TRF reference and an audit row; then back` · `transfers.test.tsx › caps the quantity at the source’s available stock`, `› shows the summary and suggestions, and approves a transfer with an edited quantity`, `› shows Managers the suggestions without an Approve button`, `› shows an empty state when nothing needs moving`

#### US-23 Get draft purchase orders by supplier
**As an** Inventory Planner, **I want** draft orders grouped by supplier for everything at or
below its reorder point, **so that** I can place orders without building a spreadsheet.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Should | 1.4 | FR-22 | ✅ |

**Acceptance criteria**
1. **Given** items at or below their reorder point, **then** the draft lists them by supplier, largest supplier total first, with units and value at cost.
2. **Given** a suggested transfer already covers part of an item's need, **then** the draft orders only the rest (an item fully covered is left out). Example: Sugar 1kg at Lucknow Amausi Warehouse needs 1,055; the transfer brings 535, so the draft orders **520** (FreshFields Foods, ₹19,760).
3. **Given** filters (location, region, category), **then** the draft follows them; a Store Manager sees only their store.
4. **Given** the draft, **when** I click Excel or CSV, **then** I get the same lines with a Supplier column, and the export is recorded in the activity log; I can also print it.

**Tests:** `purchaseOrders.api.test.ts › lists reorder lines minus transfer cover, grouped by supplier, biggest first`, `› filters by category and region`, `› Managers see only their store; another store is 403`, `› downloads Excel and records purchaseOrder.export`, `› downloads CSV with a Supplier column and records the export` · `purchaseOrders.test.tsx › shows totals, one card per supplier and the transfers note`, `› downloads Excel and CSV for the same filters`, `› shows an empty state when nothing needs ordering`

#### US-24 Import a stock file safely
**As an** Inventory Planner, **I want** to upload a stock count from CSV or Excel and see exactly
what will change before I apply it, **so that** a bad file never corrupts the stock figures.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Should | 1.4 | FR-24 | ✅ |

**Acceptance criteria**
1. **Given** the Import page, **then** I can download a template (`SKU, Location, OnHand, Reserved, ReorderPoint, MaxStock`) and upload only .csv or .xlsx files up to 2 MB.
2. **Given** I upload a file, **then** every row is previewed as update, new, unchanged or error, with a clear message (unknown SKU, unknown location, negative on hand, reserved above on hand, missing reorder point / max stock for a product new to that location).
3. **Given** column names in any case or spacing, and a location written as its full name, its city or the start of its name, **then** they are still matched.
4. **Given** the preview has any error, **then** there is no Apply button, and the server refuses to apply it and saves nothing.
5. **Given** a clean preview, **when** I apply it, **then** all rows are saved in one transaction as Adjustment movements with an IMP- reference, alerts re-sync, and the activity log records the import.
6. **Given** I am a Store Manager, **then** the page is not in my menu and the server answers "403".

**Tests:** `import.api.test.ts › returns the header and two example rows`, `› flags unknown SKU, unknown location, negative OnHand and Reserved above OnHand`, `› matches columns ignoring case/spaces, locations by city or name start; marks new, unchanged and duplicate rows`, `› requires ReorderPoint and MaxStock for a product new to the location`, `› reads Excel files the same way`, `› refuses to apply a file with errors, and saves nothing`, `› applies a clean file: updates stock, writes an Adjustment movement and an audit row`, `› Managers get 403` · `import.test.tsx › accepts only .csv / .xlsx up to 2 MB`, `› previews a file with errors and offers no Apply`, `› applies a clean preview and shows the IMP reference`, `› is not available to Store Managers`

#### US-25 Hear about urgent alerts without opening the app
**As an** Operations Head, **I want** new high-severity alerts sent to my email or our team chat,
**so that** urgent problems reach me even when I am not looking at the app.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Ops Head | Should | 1.4 | FR-25 | ✅ |

**Acceptance criteria**
1. **Given** the alert check creates new alerts at or above the minimum severity (default High), **then** one digest is sent by email (if `SMTP_URL` is set) and/or to the chat webhook (if `ALERT_WEBHOOK_URL` is set); with neither, it is kept in the in-app outbox.
2. **Given** no new alert reaches the minimum severity, **then** nothing is sent.
3. **Given** a send fails, **then** it is recorded as Failed with the error, the alert job carries on, and the webhook address is never shown.
4. **Given** the Notifications page, **then** I see which channels are set up (without secrets), the history, and a "Send test" button (recorded in the activity log).
5. **Given** I am a Store Manager, **then** the page is not in my menu and the server answers "403".

**Known gap:** criterion 1 holds for the 5-minute alert check only. An alert raised straight after a
transfer, an import, a sync run, a backorder fulfilment or a forecast apply is never sent
([NFR §13](05-NFR.md#13-open-items), item 12).

**Tests:** `notifications.api.test.ts › Managers get 403 everywhere`, `› shows the settings without secrets`, `› sends a test message (outbox when nothing is set up), lists it and audits it`, `› sends nothing when no new alert reaches the minimum severity`, `› sends ONE digest for several alerts; a failing webhook is recorded, not thrown, and its URL stays secret` · `notifications.test.tsx › shows channels, history, and sends a test`, `› is not available to Store Managers`

#### US-26 See who did what, and when
**As an** Operations Head, **I want** a log of sign-ins, alert actions, transfers, imports, exports
and notifications, **so that** I can answer "who changed this?" without asking around.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Ops Head | Should | 1.4 | FR-26, NFR-09 | ✅ |

**Acceptance criteria**
1. **Given** someone signs in, acknowledges or resolves an alert, approves a transfer, imports a file, exports a list or sends a notification, **then** one readable row is added with who, their role, what and when.
2. **Given** a change that is rejected, **then** no row is written.
3. **Given** the Activity log page, **then** I can page through the entries and filter by action.
4. **Given** I am a Store Manager, **then** the page is not in my menu and the server answers "403".

**Tests:** `audit.api.test.ts › Managers get 403`, `› returns a page in the contract shape and validates the query`, `› acknowledge and resolve each write one readable row`, `› a rejected change writes no row` · `activity.test.tsx › lists entries and filters by action`, `› is not available to Store Managers`

#### US-27 See how much cash is tied up in slow stock
**As an** Operations Head, **I want** to see stock grouped by how long it will last, and the value
of slow stock, **so that** I can free up cash.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Ops Head | Should | 1.4 | FR-27 | ✅ |

**Acceptance criteria**
1. **Given** Home, **then** Stock ageing shows the value of in-stock items in six groups (0–7, 8–30, 31–60, 61–90, over 90 days of cover, no sales in 30 days), covering every in-stock item.
2. **Given** the panel, **then** it shows days of inventory (DIO = stock value ÷ average daily cost of goods sold over 30 days) and the value tied up in slow stock (over 90 days of cover or no sales in 30 days), with the top slow movers. Today: DIO 19.9 days, ₹73,26,131 tied up (13.8% of stock value).
3. **Given** a region or a Store Manager's scope, **then** the figures cover that scope only.

**Tests:** `analytics.api.test.ts › puts cover into the right bucket`, `› DIO = stock value ÷ average daily cost of goods sold`, `› returns DIO, six buckets covering every in-stock item, and slow movers`, `› applies region and Manager scope` · `DashboardPage.test.tsx › shows stock ageing callouts and the region summary`

#### US-28 Compare regions
**As an** Operations Head, **I want** stock value and health per region, **so that** I can see
which part of the country needs attention.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Ops Head | Could | 1.4 | FR-28, FR-18 | ✅ |

**Acceptance criteria**
1. **Given** Home, **then** the Regions summary lists the five regions by value, with their share and stock health, and the totals add up to the inventory totals.
2. **Given** I click a region, **then** the whole app is filtered to it.
3. **Given** I am a Store Manager, **then** I see only my own region and location.

**Tests:** `analytics.api.test.ts › lists the five regions by value, adding up to the inventory totals`, `› shows a Manager only their own region and location` · `DashboardPage.test.tsx › shows stock ageing callouts and the region summary`

---

### Epic I: Live data and forecasting (added in v1.5, 18 Dec 2026)

#### US-29 Get stock movements from the ERP / WMS automatically
**As an** Inventory Planner, **I want** stock movements loaded from the ERP / warehouse system on a
schedule, with bad rows set aside and explained, **so that** the dashboard stays current without
uploading files.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Could | 1.5 | FR-29, FR-30, NFR-02 | ✅ (real ERP not yet connected) |

**Acceptance criteria**
1. **Given** `SYNC_SOURCE` is `simulated` or `http`, **then** a sync runs at start-up and every `SYNC_INTERVAL_MINUTES` (default 15); with `off` (the default) nothing runs and the demo figures never move.
2. **Given** a batch of rows, **then** every row is checked (shape, known SKU and location, the location stocks the product, sign matches the type, not in the future, stock never below zero); good rows are loaded in one transaction with stock, alerts and backorders, and each bad row is kept with the reason and the row as sent.
3. **Given** the same rows again, **then** rows whose reference was already loaded are skipped, so nothing is loaded twice.
4. **Given** the ERP fails, **then** the run is marked Failed with the error and the next run continues from the last good cursor. HTTP calls retry 3 times (1, 2, 4 s, or what `Retry-After` says) and give up at once on a 4xx other than 429.
5. **Given** I am a Planner or the Ops Head, **when** I open Admin → Data sync, **then** I see the source, schedule, last success, run history and rejected rows, and can press **Sync now** (disabled while the sync is off; the server answers "409"). Each run is in the activity log.
6. **Given** I am a Store Manager, **then** the page is not in my menu and the server answers "403".

**Tests:** `sync.api.test.ts › loads valid rows, rejects bad ones with a reason, and logs the run`, `› is idempotent: running the same rows again loads nothing new`, `› records a failed run with the error, and the next run continues from the last good cursor`, `› the simulated ERP feed sends valid rows plus two bad ones`, `› retries 503 / 429 with back-off (honouring Retry-After), then reads rows and cursor`, `› gives up on a 401 without retrying`, `› retry delays: Retry-After wins, otherwise 1s, 2s, 4s`, `› Planner sees the run history and rejected rows; a Store Manager gets 403`, `› POST /sync/run is refused (409) while the sync is switched off` · `sync.test.tsx › shows the source, run history and rejected rows, and runs a sync on demand`, `› Sync now is disabled while the sync is switched off`, `› is not available to Store Managers`

#### US-30 Know when the numbers may be out of date
**As a** user, **I want** a clear warning when the data hasn't been refreshed from the source for a
while, **so that** I don't act on old numbers without knowing.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| All | Could | 1.5 | FR-31, NFR-02 | ✅ |

**Acceptance criteria**
1. **Given** the sync is on and its last success is older than `SYNC_STALE_AFTER_MINUTES` (default 30), **then** every page shows an amber banner with the time of the last sync.
2. **Given** I am a Planner or the Ops Head, **then** the banner links to the Data sync page ("Check the data sync"); a Store Manager gets the warning without the link.
3. **Given** the sync is up to date, or switched off, **then** no banner is shown.

**Tests:** `sync.api.test.ts › freshness reports the last successful sync; no banner while the sync is off` · `sync.test.tsx › warns on every page when the sync is behind, with a link for Planners`, `› Store Managers get the warning without the admin link`, `› stays hidden when the sync is up to date or switched off` · checked in the browser with a 2-minute threshold

#### US-31 Set reorder points from expected demand
**As an** Inventory Planner, **I want** a demand forecast and suggested reorder point and max stock
per location, **so that** stock levels follow what actually sells instead of old guesses.

| Role | Priority | Release | Requirements | Status |
|---|---|---|---|---|
| Planner | Could | 1.5 | FR-32 | ✅ |

**Acceptance criteria**
1. **Given** a product page, **then** a chart shows the last 28 days of actual sales and the next 28 days of forecast (weekday-seasonal moving average).
2. **Given** each location that stocks the product, **then** a "Suggested stock levels" table shows the current and suggested reorder point and max stock: reorder point = lead-time demand + 1.65 × σ × √(lead time) (95% service level; 7 days for a warehouse, 3 for a store); max stock = reorder point + 14 days of demand, rounded up to packs of 5. A location with no sales in 28 days gets no suggestion.
3. **Given** I am a Planner or the Ops Head, **when** I press **Apply**, **then** the suggested levels are saved for that location, its alerts are re-checked and the activity log records the before and after. Nothing changes until Apply.
4. **Given** I am a Store Manager, **then** I see the forecast for my location only, and the server refuses Apply with "403".

**Tests:** `forecast.test.ts › learns the level and the weekday pattern, with no error on a perfect pattern`, `› suggests reorder point = lead-time demand + safety stock, and max = ROP + 14 days, in packs of 5`, `› returns no suggestion when nothing sold`, `› forecasts every location carrying the product: 28 days of actuals then 28 days ahead`, `› a Store Manager gets only their location; unknown product is 404`, `› Store Managers get 403; a Planner sets the suggested levels, logged in the activity log` · Apply checked in the browser

---

## 6. Backlog: stories not built yet

These stories turn the items the [PRD](01-PRD.md) lists as out of scope (§5.2) into user stories, with
three more from the [risk log](../deliverables/05-weekly-status-and-risk-log.md) and the
[NFR document](05-NFR.md). None is built. Their acceptance criteria are drafts, and their priority is for
the product owner to agree. They follow the order of the roadmap (PRD §10.2, from
[deliverable 09 §8](../deliverables/09-final-report-and-deck.md#8-phase-2-roadmap)); the stories the
roadmap doesn't rank come last.

| ID | Story | Role | Source | Roadmap priority |
|---|---|---|---|---|
| BL-01 | Load stock from the real ERP / WMS | Planner | PRD §5.2; risks R-01, R-02, R-06 | 1 |
| BL-02 | Use real supplier lead times in the forecast | Planner | PRD §5.2; risk R-18 | 4 |
| BL-03 | Allow for the time of year in the forecast | Planner | PRD §5.2; decision D-23 | 4 |
| BL-04 | Measure inventory accuracy from physical counts | Ops Head | PRD §5.2; KPI dictionary (SRS §5) | 5 |
| BL-05 | Track real customer orders as backorders | Planner | PRD §5.2 | 5 |
| BL-06 | Send purchase orders to suppliers | Planner | PRD §5.2; FR-22 | 6 |
| BL-07 | Get urgent alerts by SMS or WhatsApp | Ops Head | PRD §5.2; FR-25 | 6 |
| BL-08 | Ask the AI assistant in my own words, in a longer conversation | Planner | PRD §5.2; AI_FEATURE.md §7 | 7 |
| BL-09 | Tell support when the data sync fails | Ops Head | Risk R-07; NFR-23 (proposed) | — |
| BL-10 | Limit failed sign-in attempts | All | NFR-16 (proposed) | — |
| BL-11 | Sign in with a company account | All | PRD §5.2; Charter §3 | — |
| BL-12 | Manage user accounts in the app | Ops Head | PRD §5.2 and §14; Charter §3 | — |
| BL-13 | Compare with exact past figures | Ops Head | Risk R-05 | — |

**Not user stories.** Some open work is not a story: a company server and domain to go live, Finance
sign-off of the KPI formulas, live Claude answers (an API key and a budget), and a shared AI rate limiter
before the app runs on more than one server. The PRD tracks the first three (§5.2, §10.2 and §14);
[deliverable 09](../deliverables/09-final-report-and-deck.md#7-known-limitations) lists all four (§7 and
§8).

### The backlog stories

#### BL-01 Load stock from the real ERP / WMS
**As an** Inventory Planner, **I want** the data sync connected to the company's real ERP / WMS, **so
that** the dashboard shows real, current stock instead of demo data.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Planner | To be agreed | — | PRD §5.2; roadmap priority 1; risks R-01, R-02, R-06; builds on FR-29 and US-29 | ⏭ |

**Today:** the sync is built and off by default. It has been tested only against a simulated feed and a
fake HTTP endpoint (US-29).

**Draft acceptance criteria**
1. **Given** a test environment of the real ERP, **when** the sync runs with `SYNC_SOURCE=http`, **then** good rows are loaded and bad rows are kept with the reason, by the same checks as today (SRS §6, rule 9).
2. **Given** the ERP's row format, SKU codes and location names, **then** they are confirmed against the app's; where they differ, a SKU and location mapping translates them (R-02).
3. **Given** a sync has run, **then** the dashboard figures reconcile with the ERP's own at 0% variance (Charter objective O3), checked the way deliverable 06 §3 checks the demo data.
4. **Given** the ERP's rate limits, **then** the sync stays within them (R-06).

**To agree:** the feed, its row format and the test environment (PRD §14, question 2).

#### BL-02 Use real supplier lead times in the forecast
**As an** Inventory Planner, **I want** suggested stock levels to use each supplier's real lead time,
**so that** reorder points suit slow and fast suppliers.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Planner | To be agreed | — | PRD §5.2; roadmap priority 4; risk R-18; builds on FR-32 and US-31 | ⏭ |

**Today:** lead times are fixed at 7 days for a warehouse and 3 days for a store (SRS §6, rule 10).

**Draft acceptance criteria**
1. **Given** a lead time is recorded for a supplier, **when** the forecast suggests levels for that supplier's products, **then** it uses that lead time instead of the fixed 7 or 3 days.
2. **Given** no lead time is recorded for a supplier, **then** the fixed lead times still apply, and the page says which lead time was used.
3. **Given** a lead time changes, **then** no stock level changes until a Planner or the Ops Head presses **Apply**, as today.

**To agree:** where lead times come from and who keeps them up to date (PRD §14, question 6; the risk log
names the Planner and Purchasing as owners).

#### BL-03 Allow for the time of year in the forecast
**As an** Inventory Planner, **I want** the forecast to allow for the time of year, **so that** suggested
stock levels follow seasonal demand.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Planner | To be agreed | — | PRD §5.2; roadmap priority 4; decision D-23; builds on FR-32 and US-31 | ⏭ |

**Today:** the forecast is a weekday-seasonal moving average: the level comes from the last 28 days and
the weekday pattern from 90 days. The demo data has 90 days of history, so there is no yearly pattern to
learn from yet.

**Draft acceptance criteria**
1. **Given** at least a year of sales history for an item, **then** its forecast includes the yearly pattern as well as the weekday pattern.
2. **Given** less than a year of history, **then** the forecast works as today.
3. **Given** new suggested levels, **then** nothing changes until a Planner or the Ops Head presses **Apply**, as today.

**To agree:** the method. Decision D-23 says to revisit it once a year of history exists.

#### BL-04 Measure inventory accuracy from physical counts
**As an** Operations Head, **I want** an Inventory Accuracy KPI based on physical stock counts, **so
that** I know how far the system's figures match what is on the shelves.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Ops Head | To be agreed | — | PRD §5.2; roadmap priority 5; KPI dictionary (SRS §5) | ⏭ |

**Today:** there are no physical-count records. The KPI is defined in the KPI dictionary but not shown.

**Draft acceptance criteria**
1. **Given** a physical count of an item at a location is recorded, **then** it is stored with the system quantity at that moment.
2. **Given** counts exist, **then** Inventory Accuracy = items whose system quantity equals the counted quantity ÷ items counted × 100, shown against the target of ≥ 98% (KPI dictionary).
3. **Given** a count differs from the system quantity, **then** the difference is listed for review.
4. **Given** I am a Store Manager, **then** I see counts for my own location only, as on every other page.

**To agree:** who counts and how often (cycle counts), and how a difference is corrected.

#### BL-05 Track real customer orders as backorders
**As an** Inventory Planner, **I want** real customer orders that are waiting for stock to appear as
backorders, **so that** I prioritise reorders by real demand.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Planner | To be agreed | — | PRD §5.2; roadmap priority 5; builds on FR-14 and US-19 | ⏭ |

**Today:** the backorders come from the demo data (64 open, 25 fulfilled).

**Draft acceptance criteria**
1. **Given** a customer order that available stock cannot cover, **when** it is loaded from the order system, **then** it appears on Act → Backorders with its customer reference, units and value at selling price.
2. **Given** the same order is loaded again, **then** it appears only once.
3. **Given** stock covers an order, **then** it is fulfilled first in, first out, as today (SRS §6, rule 8).

**To agree:** where the orders come from (the ERP, the order system or a file) and how often they are
loaded.

#### BL-06 Send purchase orders to suppliers
**As an** Inventory Planner, **I want** to send an approved purchase-order draft to the supplier or the
ERP, **so that** I don't type the order again.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Planner | To be agreed | — | PRD §5.2; roadmap priority 6; builds on FR-22 and US-23 | ⏭ |

**Today:** the Purchase orders page makes drafts only; nothing is sent to suppliers.

**Draft acceptance criteria**
1. **Given** a draft, **when** a Planner or the Ops Head approves it, **then** it is sent to the supplier or the ERP and marked as sent.
2. **Given** a sent order, **then** the activity log records it, and the next draft doesn't order the same units again.
3. **Given** I am a Store Manager, **then** I cannot send orders, and the server answers "403".

**To agree:** how orders are sent (email, a supplier portal or the ERP) and who approves them.

#### BL-07 Get urgent alerts by SMS or WhatsApp
**As an** Operations Head, **I want** urgent alerts by SMS or WhatsApp, **so that** they reach my phone
when I am away from email and chat.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Ops Head | To be agreed | — | PRD §5.2; roadmap priority 6; builds on FR-25 and US-25 | ⏭ |

**Today:** alerts go by email (SMTP) or a chat webhook, or stay in the in-app outbox (US-25).

**Draft acceptance criteria**
1. **Given** an SMS or WhatsApp channel is set up, **when** new alerts at or above the minimum severity are raised, **then** one digest is sent to it, as for email and the chat webhook.
2. **Given** a send fails, **then** it is recorded as Failed and the alert job carries on.
3. **Given** the Notifications page, **then** it shows the channel as set up, without its secrets, and can send a test message.

**To agree:** the SMS or WhatsApp provider, and who receives the messages.

#### BL-08 Ask the AI assistant in my own words, in a longer conversation
**As an** Inventory Planner, **I want** the AI assistant to understand unusual phrasing and to remember
more than my last question, **so that** I can ask in my own words and build on earlier answers.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Planner | To be agreed | — | PRD §5.2; roadmap priority 7; [AI_FEATURE.md](../AI_FEATURE.md) §7 (limitations 1 and 2); builds on FR-16 and US-15 | ⏭ |

**Today:** keyword rules work out what a question is about, and unusual phrasing falls back to an
overview. A follow-up ("and in Pune?") already keeps the context of the previous question (since 1.1);
older messages in the chat are not used.

**Draft acceptance criteria**
1. **Given** unusual phrasing (for example "what's gathering dust?"), **then** the LLM picks the intent from the fixed list, and the server still decides which data to fetch.
2. **Given** a follow-up that refers to an answer before the last one, **then** that earlier context is used.
3. **Given** any answer, **then** it still shows the data used and the "review before acting" notice.
4. **Given** there is no API key, or the LLM fails, **then** the offline assistant still answers, as today.

**To agree:** how many earlier messages to keep. Switching on live Claude is a separate decision (PRD §14,
question 5).

#### BL-09 Tell support when the data sync fails
**As an** Operations Head, **I want** support told automatically when the data sync fails or falls
behind, **so that** it is fixed before people act on old numbers.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Ops Head | To be agreed | — | Risk R-07 (still open); NFR-23 monitoring (proposed); builds on FR-25, FR-29 and FR-31 | ⏭ |

**Today:** a failed run is recorded on the Data sync page, and every page shows an amber banner once the
last success is older than `SYNC_STALE_AFTER_MINUTES` (30 minutes by default). Nobody is sent a message.

**Draft acceptance criteria**
1. **Given** a sync run fails, or the last success is older than `SYNC_STALE_AFTER_MINUTES`, **then** support gets a message through the notification channels (email or chat webhook).
2. **Given** the problem continues, **then** support is not sent a new message for every run.
3. **Given** the sync is switched off, **then** no message is sent.

**To agree:** who support is, and how often to repeat the message.

#### BL-10 Limit failed sign-in attempts
**As a** user of any role, **I want** repeated wrong passwords for my account to be slowed down, **so
that** nobody can guess my password by trying again and again.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| All | To be agreed | — | NFR-16 password guessing (proposed); builds on FR-01, NFR-05 and US-01 | ⏭ |

**Today:** sign-in attempts are not limited. Only the AI routes have a rate limit (20 requests a minute
per user, NFR-08). Every failed sign-in gets the same message, and failed attempts are not recorded
(US-01).

**Draft acceptance criteria**
1. **Given** too many failed sign-ins for one account, or from one network address, within a short time, **then** further attempts are refused for a while with "429 Too Many Requests" and a `Retry-After` header, as the AI limit does.
2. **Given** an attempt is refused for this reason, **then** the message doesn't reveal whether the email has an account.
3. **Given** the waiting time has passed, **then** the right password works again.
4. **Given** an account reaches the limit, **then** the server logs it, so support can see repeated attempts.

**To agree:** the limits: how many attempts, in what time window, and how long to wait. NFR-16 proposes
counting both per account and per network address.

#### BL-11 Sign in with a company account
**As a** user of any role, **I want** to sign in with my company account (single sign-on), **so that** I
don't need a separate password for the dashboard.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| All | To be agreed | — | PRD §5.2; Charter §3 | ⏭ |

**Today:** users sign in with email and password; the session is an httpOnly cookie that expires after 8
hours (US-01).

**Draft acceptance criteria**
1. **Given** single sign-on is set up, **when** I sign in with my company account, **then** I reach Home with my role and, for a Store Manager, my location.
2. **Given** my company account is disabled, **then** I can no longer sign in.
3. **Given** any request, **then** the role and location rules (§2) still apply on the server.

**To agree:** the identity provider, and how its users map to the three roles and the 18 locations.

#### BL-12 Manage user accounts in the app
**As an** Operations Head, **I want** to add, change and remove user accounts in the app, **so that**
accounts don't depend on the demo data.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Ops Head | To be agreed | — | PRD §5.2 and §14 (question 8); Charter §3 | ⏭ |

**Today:** the seed creates the 20 users, and there is no screen for accounts.

**Draft acceptance criteria**
1. **Given** I may manage users, **then** I can add a user with a role and, for a Store Manager, one location.
2. **Given** a Store Manager, **then** they are tied to exactly one location, as today (decision D-21).
3. **Given** any change to an account, **then** the activity log records it.
4. **Given** a removed account, **then** it can no longer sign in.

**To agree:** which role manages accounts, and how this fits with single sign-on (BL-11).

#### BL-13 Compare with exact past figures
**As an** Operations Head, **I want** the "vs 30 days ago" figures to use the real figures of that day,
**so that** the comparisons are exact.

| Role | Priority | Release | Source | Status |
|---|---|---|---|---|
| Ops Head | To be agreed | — | Risk R-05 (accepted; daily snapshots proposed for Phase 2); [AI_FEATURE.md](../AI_FEATURE.md) §7 (limitation 5) | ⏭ |

**Today:** past figures are rebuilt from the stock movements. Reserved quantities are not stored
historically, so the "30 days ago" comparisons assume today's reservations.

**Draft acceptance criteria**
1. **Given** a daily snapshot of stock, including reserved quantities, **then** the "30 days ago" KPI values come from the snapshot.
2. **Given** a date before snapshots began, **then** the figures are rebuilt as today, and the page says they are approximate.

**To agree:** how long to keep the snapshots.

---

## 7. Traceability: requirement → stories → tests

Every functional requirement in the SRS, the stories that deliver it and the test files that check it.
Each story in §5 lists the test names. Server test files are in `server/tests/`, client test files in
`client/src/`.

| Requirement | Stories | Test files (server · client) | Status |
|---|---|---|---|
| FR-01 Sign in, 8 h sessions, cookie session and sign-out | US-01 | `auth.api.test.ts` · `LoginPage.test.tsx`, `auth.test.tsx` | ✅ |
| FR-02 Multi-location stock tracking | US-09 | `stockRules.test.ts` · `components.test.tsx` | ✅ |
| FR-03 Stock status per item | US-09 | `stockRules.test.ts` · `components.test.tsx` | ✅ |
| FR-04 KPI cards on Home | US-03 | `phase2.api.test.ts`, `dashboard.api.test.ts` · `DashboardPage.test.tsx`, `components.test.tsx` | ✅ |
| FR-05 Charts | US-04 | `dashboard.api.test.ts` · `DashboardPage.test.tsx` | ✅ |
| FR-06 Top 5 at-risk items | US-05 | `dashboard.api.test.ts`, `calculations.test.ts` · `DashboardPage.test.tsx` | ✅ |
| FR-07 SKU search | US-06 | `inventory.api.test.ts` | ✅ |
| FR-08 Filter, sort, paginate | US-07 | `inventory.api.test.ts` · `components.test.tsx` | ✅ |
| FR-09 Product drill-down | US-08 | `products.api.test.ts`, `calculations.test.ts`; reconciliation (deliverable 06 §3.3) | ✅ |
| FR-10 Automatic alerts | US-10 | `stockRules.test.ts` · `alerts.test.tsx` | ✅ |
| FR-11 Acknowledge and resolve alerts | US-11, US-12 | `alerts.api.test.ts`, `stockRules.test.ts` · `alerts.test.tsx` | ✅ |
| FR-12 CSV and Excel export | US-13 | `inventory.api.test.ts`, `calculations.test.ts` | ✅ |
| FR-13 PDF export | US-18 | `reports.test.tsx` | ✅ |
| FR-14 Backorders | US-19 | `backorders.api.test.ts` · `backorders.test.tsx`; browser (TC-71) | ✅ |
| FR-15 AI daily summary | US-14 | `ai.api.test.ts` · `ai.test.tsx` | ✅ |
| FR-16 AI questions answered from system data | US-15, US-16 | `ai.api.test.ts`, `ai.test.ts` · `ai.test.tsx` | ✅ |
| FR-17 "Review before acting" label | US-14, US-15 | `ai.api.test.ts` · `ai.test.tsx` | ✅ |
| FR-18 Region filter | US-20, US-28 | `inventory.api.test.ts`, `dashboard.api.test.ts`, `analytics.api.test.ts` · `layout.test.tsx` | ✅ |
| FR-19 Custom date range | US-20 | `phase2.api.test.ts` · `PeriodPicker.test.tsx` | ✅ |
| FR-20 Home and "Needs action today" | US-21 | `status.api.test.ts` · `DashboardPage.test.tsx`, `layout.test.tsx` | ✅ |
| FR-21 Transfer suggestions | US-22 | `transfers.api.test.ts` · `transfers.test.tsx` | ✅ |
| FR-22 Purchase-order drafts | US-23 | `purchaseOrders.api.test.ts` · `purchaseOrders.test.tsx` | ✅ |
| FR-23 Reports: Print / Save as PDF | US-18 | `reports.test.tsx` | ✅ |
| FR-24 Import stock | US-24 | `import.api.test.ts` · `import.test.tsx` | ✅ |
| FR-25 Notifications | US-25 | `notifications.api.test.ts` · `notifications.test.tsx` | ✅ |
| FR-26 Activity log | US-26 | `audit.api.test.ts` · `activity.test.tsx` | ✅ |
| FR-27 Stock ageing | US-27 | `analytics.api.test.ts` · `DashboardPage.test.tsx` | ✅ |
| FR-28 Regions summary | US-28 | `analytics.api.test.ts` · `DashboardPage.test.tsx` | ✅ |
| FR-29 ERP / WMS data sync | US-29 | `sync.api.test.ts` | ✅ (real ERP not yet connected) |
| FR-30 Data sync page | US-29 | `sync.api.test.ts` · `sync.test.tsx` | ✅ |
| FR-31 Stale-data banner | US-30 | `sync.api.test.ts` · `sync.test.tsx`; browser | ✅ |
| FR-32 Demand forecast and Apply | US-31 | `forecast.test.ts`; browser (Apply) | ✅ |
| FR-33 Health check | — | `app.test.ts`, `phase2.api.test.ts`, `openapi.contract.test.ts` | ✅ |
| FR-34 Production setup | — | The 262 server tests on PostgreSQL 16.6; the Docker stack run by hand (deliverable 06, TC-78) | ✅ (test machine; no company server yet) |
| Access matrix (SRS §2) | US-02, US-11, US-12 | `auth.api.test.ts`, `seedData.test.ts`, `inventory.api.test.ts`, `calculations.test.ts`, `app.test.ts` and the 403 tests of every action · `layout.test.tsx` | ✅ |
| Stockout rate KPI (SRS §5) | US-03 | `phase2.api.test.ts` | ✅ |

FR-33 and FR-34 have no user story: they serve the people who run the system, and
[DEPLOYMENT.md](../DEPLOYMENT.md) describes them.

**Non-functional requirements.** The SRS's 13 NFRs and the stories whose criteria check them. The
[NFR document](05-NFR.md) gives the measure and the result for each.

| NFR | Stories | How it is checked |
|---|---|---|
| NFR-01 Data freshness | US-21, US-30 | `status.api.test.ts`, `sync.api.test.ts` · `layout.test.tsx`, `sync.test.tsx` |
| NFR-02 Data refresh from the source | US-29, US-30 | `sync.api.test.ts` · `sync.test.tsx`; not yet run against the real ERP |
| NFR-03 First load | — | Measured: main bundle 86 kB compressed |
| NFR-04 API speed | — | Measured (median of 7 runs) |
| NFR-05 Authentication | US-01 | `auth.api.test.ts` · `auth.test.tsx` |
| NFR-06 Authorisation | US-02, and the refusal criteria in US-08, US-11, US-12, US-14, US-19, US-22, US-23, US-24, US-25, US-26, US-29, US-31 | The 403 and 404 tests listed with those stories |
| NFR-07 Input validation | US-04, US-07, US-15, US-20, US-22 | The 400 and validation tests listed with those stories |
| NFR-08 AI rate limit | — | 20 requests a minute per user; see the NFR document |
| NFR-09 Audit logging | US-26, and the activity-log criteria in US-01, US-10, US-13, US-19, US-22, US-23, US-24, US-25, US-29, US-31 | `audit.api.test.ts`, and the audit checks in the action tests |
| NFR-10 Accessibility | US-17 | `a11y.test.tsx`, and axe in each new page's test |
| NFR-11 Responsiveness | — | Checked by hand at 1440, 1100, 768 and 375 px |
| NFR-12 AI reliability | US-16 | `ai.test.ts`, `ai.api.test.ts` · `ai.test.tsx` |
| NFR-13 Maintainability | — | 368 automated tests; strict TypeScript |

The NFR document also proposes NFR-14 to NFR-27, which are not yet agreed. Two backlog stories would
deliver parts of them: BL-09 (NFR-23, monitoring) and BL-10 (NFR-16, password guessing).

**Result (1.5.0):** all 31 stories are built and tested; the 13 backlog stories are not built. Each story
in §5 lists the tests that check it, and the checks done by hand in the browser are marked; deliverable 06
records them as test cases. US-29 is tested against a simulated feed and a fake HTTP endpoint only: the
real ERP is not connected yet (risk R-01).

---

## 8. Definition of Ready and Definition of Done

**Definition of Ready.** A story can go into a release when:
1. It is written as *As a / I want / so that*, for one of the three roles (§2).
2. Its acceptance criteria are numbered *Given / When / Then* checks that a test can prove.
3. It names the requirement it delivers (FR-xx or NFR-xx); a new requirement is added to the SRS first.
4. It says who may see the data and who may act, following the access rules (§2).
5. Any new KPI formula or business rule is written in the SRS (§5 or §6) and sent to Finance or Operations to confirm.
6. Anything it needs from outside the project is named and available: for example an ERP test environment, an SMTP account or an API key.
7. The product owner (Meera) has agreed its priority.

**Definition of Done.** A story is done when:
1. Every acceptance criterion is checked by an automated test (an API test in `server/tests/`, a client test in `client/src/`). A criterion a test cannot reach is checked by hand in the browser, marked as such in the story and recorded as a test case in deliverable 06.
2. `npm test` passes for the server and the client, `npm run typecheck` is clean (strict TypeScript) and `npm run build` succeeds.
3. The server enforces the role and location rules (`resolveLocationScope`, `assertMayAct`), and a test checks the refused case: `403`, or `404` for a single record outside the user's location. The screens hide what a role cannot use.
4. Every new page's test runs axe: 0 accessibility violations (WCAG 2.2 AA).
5. Input is validated with Zod, and errors use the standard shape `{ error: { code, message } }`.
6. Every action that changes data writes one row to the activity log; a refused change writes none.
7. New endpoints are documented in `docs/openapi.json` and [API.md](../API.md); the contract test (`openapi.contract.test.ts`) fails if a route is missing. New settings are documented in `server/.env.example`, and in `deploy/.env.production.example` for Docker.
8. New reads stay within the response times in NFR-04 (inventory list under 200 ms, KPIs under 1.5 s, measured locally).
9. The documents are updated: the SRS, this document and deliverable 02a, the test plan (deliverable 06) and [TEST_REPORT.md](../TEST_REPORT.md), the user manual (deliverable 08), [API.md](../API.md) and the [CHANGELOG](../../CHANGELOG.md). The decks in `docs/ppt-docs/` are updated when the features or figures they show change.
10. If the demo data changes, it is reseeded, the reconciliation is run again (deliverable 06 §3.3) and the figures the documents quote are updated.
11. The product owner accepts it.

**A release** is ready when the UAT sign-off criteria in
[deliverable 06 §5](../deliverables/06-qa-test-plan-and-reconciliation.md#5-uat-sign-off-criteria) are
met, including each role completing its key tasks unaided in UAT (NFR-27, proposed).

---

## 9. Sign-off

| Name | Role | Stories and backlog agreed | Signature | Date |
|---|---|---|---|---|
| Meera | Product owner | ☐ | | |
| Harish | Mentor | ☐ | | |
| [Name] | Operations | ☐ | | |
| Sandeep Godugu | Author | Submitted | | |
