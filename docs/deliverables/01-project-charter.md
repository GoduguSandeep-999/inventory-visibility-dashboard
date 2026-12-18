# Project Charter: Inventory Visibility Dashboard

| | |
|---|---|
| **Document** | Project Scope / Charter (Deliverable 1 of 9) |
| **Author** | [Intern Name], Software/Data Engineering Intern |
| **Mentor / Manager** | Harish / [Manager Name] |
| **Version / Date** | 1.0 / [Date] |
| **Status** | Draft for sign-off |

> **Timeline assumption:** this charter assumes a **4-week** internship. If yours differs, adjust §5 only.

---

## 1. Business problem statement

Operations teams cannot see stock across all warehouses and stores in one place. Stock data sits in
separate location-level records and spreadsheets, so:

- **Stockouts are discovered late**: an item runs out before anyone notices it was low, causing lost sales.
- **Overstock goes unnoticed**: excess units tie up cash and shelf space, and nobody is prompted to stop reordering.
- **There is no shared view**: planners, store managers and leadership each work from different numbers.
- **Reporting is manual**: compiling stock status takes hours of spreadsheet work and is out of date as soon as it is sent.

**The Inventory Visibility Dashboard** gives every role one consistent, near-real-time view of stock,
flags problems automatically, and uses a GenAI assistant to summarise the situation in plain English.

## 2. Objectives and success metrics

| # | Objective | Success metric | Target |
|---|---|---|---|
| O1 | One view of stock across all locations | Locations and SKUs visible in one dashboard | 18 / 18 locations, 180 / 180 SKUs (demo data) |
| O2 | Detect shortages and overstock automatically | Items whose status triggers an alert, checked against the rules | 100% (verified by automated tests) |
| O3 | Numbers everyone can trust | Dashboard totals vs direct database queries (reconciliation) | 0% variance |
| O4 | Role-appropriate access | Store Managers see only their own location | Enforced by the API on every request; 0 leaks in tests |
| O5 | Faster reporting | Time to produce a filtered stock report | Under 1 minute (CSV or Excel export of any filtered view; printable report since v1.4) |
| O6 | Plain-English insight (GenAI) | AI answers that cite only real data | Every answer shows the data used; tests check named items exist in it |
| O7 | Usable by everyone | Accessibility and responsiveness | WCAG 2.2 AA automated checks: 0 violations; works on desktop, tablet, phone |

## 3. Scope

| In scope | Out of scope (candidates for Phase 2) |
|---|---|
| Web dashboard: KPIs, trends, stock by category and location | Live integration with ERP / WMS systems (demo uses a seeded database) |
| Inventory explorer: search, filter, sort, paginate, CSV export | PDF export |
| Product detail: stock per location, days of cover, suggested reorder quantity, 90-day history | Backorder tracking, purchase-order creation |
| Alerts center: automatic low / out-of-stock / overstock alerts; acknowledge and resolve | Email / SMS / Slack alert notifications |
| AI Insights: daily summary and "Ask your inventory" chat, grounded in app data | Forecasting / demand prediction |
| Role-based access: Inventory Planner, Store Manager, Operations Head | Single sign-on (SSO), user administration screens |
| Demo data: 18 locations (5 warehouses, 13 stores), 180 products, 90 days of movements | Physical stock counts (needed for an Inventory Accuracy KPI) |
| Automated tests, accessibility checks, technical and user documentation | Production hosting, monitoring and backups (documented, not set up) |

**Scope update (v1.4.0, 15 Dec 2026).** Three Phase 2 candidates above were pulled into scope once the
core was stable, because they turn "seeing problems" into "acting on them":

- **Print / save as PDF**: a one-page stock report (Reports page) printed through the browser.
- **Purchase-order drafts** (not live purchase orders): draft orders grouped by supplier, minus what
  suggested stock **transfers** between locations already cover, downloadable as Excel or CSV.
- **Alert notifications** by email (SMTP) or a Slack / Teams-style chat webhook, with an in-app outbox
  when neither is configured. SMS / WhatsApp are not built.

Also added in v1.4: a Home page with a "Needs action today" panel, stock import from CSV / Excel
(preview, then apply), an activity log, a region filter and Excel export. Still out of scope (they need
accounts or people outside the project): hosting with HTTPS, PostgreSQL, Finance sign-off of the KPI
formulas and live Claude answers.

**Scope update (v1.5.0, 18 Dec 2026): Phase 2.** The remaining Phase 2 candidates that the project can
build on its own are now delivered:

| Phase 2 item | Delivered in v1.5 | Still needs the outside world |
|---|---|---|
| Live ERP / WMS integration | ✅ Scheduled data sync of stock movements (every 15 min), off by default; a simulated demo feed or a real `ERP_URL`; bad rows kept with the reason; run history and **Sync now** on Admin → Data sync; a stale-data banner when the sync falls behind | 🟡 The real ERP feed: the HTTP source is tested only against a fake endpoint (risk R-01) |
| Backorder tracking | ✅ Act → Backorders: open orders oldest first, fulfilled automatically when stock covers them, or by hand (Planner, Ops Head) | — |
| Forecasting / demand prediction | ✅ 28-day demand forecast on the product page, with suggested reorder point and max stock per location; nothing changes until a Planner presses **Apply** | 🟡 Real supplier lead times (fixed at 7 days warehouse, 3 days store for now) |
| Production hosting, monitoring and backups | ✅ PostgreSQL 16, `Dockerfile` and `docker-compose.yml` (database, app, HTTPS proxy, nightly backups kept 14 days), `GET /api/health` ([DEPLOYMENT.md](../DEPLOYMENT.md)) | 🟡 A real server and domain (the Docker setup is tested on a test machine: fresh install, HTTPS, backup restore, upgrade) |

Also added in v1.5: a **Stockout rate** KPI (7th card on Home) and a **custom date range** for the value
trend and product charts. Still out of scope: SSO and user administration screens, physical stock counts
(Inventory Accuracy KPI), SMS / WhatsApp alerts and live purchase orders. Finance sign-off of the KPI
formulas is still needed.

## 4. Deliverables

| # | Deliverable | Where |
|---|---|---|
| 1 | Working application (client + API + database + AI) | Git repository |
| 2 | Planning documents: this charter, SRS and KPI dictionary | `docs/deliverables/01`, `02` |
| 3 | Design documents: architecture, data dictionary, API, UI spec | `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/deliverables/03`, `04` |
| 4 | QA test plan with reconciliation proof | `docs/deliverables/06` |
| 5 | Handover: README, runbook, user manual | `README.md`, `docs/deliverables/07`, `08` |
| 6 | Final report and demo presentation | `docs/deliverables/09` |

## 5. Milestone timeline (4 weeks)

Two milestones a week.

| Week | Milestone | Exit criteria |
|---|---|---|
| 1 | Kick-off, charter, requirements; project setup | Charter and SRS reviewed; repo runs `npm run dev` and `npm test` |
| 1 | Database schema and realistic seed data | 2,253 inventory items (warehouses stock every product, each store its own range) and 90 days of movements load with one command |
| 2 | Backend API, login, role-based access, API tests | All endpoints documented and tested; Managers restricted to their store |
| 2 | Design system and app shell (login, layout, components) | Reusable components catalogued; works on desktop and mobile |
| 3 | Dashboard, Inventory explorer, Product detail | Pages working on real data; CSV export |
| 3 | Alerts center; AI Insights (offline provider) | Alerts generated and actionable; AI answers show their data |
| 4 | Real LLM provider; polish (accessibility, performance, error states) | 0 accessibility violations; LLM fallback tested |
| 4 | QA and reconciliation, documentation, handover, final presentation | Reconciliation at 0% variance; all 9 deliverables submitted |

## 6. Stakeholders and roles

| Stakeholder | Role in project | Uses the dashboard as |
|---|---|---|
| [Manager Name] | Sponsor; approves scope and final delivery | Operations Head |
| Harish | Mentor: technical guidance, code and design reviews | — |
| Meera | Product owner: priorities, acceptance of each deliverable | Operations Head |
| Inventory planning team | Requirements, UAT testing, KPI validation | Inventory Planner |
| Store managers | Requirements for the store view, UAT | Store Manager |
| Finance | Validates KPI formulas (turnover, stock value) | Report consumer |
| [Intern Name] | Builds, tests and documents the system | — |

## 7. Assumptions, constraints and risks (summary)

- **Data:** the demo uses a simulated, deterministic dataset. The ERP/WMS sync is built (v1.5) but off by default and not yet connected to the real ERP.
- **AI:** works offline by default; the real LLM (Claude) needs an API key, has a cost per request, and its answers must be reviewed before acting.
- **Hosting:** runs locally; the production setup (PostgreSQL, Docker Compose, HTTPS, backups) is built and documented in [DEPLOYMENT.md](../DEPLOYMENT.md) (v1.5), but no server is provisioned yet.
- Detailed risks are tracked in the Risk Log (`docs/deliverables/05`).

## 8. Sign-off

| Name | Role | Decision | Signature | Date |
|---|---|---|---|---|
| [Manager Name] | Sponsor | ☐ Approved ☐ Changes requested | | |
| Harish | Technical mentor | ☐ Approved ☐ Changes requested | | |
| Meera | Product owner | ☐ Approved ☐ Changes requested | | |
| [Intern Name] | Author | Submitted | | |
