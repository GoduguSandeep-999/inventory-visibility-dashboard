# Final Project Report and Demo Presentation

| | |
|---|---|
| **Document** | Final Project Report & Demo Deck (Deliverable 9 of 9) |
| **Project** | Inventory Visibility Dashboard (GenAI internship project) |
| **Author** | [Intern Name] · Mentor: [Mentor Name] · Manager: [Manager Name] |
| **Date** | [Presentation date] |

> Figures marked *(as of 15 Dec 2026)* come from the live demo dataset; some KPIs move as days pass, so re-check them on presentation day.

---

# Part 1: Final Project Report

## 1. Executive summary

Operations teams had no single, trusted view of stock across warehouses and stores, so shortages were
found too late and overstock went unnoticed. I built the **Inventory Visibility Dashboard**: a secure web
application that shows stock health across 18 locations (5 warehouses, 13 stores) in one place, raises alerts automatically, lets
each role act on them, and includes a **GenAI assistant** that explains the situation in plain English
using only the company's own data.

**Delivered:** 7 feature areas · 3 user roles enforced on the server · 16 API endpoints ·
**203 automated tests, all passing** · **29/29 data-reconciliation checks at 0% variance** ·
**0 accessibility violations** (WCAG 2.2 AA) · full technical and user documentation.

## 2. Business problem

| Problem | Consequence |
|---|---|
| Stock data scattered across locations | No one sees the full picture; different teams quote different numbers |
| Stockouts discovered late | Lost sales. In the demo data, 120 items are out of stock right now *(as of 15 Dec 2026)* |
| Overstock unnoticed | Cash and space tied up: 273 overstocked items; ₹13.1 L above max in Electronics alone |
| Manual reporting | Hours of spreadsheet work; reports out of date when sent |

## 3. Solution overview

| Feature | What it does for users |
|---|---|
| **Dashboard** | 6 KPI cards with change vs 30 days ago, 90-day value trend, health by category, stock by location, top 5 at-risk items |
| **Inventory explorer** | Search, filter, sort and export any view to CSV in seconds |
| **Product drill-down** | Stock at each location that carries the product, **days of cover**, **suggested reorder quantity**, 90-day history |
| **Alerts center** | Automatic low / out-of-stock / overstock alerts by severity; acknowledge and resolve with role rules |
| **AI Insights** | Daily summary and "Ask your inventory" chat; every answer shows the data it used and a review-before-acting label |
| **Role-based access** | Store Managers see only their store; only Planners and Operations Head resolve alerts |

## 4. Architecture overview

```mermaid
flowchart LR
    U["Browser<br/>React app"] -- "HTTPS + login token" --> A["API<br/>Node.js / Express"]
    A --> S["Services<br/>stock rules · KPIs · alerts"]
    S --> D[("SQLite via Prisma")]
    A --> AI["AI service<br/>(server picks the facts)"]
    AI --> M["Offline assistant"]
    AI --> C["Claude (optional)"]
    J["Alert sync<br/>every 5 min"] --> S
```

- **Frontend:** React 18, TypeScript, Vite, Tailwind, TanStack Query, Recharts; pages load on demand (83 kB initial download).
- **Backend:** Express + TypeScript, Zod validation, JWT login, role checks on every request; all business logic in tested services.
- **Data:** SQLite through Prisma; a 90-day simulation (2,11,399 stock movements; two covering indexes keep KPIs and lists fast at this size) so charts, KPIs and days of cover all agree.
- **AI, grounded by design:** the server decides which data answers a question and fetches it; the AI only writes the wording. It runs offline by default, or uses Claude with an API key and falls back to offline if the service fails.

Details: `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/AI_FEATURE.md`.

## 5. QA and reconciliation results

| Area | Result |
|---|---|
| Automated tests | **203 / 203 pass** (157 server, 46 client): rules, KPIs, every API route, role restrictions, seed data, AI grounding, UI |
| Data reconciliation | **29 / 29 checks, 0 variance** (run 15 Dec 2026): total stock value ₹5,20,96,326, every status count, alert counts and all 18 location values match independent SQL queries |
| Data integrity | 0 duplicate rows, 0 negative quantities, 4,219 / 4,219 transfers balanced |
| Accessibility | **0 axe violations** on every page and interaction state; checks run in the test suite |
| Responsiveness | Verified at 1440, 1100, 768 and 375 px |
| Bugs | 11 logged, 10 fixed (2 were P1), 1 open P3 (environment: Wi-Fi blocking phone access, not a code defect) |
| Fresh-machine test | Clean copy: install → seed → test → build → run, all succeeded |

Full detail: `06-qa-test-plan-and-reconciliation.md`.

## 6. Impact

**Demonstrated in the system:**
- **One view instead of many:** 18 locations and 180 SKUs (2,241 stock positions: warehouses stock every product, each store its own range) in one screen, filtered by role.
- **Problems surface automatically:** 649 active alerts generated from rules, ranked by severity, with no manual checking.
- **Reporting in seconds:** any filtered view exports to CSV in one click (previously a manual compile).
- **Faster decisions:** days of cover and suggested reorder quantities are calculated for every item, e.g. Sugar 1kg: 17.7 days of cover overall and 2,700 units suggested, while the per-location view shows it is out of stock at Delhi North Warehouse and overstocked at Mumbai Central Warehouse, so a transfer Mumbai → Delhi is the obvious decision.
- **Trusted numbers:** reconciliation at 0% variance.

**Expected business impact** (to be measured after rollout with real data; baselines needed from Operations):

| Metric | How to measure | Target (proposed) |
|---|---|---|
| Stockout rate | Out-of-stock items ÷ items (demo: 5.4%) | −30% within 3 months |
| Time to produce a stock report | Before vs after (minutes) | From ~[2 h] to < 5 min |
| Overstock value | Σ value above max stock | −20% within 6 months |
| Time from "Low" to reorder | Alert created → resolved | < 1 working day |

## 7. Known limitations

1. **Simulated data:** no live ERP/WMS connection yet; the dashboard is as current as its database.
2. **Not deployed** to a shared server; the deployment procedure is documented and the production build is tested.
3. **KPI formulas await Finance sign-off** (KPI Dictionary).
4. **Not built yet:** DIO and Stockout Rate cards (both derivable today), Inventory Accuracy (needs physical counts), slow-moving aging, PDF export, backorders, region filter, custom date ranges.
5. **AI:** keyword-based question routing (unusual phrasing falls back to an overview); no follow-up memory; answers must be reviewed.
6. **Audit trail:** alert timestamps are stored, but not *who* acknowledged or resolved.
7. **Security hardening before production:** httpOnly cookies instead of browser storage; shared rate limiter; PostgreSQL instead of SQLite at scale.

## 8. Phase 2 roadmap

| Priority | Item | Value | Effort |
|---|---|---|---|
| 1 | **ERP/WMS integration** (15-min incremental sync, validation, sync log, stale-data banner) | Real, current data | L |
| 2 | Deploy to a company server with HTTPS, backups, monitoring | Real users | M |
| 3 | Audit trail (who did what, when) + email/Slack alert notifications | Accountability; faster response | M |
| 4 | DIO, Stockout Rate, slow-moving aging; region filter; date range | Complete KPI set | S–M |
| 5 | PDF export; purchase-order draft from "suggested reorder" | Less manual work | M |
| 6 | Demand forecasting (seasonality) to set reorder points automatically | Fewer stockouts, less overstock | L |
| 7 | AI: let the LLM choose the intent from a fixed list; follow-up questions | Better question understanding | M |

## 9. What I learned
[3–4 personal bullets, e.g. designing role-based security on the server, why grounding matters for GenAI,
reconciling numbers to earn trust, writing for non-technical users.]

---

# Part 2: Presentation deck outline (10 slides, ~15 min + 3-min live demo)

| # | Title | Bullets | Visual | Speaker notes |
|---|---|---|---|---|
| 1 | **Inventory Visibility Dashboard** | One view of stock across every location · Automatic alerts · GenAI insights · [Name], [Internship], [Date] | Dashboard screenshot | "In the next 15 minutes I'll show how operations can spot shortages and overstock before they cost money." |
| 2 | **The problem** | Data scattered across locations · Stockouts found too late · Overstock ties up cash · Manual reporting | Icons for the 4 pains; 120 out of stock, 273 overstocked | Tell it as a story: a store runs out of Toor Dal and nobody notices until customers ask. |
| 3 | **Who it's for** | Inventory Planner: plan reorders · Store Manager: own store only · Operations Head: KPIs and trends | 3 persona cards with roles | Emphasise that access is enforced by the server, not just hidden in the UI. |
| 4 | **The solution** | Dashboard · Inventory explorer + CSV · Product drill-down · Alerts center · AI Insights | 2×3 grid of screenshots | Keep it brief: the demo will show it live. |
| 5 | **Live demo (3 min)** | See the demo flow below | Switch to the browser | Have screenshots ready as backup if the network fails. |
| 6 | **How it works** | React app → secure API → services → database · Alert sync every 5 min · Pages load on demand | Architecture diagram (Part 1 §4) | One sentence per box; avoid jargon for leadership. |
| 7 | **GenAI done responsibly** | Server picks the facts; AI only writes · "Based on N items" evidence · Review-before-acting label · Works offline; LLM optional with fallback | Pipeline: Question → Interpret → Fetch facts → Write → Answer + evidence | The key message: the AI cannot invent numbers it was never given. |
| 8 | **Quality and trust** | 203 tests passing · 29/29 reconciliation checks, 0 variance · 0 accessibility violations · Fresh-machine install verified | Reconciliation table excerpt; test summary | "Trust is the whole point of a dashboard, so I proved the numbers match the database." |
| 9 | **Impact and limitations** | One view of 2,241 stock positions · Reports in seconds · Days of cover + reorder suggestions · Limits: simulated data, not deployed, KPIs pending sign-off | Before/after table; limitations box | Be honest about limits; it builds credibility. |
| 10 | **Phase 2 and thank you** | ERP/WMS integration · Deployment + audit trail · Full KPI set · Forecasting | Roadmap timeline | Ask for: Finance KPI review, an API key, an ERP data contact. Then take questions. |

### 3-minute live demo flow

| Time | Action | What to say |
|---|---|---|
| 0:00 | Sign in as **Sandeep (Planner)** by typing the demo login | "Three roles; I'm the planner." |
| 0:20 | **Dashboard**: point at the KPI cards and their 30-day changes; the top 5 at-risk list | "120 items out of stock; here are the five most urgent, Sugar 1kg at Delhi North Warehouse first. Copy reorder line puts this straight into a purchase order." |
| 0:50 | Click **Sugar 1kg** → **Product page**: days of cover, suggested reorder, stock by location | "Overall it has 17.7 days of cover, but that hides a stock-out at Delhi. Mumbai warehouse holds surplus, so I'd transfer Mumbai → Delhi, then acknowledge the alert, reorder and resolve." |
| 1:20 | **Inventory**: filter Status = Low, sort by days of cover → **Export CSV** | "Any view becomes a report in one click." |
| 1:45 | **Alerts**: Acknowledge one alert, then Resolve another with confirm | "Alerts appear automatically, every 5 minutes." |
| 2:10 | **AI Insights**: click "Which items will run out this week?" → expand "Based on N items" | "Plain English, but every number traces back to real data, and it says to review before acting." |
| 2:40 | Sign out → sign in as **Naruto (Store Manager)**: location locked, no Resolve button | "Same app, but a store manager only ever sees their own store." |
| 3:00 | Back to slides | — |

**Demo preparation checklist:** run `npm.cmd run seed` the day before (fresh data) · start `npm.cmd run dev` 10 minutes early ·
present from the laptop itself (don't rely on Wi-Fi to a second device) · keep `docs/screenshots/` open as a backup.
