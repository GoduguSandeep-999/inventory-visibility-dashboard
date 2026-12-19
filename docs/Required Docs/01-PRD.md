# Product Requirements Document (PRD)

| | |
|---|---|
| **Document** | Product Requirements Document (PRD) |
| **System** | Inventory Visibility Dashboard, version 1.5.0 |
| **Author** | Sandeep Godugu |
| **Version / Date** | 1.0 / 18 Dec 2026 |
| **Reviewers** | Mentor: Harish · Product owner: Meera |
| **Status** | Draft for review |

This PRD puts the product's requirements in one place: the problem, who the product is for, what it
must do, how success is measured, what has been delivered and what is still open. It brings together the
[Project Charter](../deliverables/01-project-charter.md), the
[SRS and KPI Dictionary](../deliverables/02-srs-and-kpi-dictionary.md), the [User Stories](02-User-Stories.md),
the [UI spec](../deliverables/04-ui-dashboard-spec.md), the
[risk log](../deliverables/05-weekly-status-and-risk-log.md), the
[final report](../deliverables/09-final-report-and-deck.md) and the [CHANGELOG](../../CHANGELOG.md). It
summarises; those documents keep the detail. If they ever disagree, the SRS is the reference for
requirements and the code for behaviour.

**Status legend:** ✅ built and tested · 🟡 partly built · ⏭ not built (later phase).

---

## 1. Product summary

The Inventory Visibility Dashboard is a secure web application that shows stock across all warehouses
and stores in one place. It flags shortages and overstock automatically, helps people act on them
(stock transfers, purchase-order drafts, backorders), and explains the situation in plain English with a
GenAI assistant that uses only the company's own data.

| | |
|---|---|
| **Users** | Inventory Planner, Store Manager (one per location), Operations Head |
| **Platform** | Web app for desktop, tablet and phone. Runs on a laptop for development, or in Docker with PostgreSQL 16 and HTTPS for production |
| **Data** | Simulated, deterministic demo data: 18 locations (5 warehouses, 13 stores), 180 products, 2,253 stock lines and 90 days of movements (2,14,034). An ERP / WMS sync is built but off by default |
| **Current release** | 1.5.0, 18 Dec 2026 (Phase 2) |
| **State** | All 34 functional requirements built and tested; 368 automated tests pass; 13 of 13 NFRs met. Not yet deployed to a company server or connected to the real ERP |

## 2. Problem

Operations teams cannot see stock across all warehouses and stores in one place. Stock data sits in
separate location-level records and spreadsheets.

| Problem | Consequence | Seen in the demo data |
|---|---|---|
| Stock data scattered across locations | No one sees the full picture; teams quote different numbers | 18 locations, 2,253 stock lines |
| Stockouts discovered late | Lost sales: an item runs out before anyone notices it was low | 120 items out of stock; stockout rate 5.3% |
| Overstock unnoticed | Cash and shelf space tied up; nobody is prompted to stop reordering | 281 overstocked items; ₹73,26,131 (13.8% of stock value) in slow stock |
| Manual reporting | Hours of spreadsheet work; reports are out of date when sent | — |

The demo figures are the same whatever day the demo data is generated (CHANGELOG, 17 Dec 2026).

## 3. Goals and success metrics

### 3.1 Product goals

| # | Goal | Success metric | Target | Result in 1.5.0 |
|---|---|---|---|---|
| O1 | One view of stock across all locations | Locations and SKUs visible in one dashboard | 18 / 18 locations, 180 / 180 SKUs | ✅ Met (demo data) |
| O2 | Detect shortages and overstock automatically | Items whose status triggers an alert, checked against the rules | 100% | ✅ Met, verified by automated tests |
| O3 | Numbers everyone can trust | Dashboard totals vs direct database queries | 0% variance | ✅ 29 / 29 reconciliation checks, 0 variance |
| O4 | Role-appropriate access | Store Managers see only their own location | 0 leaks in tests | ✅ Checked by the server on every request; role tests in 7 test files |
| O5 | Faster reporting | Time to produce a filtered stock report | Under 1 minute | ✅ Excel or CSV export of any filtered view; one-page report to print or save as PDF |
| O6 | Plain-English insight | AI answers cite only real data | Every answer shows the data used | ✅ "Data used" panel on every answer; grounding tests |
| O7 | Usable by everyone | Accessibility and responsiveness | WCAG 2.2 AA: 0 automated violations; desktop, tablet, phone | ✅ axe: 0 violations on every page; checked at 1440, 1100, 768 and 375 px |

### 3.2 Business outcomes to measure after rollout

These need real data and a baseline from Operations. The targets are proposals
([final report §6](../deliverables/09-final-report-and-deck.md#6-impact)).

| Metric | How to measure | Target (proposed) |
|---|---|---|
| Stockout rate | Out-of-stock positions ÷ stocked positions (Home card since 1.5; demo 5.3%) | −30% within 3 months |
| Time to produce a stock report | Before vs after, in minutes | From ~[2 h] to under 5 min |
| Overstock value | Σ value above max stock | −20% within 6 months |
| Time from "Low" to reorder | Alert created → resolved | Under 1 working day |

## 4. Users

### 4.1 Personas

| Persona | Goals | Pain today | Main screens | Demo users |
|---|---|---|---|---|
| **Inventory Planner** | Keep every location in stock without over-ordering | Finds shortages too late; compiles reports by hand | Home ("Needs action today"), Inventory, Product detail with the forecast, Transfers, Backorders, Purchase orders, Import stock, Data sync, Alerts, AI Insights | 1 (Sandeep) |
| **Store Manager** | Know what their own location is about to run out of | Can't see their own stock status at a glance | Home (own location), Alerts (acknowledge), Transfers (moves to or from their location) | 18, one per location (for example Naruto at Bengaluru, Kakashi at Mumbai Central Warehouse) |
| **Operations Head** | See overall health, trends and the cash tied up in stock | No single, trusted set of numbers | Home (KPIs, stock ageing, regions), Reports, Activity log, AI daily summary | 1 (Hinata) |

The demo sign-ins are listed in the [README](../../README.md) under "Demo logins", not on the sign-in page.

Other stakeholders:
- The sponsor ([Manager Name]) approves scope and delivery.
- Finance validates the KPI formulas.
- The inventory planning team and the store managers give requirements and take part in UAT.

### 4.2 What each role may do

| Capability | Planner | Store Manager | Operations Head |
|---|---|---|---|
| See stock, KPIs, alerts and AI answers | All locations | Own location only | All locations |
| Location and region filters | ✅ | Locked to own location; region filter hidden | ✅ |
| Export, reports, purchase-order drafts | ✅ | Own location | ✅ |
| Acknowledge an alert | ✅ | ✅ (own location) | ✅ |
| Resolve an alert | ✅ | ❌ | ✅ |
| Approve a transfer, fulfil a backorder, apply suggested stock levels | ✅ | ❌ | ✅ |
| Admin pages: Import stock, Notifications, Data sync, Activity log | ✅ | ❌ (not in the menu) | ✅ |

Every rule is checked **on the server** for every request; the screen only hides what a role cannot do.
A request outside the role's rights gets `403 FORBIDDEN`. The full matrix is in
[SRS §2](../deliverables/02-srs-and-kpi-dictionary.md#2-role-based-access-control-rbac-matrix).

## 5. Scope

### 5.1 In scope (delivered)

| Feature area | What it gives users | Release | Requirements |
|---|---|---|---|
| Sign-in and roles | Email and password; an 8-hour session in an httpOnly cookie; role and location rules on the server | 1.0 (cookie 1.4) | FR-01, RBAC |
| Home | Data freshness, 7 KPI cards with the change vs 30 days ago, "Needs action today", value trend (30 / 60 / 90 days or custom dates), health by category, stock by location, stock ageing, regions, top 5 at-risk items | 1.0 as the Dashboard; Home 1.4; 7th card and custom dates 1.5 | FR-04, FR-05, FR-06, FR-19, FR-20, FR-27, FR-28 |
| Inventory explorer | Search by name or SKU; filter by location, region, category and status; sort; page through; export to Excel or CSV | 1.0 (region and Excel 1.4) | FR-07, FR-08, FR-12, FR-18 |
| Product detail | Stock at each location, days of cover, suggested reorder quantity, movement history, and a 28-day demand forecast with a suggested reorder point and max stock (**Apply**) | 1.0 (forecast 1.5) | FR-02, FR-03, FR-09, FR-32 |
| Alerts | Low, out-of-stock and overstock alerts raised every 5 minutes; acknowledge and resolve; a 24-hour cooldown after a resolve | 1.0 | FR-10, FR-11 |
| AI Insights | Daily summary and "Ask your inventory", answered from the app's data, with the data used and a "review before acting" label; offline by default, Claude optional | 1.0 | FR-15, FR-16, FR-17 |
| Transfers | Suggested moves from surplus to shortage, with the reason; approve with an editable quantity | 1.4 | FR-21 |
| Purchase orders | Draft orders by supplier, minus what transfers already cover; Excel or CSV, print. Nothing is sent to suppliers | 1.4 | FR-22 |
| Backorders | Customer orders waiting for stock, oldest first; fulfilled automatically when stock covers them, or by hand | 1.5 | FR-14 |
| Reports | One-page stock report for the current scope; print or save as PDF | 1.4 | FR-13, FR-23 |
| Import stock | Upload CSV or Excel, preview every row, apply only with 0 errors, all or nothing | 1.4 | FR-24 |
| Notifications | New alerts at or above a minimum severity, sent as one digest by email or chat webhook, else kept in an in-app outbox | 1.4 | FR-25 |
| Data sync | Stock movements from the ERP / WMS every 15 minutes (off by default); run history, rejected rows with the reason, **Sync now**; an amber banner on every page when the data is out of date | 1.5 | FR-29, FR-30, FR-31 |
| Activity log | Who did what, and when | 1.4 | FR-26 |
| Production setup | PostgreSQL 16; Docker Compose with the app, an HTTPS proxy and nightly backups kept 14 days; a health check | 1.5 | FR-33, FR-34 |

In the demo data, Home's "Needs action today" lists 308 suggested transfers, a ₹99,15,005 purchase-order
draft across 12 suppliers and 158 open high-severity alerts. 64 customer orders (1,009 units, ₹10.1 L at
selling price) are waiting for stock.

### 5.2 Out of scope

| Item | Why not now | Next step |
|---|---|---|
| The real ERP / WMS feed | The sync is built, but there is no access to the real ERP. It is tested only with a simulated feed and a fake HTTP endpoint (R-01) | Test against the real ERP in a test environment and reconcile |
| A company server and domain | None provided yet; the Docker stack has been run end to end on a test machine | Provision a server and follow [DEPLOYMENT.md](../DEPLOYMENT.md) |
| Single sign-on and user administration screens | Needs the company's identity provider; today users come from the seed | Decide how real accounts are managed (§14) |
| Inventory Accuracy KPI | Needs physical stock counts | Record cycle counts |
| Live purchase orders | Drafts only; sending orders needs a supplier or ERP integration | Later phase |
| SMS / WhatsApp alerts | Email and chat webhook are built | Later phase |
| Real customer orders as backorders | Demo backorders come from the seed | Import orders from the order system |
| Supplier lead times and yearly seasonality in the forecast | Lead times are fixed (7 days for a warehouse, 3 for a store), and there are only 90 days of history | Record lead times; add seasonality once a year of history exists |
| Longer AI conversations | A follow-up ("and in Pune?") reuses only the previous question; older messages in the chat are not used | Later phase |

The [User Stories](02-User-Stories.md) turn these items into backlog stories.

## 6. Functional requirements

The full wording, notes and status of each requirement are in
[SRS §3](../deliverables/02-srs-and-kpi-dictionary.md#3-functional-requirements). The acceptance criteria
are in the [User Stories](02-User-Stories.md). The role rules (SRS §2) are covered by US-02.

| ID | Requirement | Release | Stories | Status |
|---|---|---|---|---|
| FR-01 | Sign in with email and password; sessions expire (8 h); sign out | 1.0 | US-01 | ✅ |
| FR-02 | Multi-location stock: on hand, reserved and available per product per location | 1.0 | US-09 | ✅ |
| FR-03 | Stock status per item: Healthy, Low, Out of stock, Overstock | 1.0 | US-09 | ✅ |
| FR-04 | KPI cards, each with the change vs the previous 30 days | 1.0 | US-03 | ✅ |
| FR-05 | Charts: stock value trend, health by category, stock by location | 1.0 | US-04 | ✅ |
| FR-06 | Top 5 at-risk items with quick actions | 1.0 | US-05 | ✅ |
| FR-07 | SKU search by name or code | 1.0 | US-06 | ✅ |
| FR-08 | Filter by location, category and status; sort; paginate | 1.0 | US-07 | ✅ |
| FR-09 | Product drill-down: stock per location, days of cover, suggested reorder, history | 1.0 | US-08 | ✅ |
| FR-10 | Low, out-of-stock and overstock alerts generated automatically | 1.0 | US-10 | ✅ |
| FR-11 | Acknowledge and resolve alerts, with role rules | 1.0 | US-11, US-12 | ✅ |
| FR-12 | CSV and Excel export of the current filtered view | 1.0 (Excel 1.4) | US-13 | ✅ |
| FR-13 | PDF export | 1.4 | US-18 | ✅ |
| FR-14 | Backorder tracking | 1.5 | US-19 | ✅ |
| FR-15 | AI daily summary in plain English | 1.0 | US-14 | ✅ |
| FR-16 | AI questions answered only from system data, showing the data used | 1.0 | US-15, US-16 | ✅ |
| FR-17 | AI output labelled "review before acting" | 1.0 | US-14, US-15 | ✅ |
| FR-18 | Region filter | 1.4 | US-20, US-28 | ✅ |
| FR-19 | Custom date range | 1.5 | US-20 | ✅ |
| FR-20 | Home page with data freshness and "Needs action today" | 1.4 | US-21 | ✅ |
| FR-21 | Transfer suggestions, approved by the Planner or Ops Head | 1.4 | US-22 | ✅ |
| FR-22 | Purchase-order drafts by supplier | 1.4 | US-23 | ✅ |
| FR-23 | Reports: one-page stock report; print or save as PDF | 1.4 | US-18 | ✅ |
| FR-24 | Import stock from CSV or Excel, with a preview | 1.4 | US-24 | ✅ |
| FR-25 | Alert notifications by email, webhook or in-app outbox | 1.4 | US-25 | ✅ (known gap: an alert raised straight after an action, such as a transfer or a sync run, is not sent; [NFR §13](05-NFR.md#13-open-items)) |
| FR-26 | Activity log | 1.4 | US-26 | ✅ |
| FR-27 | Stock ageing, days of inventory and slow stock | 1.4 | US-27 | ✅ |
| FR-28 | Regions summary | 1.4 | US-28 | ✅ |
| FR-29 | ERP / WMS data sync | 1.5 | US-29 | ✅ (real ERP not yet connected; rows past 5,000 in one run are skipped today, to fix first: [NFR §13](05-NFR.md#13-open-items)) |
| FR-30 | Data sync page: run history, rejected rows, Sync now | 1.5 | US-29 | ✅ |
| FR-31 | Stale-data banner | 1.5 | US-30 | ✅ |
| FR-32 | Demand forecast and suggested stock levels | 1.5 | US-31 | ✅ |
| FR-33 | Health check, `GET /api/health` | 1.5 | — | ✅ |
| FR-34 | Production setup: PostgreSQL, HTTPS, nightly backups, one-command start | 1.5 | — | ✅ (not yet on a company server) |

### 6.1 Business rules

The rules the features follow. The full text is in
[SRS §6](../deliverables/02-srs-and-kpi-dictionary.md#6-business-rules).

| # | Rule | Summary |
|---|---|---|
| 1 | Status priority | Out of stock → Low → Overstock → Healthy; the first rule that matches wins |
| 2 | One alert per item | A problem that changes type closes the old alert and opens a new one; a cleared problem is resolved automatically |
| 3 | Cooldown | After a person resolves an alert, the same problem on that item isn't raised again for 24 hours |
| 4 | Money | INR at cost price, in Indian format (₹1,23,456 / ₹5.30 Cr) |
| 5 | Transfers before purchases | Receivers are out-of-stock or low items. Donors have available stock above their reorder point plus 14 days of sales, overstocked donors first. Quantities are multiples of 5 and never more than the donor has available |
| 6 | Purchase-order draft | The suggested reorder quantity minus what a suggested transfer already covers |
| 7 | Import | Any error blocks the whole file |
| 8 | Backorders first in, first out | The oldest open order for an item is fulfilled first; fulfilling writes an Outbound movement (`BO-<id>`) |
| 9 | Sync rows | A bad row is rejected with the reason and never stops the others |
| 10 | Suggested stock levels | Reorder point = demand over the lead time + 1.65 × σ × √(lead time) (95% service level); max stock = reorder point + 14 days of demand, in packs of 5 |

## 7. Non-functional requirements

These are the 13 agreed NFRs, all met in 1.5.0 ([TEST_REPORT](../TEST_REPORT.md)). The
[NFR document](05-NFR.md) gives the measure and evidence for each, and proposes additions such as
availability, backup and recovery, and monitoring.

| ID | Area | Requirement | Result |
|---|---|---|---|
| NFR-01 | Data freshness | Current data on load; manual refresh; "Data updated N min ago" | ✅ |
| NFR-02 | Source refresh | Data synced from the source systems at least every 15 min | ✅ Sync every 15 min, with a stale-data banner after 30; not yet run against the real ERP |
| NFR-03 | First load | The sign-in page loads quickly | ✅ Main bundle 86 kB compressed; pages load on demand |
| NFR-04 | API speed | Inventory list < 200 ms; KPIs < 1.5 s | ✅ 85 ms; 0.22 s |
| NFR-05 | Authentication | Hashed passwords; signed, expiring tokens; generic errors; token not readable by page scripts | ✅ bcrypt; JWT in an httpOnly, SameSite=Strict cookie |
| NFR-06 | Authorisation | Role and location checks on every request | ✅ |
| NFR-07 | Input | All input validated; one error format | ✅ Zod; `{ error: { code, message } }` |
| NFR-08 | AI cost and abuse | Per-user AI rate limit | ✅ 20 requests a minute (no automated test yet) |
| NFR-09 | Audit | Record who did what, and when | ✅ Activity log (the inventory CSV export is not recorded yet) |
| NFR-10 | Accessibility | WCAG 2.2 AA | ✅ axe: 0 violations |
| NFR-11 | Responsiveness | Usable on desktop, tablet and phone | ✅ Checked at 1440, 1100, 768 and 375 px |
| NFR-12 | AI reliability | Works with no AI key; falls back when the LLM fails | ✅ |
| NFR-13 | Maintainability | Typed code, tests, documentation | ✅ Strict TypeScript; 368 tests |

## 8. KPIs

Formulas and data sources are in [SRS §5](../deliverables/02-srs-and-kpi-dictionary.md#5-kpi-dictionary).
**All thresholds are proposals for Finance and Operations to confirm.**

| KPI | Formula (short) | Demo value | Proposed threshold |
|---|---|---|---|
| Total stock value | Σ (on hand × unit cost) | ₹5,29,56,461 | Review if it changes by more than ±20% vs the last period |
| SKUs in stock | Products with stock above 0 | 180 | Review if a SKU reaches 0 at every location |
| Low-stock items | 0 < available ≤ reorder point | 279 | High if available ≤ ½ the reorder point, else Medium |
| Out-of-stock items | Available = 0 | 120 | Always High |
| Overstock items | On hand > max stock | 281 | Medium if above 1.5 × max stock, else Low |
| Stockout rate | Out-of-stock positions ÷ stocked positions | 5.3% (120 ÷ 2,253) | Investigate if above 3% |
| Inventory turnover | Cost of goods sold over 30 days ÷ average stock value, annualised | 17.1× a year | Investigate if below 8× a year |
| Days of inventory (DIO) | Stock value ÷ average daily cost of goods sold over 30 days | 19.9 days | Investigate if above 45 days |
| Value in slow stock | Value of items with more than 90 days of cover or no sales in 30 days | ₹73,26,131 (13.8%) | Review the top slow movers |
| Days of cover (per item) | Available ÷ average daily units sold over 30 days | Per item | 7 days or less = at risk |
| Suggested reorder quantity (per item) | Max stock − available, in packs of 5, when at or below the reorder point | Per item | — |
| Inventory Accuracy | Items where counted = system ÷ items counted | ⏭ No count data | Target ≥ 98% |

## 9. User experience

- **Menu** in three groups ([navigation.ts](../../client/src/components/layout/navigation.ts)):
  - Overview: Home, Inventory, Alerts, AI Insights
  - Act: Transfers, Purchase orders, Backorders, Reports
  - Admin, for the Planner and Ops Head only: Import stock, Notifications, Data sync, Activity log
- **Top bar:** data freshness, search, location filter, region filter and the user menu. The logo always
  returns to Home.
- **Filters are kept in the URL**, so a filtered view can be bookmarked or shared.
- **Design principles** ([UI spec §1](../deliverables/04-ui-dashboard-spec.md#1-design-principles-and-tokens)):
  - calm and data-first
  - colour only carries meaning, and always comes with an icon and a text label
  - Inter font with tabular figures, and 8 px spacing
  - WCAG 2.2 AA
- **Money** is shown in Indian format (₹1,23,456 / ₹5.30 Cr).
- **States:** loading, empty and error states are set out in
  [UI spec §4](../deliverables/04-ui-dashboard-spec.md#4-interactive-states). An amber banner warns when
  the synced data is out of date.
- **Phones:** the menu becomes a drawer; checked at 375 px.

Screen-by-screen layouts are in [UI spec §3](../deliverables/04-ui-dashboard-spec.md#3-screen-by-screen-layout).

## 10. Releases and roadmap

### 10.1 Release history

| Release | Date | Theme | Main contents |
|---|---|---|---|
| 1.0.0 | 9 Dec 2026 | First complete MVP | Sign-in with three roles; a dashboard with 6 KPI cards, a 90-day trend, charts and the top 5 at-risk items; Inventory explorer with CSV export; product drill-down; alerts every 5 minutes with acknowledge, resolve and a 24 h cooldown; AI Insights (offline, Claude optional); WCAG 2.2 AA |
| 1.1.0 | 11 Dec 2026 | Bigger catalogue, smarter AI assistant, refreshed UI | 120 products in 6 categories; new AI question types; follow-up questions keep the previous question's context; suggested next questions; a chat-style AI page; UI polish |
| 1.2.0 | 13 Dec 2026 | Documentation set completed | OpenAPI 3.1 spec with a contract test; test report with traceability and NFR results; decision log; release notes |
| 1.3.0 | 15 Dec 2026 | 18 locations, 180 products, a range per store | 3 new warehouses and 9 new stores; 60 new products; warehouses stock every product and each store its own range; two covering indexes on stock movements |
| 1.4.0 | 15 Dec 2026 | From seeing problems to acting on them | Home with "Needs action today"; transfers; purchase-order drafts; reports and PDF; stock import; notifications; activity log; region filter; Excel export; stock ageing; regions; the session moved to an httpOnly cookie |
| (in 1.5.0) | 17 Dec 2026 | Stable demo data and a manager for every location | 18 Store Managers, one per location; the same figures whatever day the seed runs |
| 1.5.0 | 18 Dec 2026 | Phase 2: live data, forecasting and a production setup | ERP / WMS sync and the stale-data banner; backorders; stockout rate; custom date range; demand forecast; PostgreSQL 16; Docker Compose with HTTPS and nightly backups; health check |
| Unreleased | 18 Dec 2026 | The Docker stack, run and fixed | A clean, graceful stop for the app and the backup; corrected settings hints on the Data sync and Notifications pages; Docker fixes |

The details of each release are in the [CHANGELOG](../../CHANGELOG.md).

### 10.2 Roadmap (proposed, not committed)

From the [final report §8](../deliverables/09-final-report-and-deck.md#8-phase-2-roadmap), in priority order:

| Priority | Item | Value | Effort |
|---|---|---|---|
| 1 | Connect the real ERP / WMS: test the sync in a test environment, confirm the row format and the SKU and location names, reconcile | Real, current data | M |
| 2 | Go live: a server and domain, Docker Compose, a tested backup restore, an uptime monitor on `/api/health` | Real users | M |
| 3 | Finance sign-off of the KPI formulas; live Claude (API key) | Trusted KPIs; better AI wording | S |
| 4 | Supplier lead times for the forecast; yearly seasonality once a year of history exists | Better suggested levels | S–M |
| 5 | Inventory Accuracy (with physical counts); import real customer orders as backorders | Complete KPI set; real backorders | M |
| 6 | Send purchase-order drafts to suppliers or the ERP; SMS or WhatsApp alerts | Less manual work | M |
| 7 | AI: let the LLM choose the intent from a fixed list; remember more than the previous question | Better question understanding | M |

## 11. Assumptions, dependencies and constraints

**Assumptions**

- The demo runs on simulated, deterministic data. Its figures are identical whatever day it is generated.
- The ERP / WMS sync stays off until it has been tested against the real feed.
- The AI assistant runs offline by default. Live Claude answers need an API key, cost money per request,
  and must be reviewed before anyone acts on them.
- Money is in INR at cost price; backorder values are at selling price.
- The KPI thresholds are proposals until Finance and Operations sign them off.

**Dependencies**

| Needed from | What | Blocks |
|---|---|---|
| ERP / WMS owner | The feed format, a test environment, the SKU and location names | Live data (R-01, R-02) |
| IT | A server, a domain, ports 80 and 443 | Go-live |
| Finance and Operations | Sign-off of the KPI formulas and thresholds | Trusted KPIs (R-03); UAT criterion 6 |
| Operations | An SMTP account or a chat webhook, and the recipients | Alert notifications in production (R-16) |
| Sponsor | An Anthropic API key and a budget | Live Claude answers |
| Purchasing | Supplier lead times | Better suggested stock levels (R-18) |

**Constraints**

- A 4-week internship timeline ([Charter §5](../deliverables/01-project-charter.md#5-milestone-timeline-4-weeks)).
- No access to real ERP data during the project.
- Docker needs administrator rights on the machine that runs it.
- SQLite is for development only; production uses PostgreSQL 16.

## 12. Risks

The open risks from the [risk log](../deliverables/05-weekly-status-and-risk-log.md). The log also holds
the mitigated and closed ones.

| ID | Risk | Mitigation so far | Status |
|---|---|---|---|
| R-01 | No access to real ERP / WMS data | Sync built; tested with a simulated feed and a fake HTTP endpoint | Open |
| R-02 | The real feed doesn't match (SKU codes, units, location names) | Every row is checked; bad rows are kept with the reason. A mapping table may still be needed | Open |
| R-03 | KPI definitions disputed | KPI Dictionary with formulas and worked examples | Open |
| R-12 | The demo fails on presentation day | Present from the laptop; rehearse; screenshots as a backup | Open |
| R-13 | Only one person knows the system | README, architecture, API, runbook and user manual; a handover session | Mitigating |
| R-16 | Alert notifications not delivered | Failures are stored and never stop the alert job; in-app outbox; a test button | Open (needs SMTP or a webhook) |
| R-18 | The forecast uses fixed lead times | Nothing changes until a Planner presses Apply; every Apply is audited | Open |

## 13. Release criteria

The UAT sign-off criteria from
[deliverable 06 §5](../deliverables/06-qa-test-plan-and-reconciliation.md#5-uat-sign-off-criteria):

| # | Criterion | Status |
|---|---|---|
| 1 | All automated tests pass (`npm test`) | ✅ 368 / 368, and the 262 server tests on PostgreSQL 16.6 |
| 2 | 0 open P0 and P1 bugs | ✅ |
| 3 | Reconciliation: all checks within the variance rules | ✅ 29 / 29, 0 variance |
| 4 | Each role completes its key tasks unaided in UAT | ☐ Pending the UAT session |
| 5 | Accessibility: 0 axe violations | ✅ |
| 6 | KPI formulas signed off by Finance | ☐ Pending (now including the stockout rate) |
| 7 | Data sync checked against the real ERP in a test environment | ☐ Pending (R-01) |
| 8 | Production stack run with Docker Compose, including a backup restore | ✅ On a test machine, 18 Dec 2026; repeat on the real server |

## 14. Open questions

| # | Question | Who decides | Needed for |
|---|---|---|---|
| 1 | Are the KPI formulas and thresholds right, including the stockout rate? | Finance, Operations | Trusted numbers; UAT criterion 6 |
| 2 | Which ERP / WMS feed, row format and test environment? Do SKU and location names need a mapping? | ERP owner, tech lead | Live data (R-01, R-02) |
| 3 | Which server and domain, and who runs them? | IT, sponsor | Go-live |
| 4 | Email or chat webhook for alerts, and who receives them? | Operations | Notifications in production |
| 5 | Should live Claude be switched on? With what monthly budget, and who reviews the answers? | Sponsor, product owner | Better AI wording |
| 6 | Where do supplier lead times come from? | Purchasing | Forecast accuracy (R-18) |
| 7 | When is the UAT session, and who attends for each role? | Product owner | UAT criterion 4 |
| 8 | There are no user administration screens, and today's accounts come from the seed. How are real accounts created and removed at go-live? | IT, product owner | Go-live |

## 15. Related documents

| Document | What it adds |
|---|---|
| [User Stories](02-User-Stories.md) | Every story with acceptance criteria, release and tests; the backlog |
| [High-Level Design](03-HLD.md) | Components, flows, data, security and deployment |
| [Low-Level Design](04-LLD.md) | Modules, tables, endpoints, algorithms and configuration |
| [Non-Functional Requirements](05-NFR.md) | Quality targets, measures and results |
| [Project Charter](../deliverables/01-project-charter.md) | Objectives, scope updates, timeline, stakeholders |
| [SRS and KPI Dictionary](../deliverables/02-srs-and-kpi-dictionary.md) | Every requirement, KPI and business rule in full |
| [UI spec](../deliverables/04-ui-dashboard-spec.md) | Screen layouts and interactive states |
| [Weekly status and risk log](../deliverables/05-weekly-status-and-risk-log.md) | All risks with owners |
| [QA test plan and reconciliation](../deliverables/06-qa-test-plan-and-reconciliation.md) | Test cases, SQL reconciliation, bugs |
| [Test report](../TEST_REPORT.md) | Requirements traceability and NFR results |
| [Final report](../deliverables/09-final-report-and-deck.md) | Results, impact, limitations, roadmap |
| [CHANGELOG](../../CHANGELOG.md) | What changed in each release |

## 16. Sign-off

| Name | Role | Decision | Signature | Date |
|---|---|---|---|---|
| [Manager Name] | Sponsor | ☐ Approved ☐ Changes requested | | |
| Meera | Product owner | ☐ Approved ☐ Changes requested | | |
| Harish | Mentor | ☐ Approved ☐ Changes requested | | |
| [Name] | Finance (KPI formulas) | ☐ Approved ☐ Changes requested | | |
| Sandeep Godugu | Author | Submitted | | |
