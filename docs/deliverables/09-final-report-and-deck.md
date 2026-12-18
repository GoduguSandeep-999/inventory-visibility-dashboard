# Final Project Report and Demo Presentation

| | |
|---|---|
| **Document** | Final Project Report & Demo Deck (Deliverable 9 of 9) |
| **Project** | Inventory Visibility Dashboard (GenAI internship project) |
| **Author** | [Intern Name] · Mentor: Harish · Manager: [Manager Name] |
| **Date** | [Presentation date] |

> Updated for **version 1.5.0** (18 Dec 2026, Phase 2). Figures marked *(as of 17 Dec 2026)* come from the live demo dataset; v1.5 only added backorders to it, so they are unchanged. The demo data is the same whatever day it is generated, so running `npm run seed` on presentation day refreshes the dates without changing these figures.

---

# Part 1: Final Project Report

## 1. Executive summary

Operations teams had no single, trusted view of stock across warehouses and stores, so shortages were
found too late and overstock went unnoticed. I built the **Inventory Visibility Dashboard**: a secure web
application that shows stock health across 18 locations (5 warehouses, 13 stores) in one place, raises alerts automatically, lets
each role act on them, and includes a **GenAI assistant** that explains the situation in plain English
using only the company's own data. Version 1.4 goes from *seeing* problems to *acting* on them: a Home
page that lists what needs action today, suggested stock transfers approved in one click, purchase-order
drafts, alert notifications by email or chat webhook, stock import and an activity log. Version 1.5
(Phase 2) adds a scheduled **ERP/WMS data sync** with a stale-data warning, **backorders**, a **stockout
rate** KPI, **custom date ranges**, a **demand forecast** with suggested stock levels, and a **production
setup** (PostgreSQL, Docker Compose with HTTPS and nightly backups, a health check).

**Delivered:** 14 feature areas · 3 user roles enforced on the server · 40 documented API endpoints ·
**368 automated tests, all passing** (and all 262 server tests on PostgreSQL 16.6) · **29/29
data-reconciliation checks at 0% variance** · **0 accessibility violations** (WCAG 2.2 AA) · full technical
and user documentation.

## 2. Business problem

| Problem | Consequence |
|---|---|
| Stock data scattered across locations | No one sees the full picture; different teams quote different numbers |
| Stockouts discovered late | Lost sales. In the demo data, 120 items are out of stock right now *(as of 17 Dec 2026)* |
| Overstock unnoticed | Cash and space tied up: 281 overstocked items; ₹26.9 L above max in Electronics alone; ₹73.3 L (13.8% of stock value) in slow stock |
| Manual reporting | Hours of spreadsheet work; reports out of date when sent |

## 3. Solution overview

| Feature | What it does for users |
|---|---|
| **Home** | Greeting and data freshness, 7 KPI cards (incl. the **stockout rate**, v1.5) with change vs 30 days ago, **"Needs action today"** (transfers, reorders, high-severity alerts, customers waiting), 30/60/90-day or custom value trend, clickable health-by-category and stock-by-location charts, stock ageing, regions, top 5 at-risk items. The logo always returns here |
| **Inventory explorer** | Search, filter (incl. region), sort and export any view to **Excel or CSV** in seconds |
| **Product drill-down** | Stock at each location that carries the product, **days of cover**, **suggested reorder quantity**, 90-day history (any date range), and *(v1.5)* a **28-day demand forecast** with suggested reorder point and max stock per location (**Apply**, Planner / Ops Head) |
| **Transfers** *(v1.4)* | Suggested moves from surplus to shortage with the reason; approve in one click (stock, alerts and Home update at once) |
| **Purchase orders** *(v1.4)* | Draft orders by supplier, minus what transfers already cover; Excel / CSV download, print |
| **Backorders** *(v1.5)* | Customer orders waiting for stock, oldest first; fulfilled automatically when stock covers them, or by hand (Planner, Ops Head) |
| **Reports** *(v1.4)* | One-page stock report for the current scope; print or save as PDF |
| **Alerts center** | Automatic low / out-of-stock / overstock alerts by severity; acknowledge and resolve with role rules |
| **Notifications** *(v1.4)* | New high-severity alerts by email or chat webhook, or kept in an in-app outbox |
| **Import stock** *(v1.4)* | Upload CSV / Excel, preview every row, apply only with 0 errors (Planner, Ops Head) |
| **Data sync** *(v1.5)* | Stock movements loaded from the ERP / WMS every 15 minutes (off by default); run history, rejected rows with the reason, **Sync now**; amber banner on every page when the data is out of date |
| **Activity log** *(v1.4)* | Who did what and when: sign-ins, alert actions, transfers, imports, exports, notifications; since v1.5 sync runs, backorders and applied forecasts |
| **AI Insights** | Daily summary and "Ask your inventory" chat; every answer shows the data it used and a review-before-acting label |
| **Role-based access** | Store Managers see only their store; only Planners and Operations Head resolve alerts, approve transfers and use the Admin pages |

## 4. Architecture overview

```mermaid
flowchart LR
    U["Browser<br/>React app"] -- "login cookie (httpOnly)" --> A["API<br/>Node.js / Express"]
    A --> S["Services<br/>stock rules · KPIs · alerts<br/>transfers · POs · import · audit"]
    S --> D[("SQLite (development) /<br/>PostgreSQL 16 (production)<br/>via Prisma")]
    S --> N["Notifications<br/>email · webhook · outbox"]
    A --> AI["AI service<br/>(server picks the facts)"]
    AI --> M["Offline assistant"]
    AI --> C["Claude (optional)"]
    J["Alert sync + backorders<br/>every 5 min"] --> S
    E["ERP / WMS<br/>(sync every 15 min, off by default)"] --> S
```

- **Frontend:** React 18, TypeScript, Vite, Tailwind, TanStack Query, Recharts; pages load on demand (code-split per page).
- **Backend:** Express + TypeScript, Zod validation, JWT login held in an httpOnly, SameSite=Strict cookie (Bearer header still accepted for API clients), role checks on every request; all business logic in tested services. Transfers and imports run in one database transaction each; every action is written to an append-only activity log. Excel in/out with `exceljs`, email with `nodemailer`.
- **Data:** Prisma with SQLite for development and PostgreSQL 16 for production (generated schema, v1.5), 11 tables (incl. `AuditLog` and `Notification` from v1.4, and `Backorder`, `SyncRun`, `SyncRejection` from v1.5); a 90-day simulation (2,14,034 stock movements; two covering indexes keep KPIs and lists fast at this size) so charts, KPIs and days of cover all agree.
- **AI, grounded by design:** the server decides which data answers a question and fetches it; the AI only writes the wording. It runs offline by default, or uses Claude with an API key and falls back to offline if the service fails.
- **Data sync (v1.5):** loads stock movements, checks every row, loads the good ones in one transaction, keeps bad ones with the reason, never loads a row twice, and logs every run.
- **Forecast (v1.5):** weekday-seasonal moving average; reorder point = lead-time demand + safety stock for a 95% service level; nothing changes until a planner presses Apply.
- **Production (v1.5):** `Dockerfile` and `docker-compose.yml` (PostgreSQL, app, Caddy HTTPS proxy, nightly `pg_dump` kept 14 days); the API serves the built web app; `GET /api/health` checks the database.

Details: `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/AI_FEATURE.md`, `docs/DEPLOYMENT.md`.

## 5. QA and reconciliation results

| Area | Result |
|---|---|
| Automated tests | **368 / 368 pass** (262 server, 106 client): rules, KPIs, every API route (incl. transfers, PO drafts, import, notifications, activity log, cookie sign-in, data sync, backorders, forecast, custom date ranges, health), role restrictions, seed data, AI grounding, OpenAPI contract (40 endpoints), UI |
| PostgreSQL and Docker *(v1.5)* | All 262 server tests pass on PostgreSQL 16.6; the PostgreSQL seed gives identical figures; the production build served the app from PostgreSQL with health `ok`. The Docker Compose stack ran on a test machine: fresh install, HTTPS through Caddy, sign-in, a backup restore with identical row counts, an upgrade that kept the data |
| Data reconciliation | **29 / 29 checks, 0 variance** (re-run on v1.4 data, 17 Dec 2026; unchanged in v1.5): total stock value ₹5,29,56,461, every status count, alert counts and all 18 location values match independent SQL queries |
| Data integrity | 0 duplicate rows, 0 negative quantities, 4,390 / 4,390 transfers balanced (0 unbalanced) |
| Accessibility | **0 axe violations** on every page and interaction state, incl. the v1.5 pages; checks run in the test suite |
| Performance *(v1.5)* | Product forecast 34 ms, backorders 4 ms, custom-range trend 0.21 s (KPIs 0.22 s, inventory list 85 ms) |
| Responsiveness | Verified at 1440, 1100, 768 and 375 px |
| Bugs | 11 logged, 10 fixed (2 were P1), 1 open P3 (environment: Wi-Fi blocking phone access, not a code defect) |
| Fresh-machine test | Clean copy: install → seed → test → build → run, all succeeded |

Full detail: `06-qa-test-plan-and-reconciliation.md`.

## 6. Impact

**Demonstrated in the system:**
- **One view instead of many:** 18 locations and 180 SKUs (2,253 stock positions: warehouses stock every product, each store its own range) in one screen, filtered by role.
- **Problems surface automatically:** 680 active alerts generated from rules, ranked by severity, with no manual checking; Home lists what needs action today (308 suggested transfers, a ₹99,15,005 purchase-order draft across 12 suppliers, 158 open high-severity alerts) *(as of 17 Dec 2026)*.
- **Reporting in seconds:** any filtered view exports to Excel or CSV in one click, and the Reports page prints a one-page report or saves it as PDF (previously a manual compile).
- **Faster decisions, made for you:** days of cover and suggested reorder quantities are calculated for every item. E.g. Sugar 1kg has 19.1 days of cover overall, which hides a stock-out at Lucknow Amausi Warehouse while Mumbai Central Warehouse holds 2,314 (554 above max). The Transfers page suggests moving **535 units Mumbai → Lucknow**; after one-click approval the purchase-order draft orders only the **remaining 520** for Lucknow (FreshFields Foods, ₹19,760) instead of 1,055, and the Activity log records who did it.
- **Trusted numbers:** reconciliation at 0% variance.
- **Customers first (v1.5):** 64 customer orders (1,009 units, ₹10.1 L at selling price) are waiting for stock; they are listed oldest first and fulfilled automatically as soon as stock arrives.
- **Stock levels from demand (v1.5):** every product page suggests a reorder point and max stock per location from a 28-day forecast; a planner applies them with one click, audited.
- **Ready for live data and production (v1.5):** the ERP/WMS sync and the PostgreSQL / Docker setup are built and documented; only the real ERP feed and a server are missing.

**Expected business impact** (to be measured after rollout with real data; baselines needed from Operations):

| Metric | How to measure | Target (proposed) |
|---|---|---|
| Stockout rate | Out-of-stock positions ÷ stocked positions; on Home since v1.5 (demo: 5.3%) | −30% within 3 months |
| Time to produce a stock report | Before vs after (minutes) | From ~[2 h] to < 5 min |
| Overstock value | Σ value above max stock | −20% within 6 months |
| Time from "Low" to reorder | Alert created → resolved | < 1 working day |

## 7. Known limitations

1. **Simulated data:** the ERP/WMS sync is built (v1.5) but off by default and tested only against a simulated feed and a fake HTTP endpoint, never the real ERP (risk R-01).
2. **Not deployed** to a shared server: the production setup (PostgreSQL, Docker Compose, HTTPS, backups, health check) is built, documented and run end to end on a test machine, including a backup restore, but there is no company server or domain yet.
3. **KPI formulas await Finance sign-off** (KPI Dictionary), now including the stockout rate.
4. **Forecast lead times are fixed** (7 days warehouse, 3 days store) until supplier lead times are recorded; no yearly seasonality yet (90 days of history).
5. **Not built yet:** Inventory Accuracy (needs physical counts), importing real customer orders for backorders (demo orders come from the seed), live purchase orders (drafts only), SMS / WhatsApp alerts (email and chat webhook are built). Built in v1.4: days of inventory, slow-stock ageing, region filter, print / PDF report, audit trail, alert notifications. Built in v1.5: stockout rate card, backorders, custom date ranges, forecast.
6. **AI:** keyword-based question routing (unusual phrasing falls back to an overview); no follow-up memory; answers must be reviewed. Live Claude answers need an API key (offline assistant by default).
7. **Notifications** need an SMTP account or a webhook URL; without them they stay in the in-app outbox.
8. **Before production:** shared rate limiter; run the Docker stack and a backup restore on a test machine; `npm audit` reports a moderate advisory in `uuid` (via `exceljs`), not reachable by this app. Sign-in already uses an httpOnly cookie (v1.4).

## 8. Phase 2 roadmap

Delivered in v1.4 from the earlier roadmap: audit trail, email / chat-webhook alert notifications, DIO and slow-stock ageing, region filter, PDF (print) report, purchase-order drafts.

**Done in v1.5 (18 Dec 2026):**

| Item (earlier priority) | What was built | Status |
|---|---|---|
| ERP/WMS integration (1) | 15-min incremental sync of stock movements, row validation, rejected-row queue, sync log, Data sync page, stale-data banner; off by default | ✅ Built and tested · 🟡 not yet connected to the real ERP |
| Deployment with HTTPS, backups, monitoring (2) | `Dockerfile`, `docker-compose.yml` (PostgreSQL, app, Caddy HTTPS, nightly `pg_dump` kept 14 days), `GET /api/health`, [DEPLOYMENT.md](../DEPLOYMENT.md) | ✅ Built and run on a test machine · 🟡 no server yet |
| PostgreSQL (3) | Generated PostgreSQL schema and migrations; all server tests pass on 16.6 | ✅ |
| Stockout Rate card; custom date range (4) | 7th KPI card (5.3%); custom from–to dates on the value trend and product charts | ✅ |
| Demand forecasting (6) | Weekday-seasonal forecast, suggested reorder point and max stock, Apply | ✅ (fixed lead times) |
| Backorders (charter Phase 2) | Backorders page, automatic first-in-first-out fulfilment, Fulfil button, Home tile | ✅ (demo orders from the seed) |

**Still open:**

| Priority | Item | Value | Effort |
|---|---|---|---|
| 1 | **Connect the real ERP/WMS**: test the sync against it in a test environment, confirm the row format and SKU / location names, reconcile | Real, current data | M |
| 2 | **Go live**: a server and domain, run Docker Compose, test a backup restore, uptime monitor on `/api/health` | Real users | M |
| 3 | Finance sign-off of KPI formulas; live Claude (API key) | Trusted KPIs; better AI wording | S |
| 4 | Supplier lead times for the forecast; yearly seasonality once a year of history exists | Better suggested levels | S–M |
| 5 | Inventory Accuracy (with physical counts); import real customer orders as backorders | Complete KPI set; real backorders | M |
| 6 | Send purchase-order drafts to suppliers / ERP; SMS or WhatsApp alerts | Less manual work | M |
| 7 | AI: let the LLM choose the intent from a fixed list; follow-up questions | Better question understanding | M |

## 9. What I learned
[3–4 personal bullets, e.g. designing role-based security on the server, why grounding matters for GenAI,
reconciling numbers to earn trust, writing for non-technical users.]

---

# Part 2: Presentation deck outline (10 slides, ~15 min + 3-min live demo)

| # | Title | Bullets | Visual | Speaker notes |
|---|---|---|---|---|
| 1 | **Inventory Visibility Dashboard** | One view of stock across every location · Automatic alerts · Act on them: transfers, purchase-order drafts · GenAI insights · [Name], [Internship], [Date] | Home page screenshot | "In the next 15 minutes I'll show how operations can spot shortages and overstock before they cost money." |
| 2 | **The problem** | Data scattered across locations · Stockouts found too late · Overstock ties up cash · Manual reporting | Icons for the 4 pains; 120 out of stock, 281 overstocked | Tell it as a story: a store runs out of Toor Dal and nobody notices until customers ask. |
| 3 | **Who it's for** | Inventory Planner: plan reorders · Store Manager: own store only · Operations Head: KPIs and trends | 3 persona cards with roles | Emphasise that access is enforced by the server, not just hidden in the UI. |
| 4 | **The solution** | See: Home, Inventory explorer + Excel/CSV, Product drill-down (with forecast), Alerts, AI Insights · Act: Transfers, Purchase orders, Backorders, Reports · Admin: Import, Notifications, Data sync, Activity log | 3×3 grid of screenshots, grouped Overview / Act / Admin | Keep it brief: the demo will show it live. |
| 5 | **Live demo (3 min)** | See the demo flow below | Switch to the browser | Have screenshots ready as backup if the network fails. |
| 6 | **How it works** | React app → secure API (httpOnly cookie) → services → database (PostgreSQL in production) · Alert sync every 5 min, ERP/WMS sync every 15 min (when on), notifications by email / webhook / outbox · Docker Compose with HTTPS and nightly backups | Architecture diagram (Part 1 §4) | One sentence per box; avoid jargon for leadership. |
| 7 | **GenAI done responsibly** | Server picks the facts; AI only writes · "Based on N items" evidence · Review-before-acting label · Works offline; LLM optional with fallback | Pipeline: Question → Interpret → Fetch facts → Write → Answer + evidence | The key message: the AI cannot invent numbers it was never given. |
| 8 | **Quality and trust** | 368 tests passing (server suite also on PostgreSQL) · 29/29 reconciliation checks, 0 variance · 0 accessibility violations · Fresh-machine install verified | Reconciliation table excerpt; test summary | "Trust is the whole point of a dashboard, so I proved the numbers match the database." |
| 9 | **Impact and limitations** | One view of 2,253 stock positions · Reports in seconds (Excel, CSV, PDF) · Transfers suggested before purchases · Backorders and forecast-based stock levels · Limits: ERP sync not yet on the real ERP, not deployed (Docker stack tested on a test machine, no server yet), KPIs pending sign-off, Claude needs an API key | Before/after table; limitations box | Be honest about limits; it builds credibility. |
| 10 | **Phase 2 and thank you** | Phase 2 built in v1.5: ERP/WMS sync, backorders, stockout rate, custom dates, forecast, PostgreSQL + Docker · Next: connect the real ERP, go live on a server | Roadmap: done vs open | Ask for: Finance KPI review, an API key, an ERP data contact, a server. Then take questions. |

### 3-minute live demo flow

| Time | Action | What to say |
|---|---|---|
| 0:00 | Sign in as **Sandeep (Planner)** by typing the demo login | "Three roles, and every one of the 18 locations has its own manager; I'm the planner." |
| 0:20 | **Home**: KPI cards and their 30-day changes, **Needs action today**, top 5 at-risk list | "120 items out of stock; the most urgent is Potato Chips 100g at Delhi North Warehouse. Today the app suggests 308 transfers before we buy anything." |
| 0:45 | Open **Sugar 1kg** (#4 on the at-risk list) → **Product page**: days of cover, stock by location | "Overall 19.1 days of cover, but that hides a stock-out at Lucknow Amausi Warehouse, while Mumbai Central Warehouse is 554 above max." |
| 1:05 | **Transfers**: find the Sugar suggestion (535 units Mumbai Central Warehouse → Lucknow Amausi Warehouse, with the reason) → **Approve transfer** | "One click: both stocks update, the alert closes, and it gets a TRF- reference." |
| 1:25 | **Purchase orders**: the Sugar line for Lucknow is now 520, not 1,055 → **Download Excel** | "We only buy what a transfer can't cover." |
| 1:45 | **Activity log** (or **Alerts**: acknowledge / resolve one) | "Every action is recorded: who, what, when." |
| 2:10 | **AI Insights**: click "Which items will run out this week?" → expand "Based on N items" | "Plain English, but every number traces back to real data, and it says to review before acting." |
| 2:40 | Sign out → sign in as **Naruto (Store Manager)**: location locked, no region filter, no Admin menu, no Resolve button | "Same app, but a store manager only ever sees their own store." |
| 3:00 | Back to slides | — |

**Demo preparation checklist:** run `npm.cmd run seed` the day before (fresh data) · start `npm.cmd run dev` 10 minutes early ·
present from the laptop itself (don't rely on Wi-Fi to a second device) · keep `docs/screenshots/` open as a backup.
