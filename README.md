# Inventory Visibility Dashboard

One real-time view of stock across every warehouse and store, so operations teams can spot
shortages and overstock early and act on them. Includes an **AI Insights** assistant (the GenAI
feature) that writes plain-English summaries and answers questions using **only** your own
inventory data, and shows the data behind every answer.

It runs fully offline with a built-in rule-based assistant; add an Anthropic API key to use Claude.

![Dashboard](docs/screenshots/dashboard.png)

## Contents

- [Who it's for](#who-its-for)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Demo logins](#demo-logins)
- [Running tests](#running-tests)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Further documentation](#further-documentation)

## Who it's for

| Role | What they do here | What they can see |
|---|---|---|
| **Inventory Planner** | Monitors stock, plans reorders, resolves alerts | All locations |
| **Store Manager** | Watches their own store, acknowledges alerts | Their own location only |
| **Operations Head** | Tracks KPIs and trends, resolves alerts | All locations |

## Features

1. **Login**: branded sign-in, clear errors, show/hide password. The session lives in a secure **httpOnly cookie** (the token is never stored in the browser), with role-based access.
2. **Home**: greeting, data-freshness indicator and 7 KPI cards (including the **stockout rate**) with change vs the last 30 days; a **"Needs action today"** panel (suggested transfers, reorders to place, high-severity alerts, customers waiting); a stock value trend with a **30 / 60 / 90-day or custom date range**; stock health by category and stock by location (click a bar to open those items); **stock ageing** (days of inventory, cash tied up in slow stock); a **regions** summary; top 5 at-risk items. Clicking the logo always returns here.
3. **Inventory explorer**: search, filter (region, location, category, status), sort, paginate, and **export the filtered view to Excel or CSV**. Filters live in the URL, so views can be bookmarked and shared.
4. **Product detail**: stock at each location that carries the product, **days of cover**, **suggested reorder quantity**, closing-stock and daily in/out charts (30/60/90 days or custom dates), a **28-day demand forecast** with **suggested reorder point and max stock** per location (Apply to use them), waiting backorders, recent movements.
5. **Transfers**: suggested moves from locations with surplus to locations that are short, with the reason; approve one (editable quantity) and stock, alerts and the dashboard update at once.
6. **Backorders**: customer orders waiting for stock, oldest first, with the units and sales value waiting; fulfilled automatically as soon as stock covers them, or by hand (Planner, Ops Head).
7. **Purchase orders**: draft orders grouped by supplier for everything at or below its reorder point, minus what transfers already cover; download as **Excel or CSV**, or print.
8. **Reports**: a one-page stock report for the current scope, **printable / saveable as PDF**.
9. **Alerts center**: alerts generated automatically from reorder-point / max-stock rules, grouped by severity, with **Acknowledge** and **Resolve** (Resolve is Planner/OpsHead only). New high-severity alerts are **sent by email or to a chat webhook** when configured, or kept in an in-app outbox.
10. **Import stock** (Planner, Ops Head): upload a CSV or Excel stock file, **preview** every row with clear errors, then apply; each change is recorded as an adjustment.
11. **Data sync** (Planner, Ops Head): stock movements loaded from the ERP / warehouse system on a schedule, with run history, rejected rows and **Sync now**; an amber banner on every page when the data is out of date. Off by default.
12. **Activity log** (Planner, Ops Head): who did what and when: sign-ins, alert actions, transfers, imports, exports, notifications, sync runs, backorders and applied forecasts.
13. **AI Insights**: a daily inventory summary and an "Ask your inventory" chat. Answers use only data from the API, show the data used ("Based on 12 items…"), and carry a visible "review before acting" label.
14. **Role-based access**: Managers only ever see their own location, enforced by the API on every request (a product their store doesn't stock returns "not found"); the menu shows each role only what it may use.

Plus: responsive layout (sidebar becomes a drawer on phones), WCAG 2.2 AA checks with axe (0 violations
on every page), keyboard navigation, skeleton loaders, empty/error states, toasts and code-split pages.

## Screenshots

| | |
|---|---|
| **Login**, with demo accounts<br>![Login](docs/screenshots/login.png) | **Inventory explorer**: low stock, soonest to run out first<br>![Inventory](docs/screenshots/inventory.png) |
| **Alerts center**: grouped by severity<br>![Alerts](docs/screenshots/alerts.png) | **AI Insights**: summary and a grounded answer<br>![AI Insights](docs/screenshots/ai-insights.png) |
| **Transfers**: surplus to shortage, with the reason<br>![Transfers](docs/screenshots/transfers.png) | **Purchase orders**: drafts by supplier, Excel / CSV<br>![Purchase orders](docs/screenshots/purchase-orders.png) |
| **Product detail**<br>![Product](docs/screenshots/product.png) | **Mobile** (Store Manager, locked to one store)<br>![Mobile](docs/screenshots/mobile-dashboard.png) ![Menu](docs/screenshots/mobile-menu.png) |

Re-create them any time with `npm run screenshots` while `npm run dev` is running.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router 7, TanStack Query, Recharts, lucide-react |
| Backend | Node.js 20+, Express 4, TypeScript, Zod (validation) |
| Database | SQLite with Prisma ORM, seed script with 90 days of simulated history |
| Auth | JWT (bcrypt-hashed passwords), role-based access control |
| AI | `AIProvider` interface: offline **mock** provider, or **Claude** via the official Anthropic SDK |
| Testing | Vitest, Supertest, Testing Library, axe-core |

## Getting started

**Requirements:** Node.js 20 or newer (current LTS recommended) and npm. No database server needed.

```bash
npm install      # installs client + server; creates server/.env from server/.env.example
npm run seed     # creates the SQLite database and loads the demo data
npm run dev      # starts the API (http://localhost:4000) and the web app (http://localhost:5173)
```

Open **http://localhost:5173** and sign in with one of the demo logins below (they are not shown on the login page).

`npm run seed` can be re-run any time to reset the demo data (stop `npm run dev` first on Windows;
see [Troubleshooting](#troubleshooting)).

## Demo logins

| Role | Email | Password | Sees |
|---|---|---|---|
| Inventory Planner | `sandeep@demo.local` | `Sandeep@123` | All locations |
| Operations Head | `hinata@demo.local` | `Hinata@123` | All locations |
| Store Manager | `naruto@demo.local` | `Naruto@123` | Bengaluru Indiranagar Store only |

**Every location has its own Store Manager** (20 users in all). Each sees only their own location:
the location filter is locked, there is no region filter and no Admin menu. The email is the
manager's name without spaces, and the password is that name followed by `@123`.

| Location | Manager | Email | Password |
|---|---|---|---|
| Mumbai Central Warehouse | Kakashi | `kakashi@demo.local` | `Kakashi@123` |
| Delhi North Warehouse | Sasuke | `sasuke@demo.local` | `Sasuke@123` |
| Hyderabad Gachibowli Warehouse | Sakura | `sakura@demo.local` | `Sakura@123` |
| Ahmedabad Naroda Warehouse | Shikamaru | `shikamaru@demo.local` | `Shikamaru@123` |
| Lucknow Amausi Warehouse | Itachi | `itachi@demo.local` | `Itachi@123` |
| Bengaluru Indiranagar Store | Naruto | `naruto@demo.local` | `Naruto@123` |
| Chennai T. Nagar Store | Gaara | `gaara@demo.local` | `Gaara@123` |
| Pune Koregaon Park Store | Ino | `ino@demo.local` | `Ino@123` |
| Kolkata Park Street Store | Neji | `neji@demo.local` | `Neji@123` |
| Jaipur MI Road Store | Tsunade | `tsunade@demo.local` | `Tsunade@123` |
| Kochi MG Road Store | Choji | `choji@demo.local` | `Choji@123` |
| Chandigarh Sector 17 Store | Jiraiya | `jiraiya@demo.local` | `Jiraiya@123` |
| Indore Vijay Nagar Store | Tenten | `tenten@demo.local` | `Tenten@123` |
| Surat Adajan Store | Temari | `temari@demo.local` | `Temari@123` |
| Coimbatore RS Puram Store | Kiba | `kiba@demo.local` | `Kiba@123` |
| Nagpur Sitabuldi Store | Shino | `shino@demo.local` | `Shino@123` |
| Bhubaneswar Saheed Nagar Store | Kankuro | `kankuro@demo.local` | `Kankuro@123` |
| Guwahati Paltan Bazaar Store | Rock Lee | `rocklee@demo.local` | `RockLee@123` |

These are demo-only accounts created by the seed script.

**Demo data:** 18 locations (5 warehouses, 13 stores) and 180 products in 6 categories, with no
product name repeated. Warehouses stock every product and each store carries its own range, giving
2,253 stock lines (the Bengaluru store carries 150 products). Also ~214,000 stock movements over
90 days and 680 active alerts. The seed is deterministic: every run produces the same numbers
(reseeding takes about 1 minute). Browse the raw tables with `npm run db:studio -w server`.

## Running tests

```bash
npm test             # all tests: server (Vitest + Supertest) then client (Vitest + Testing Library)
npm run typecheck    # TypeScript checks for both projects
```

- **Server (262 tests):** stock rules, alert generation and cooldown, KPI and planning maths, role
  scoping, CSV escaping, every API route (including transfers, purchase-order drafts, imports, analytics, notifications, the activity log, cookie sign-in, the data sync, backorders, forecasting, custom date ranges and the health check), the seed data (unique product names, 5 warehouses and 13 stores), an **OpenAPI contract test** (every route documented in
  [docs/openapi.json](docs/openapi.json), real responses match it), and the AI feature (question interpretation, grounding,
  prompt building, the Claude provider with a fake network, LLM-failure fallback). API tests run
  against a separate `server/prisma/test.db` that is rebuilt and seeded before each run, so your
  dev data is never touched. The same tests also run on PostgreSQL (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) §9).
- **Client (106 tests):** components, formatting, URL filters, the custom date range, login and cookie sessions, the home page and navigation, alerts, AI, transfers, purchase orders, backorders, data sync and the stale-data banner, reports, import, notifications and activity pages,
  plus automated **axe** accessibility checks.

## Environment variables

All variables live in `server/.env` (created from [`server/.env.example`](server/.env.example), which documents each one).

| Variable | Default | Purpose |
|---|---|---|
| `API_PORT` | `4000` | Port the API listens on (the Vite dev server proxies `/api` to it) |
| `NODE_ENV` | `development` | `development`, `test` or `production` |
| `DATABASE_URL` | `file:./dev.db` | SQLite file, relative to `server/prisma/` |
| `JWT_SECRET` | *(set in .env)* | Secret used to sign login tokens. **At least 16 characters**; use a long random value in production |
| `JWT_EXPIRES_IN` | `8h` | How long a login lasts |
| `CORS_ORIGIN` | `http://localhost:5173` | Browser origin allowed to call the API |
| `AI_PROVIDER` | `mock` | `mock` (offline) or `llm` (Claude) |
| `ANTHROPIC_API_KEY` | *(empty)* | Needed only for `AI_PROVIDER=llm`. Keep it secret |
| `LLM_MODEL` | `claude-opus-5-5` | Claude model used when `AI_PROVIDER=llm` |
| `AI_REQUESTS_PER_MINUTE` | `20` | Per-user limit on AI requests |
| `SMTP_URL` | *(empty)* | Optional. Mail server for alert emails, e.g. `smtps://user:pass@smtp.example.com:465` |
| `ALERT_EMAIL_FROM` / `ALERT_EMAIL_TO` | *(empty)* | Optional. Sender, and comma-separated recipients, of alert emails |
| `ALERT_WEBHOOK_URL` | *(empty)* | Optional. Slack / Teams-style incoming webhook for alert messages |
| `NOTIFY_MIN_SEVERITY` | `High` | Lowest alert severity that triggers a notification |
| `SYNC_SOURCE` | `off` | ERP/WMS data sync: `off`, `simulated` (a demo feed, to see it work) or `http` |
| `SYNC_INTERVAL_MINUTES` | `15` | How often the sync runs |
| `SYNC_STALE_AFTER_MINUTES` | `30` | When the "data may be out of date" banner appears |
| `ERP_URL` / `ERP_API_KEY` | *(empty)* | For `SYNC_SOURCE=http`: the ERP endpoint and an optional bearer token |

With no email or webhook configured, notifications are kept in the in-app outbox (Notifications page).

The server validates these at startup and refuses to start with a clear message if one is invalid.

## Scripts

| Command (from the root) | What it does |
|---|---|
| `npm run dev` | Runs API + web app with live reload |
| `npm run seed` | Resets the database and loads demo data |
| `npm test` | Runs all tests |
| `npm run typecheck` | Type-checks both projects |
| `npm run build` | Production build of both projects |
| `npm run screenshots` | Re-captures the README screenshots (needs `npm run dev` running and Edge or Chrome installed) |
| `npm run db:studio -w server` | Opens Prisma Studio to browse the database |
| `npm run db:pg:schema` / `db:pg:check` | Regenerates / checks the PostgreSQL schema after a schema change |
| `docker compose up -d --build` | Runs the production stack: PostgreSQL, the app, HTTPS, backups ([docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)) |

## Project structure

```
/
├─ client/                React web app (see docs/ARCHITECTURE.md for every folder)
│  └─ src/
│     ├─ api/             TanStack Query hooks, one file per feature
│     ├─ auth/            login state and route guard
│     ├─ components/      design system (ui/), charts, layout
│     ├─ pages/           one folder or file per page
│     └─ lib/             API client, types, formatting
├─ server/                Express API
│  ├─ prisma/             schema, migrations, seed
│  ├─ src/
│  │  ├─ routes/          thin HTTP layer (validate → scope → service → JSON)
│  │  ├─ services/        all business logic, incl. services/ai/
│  │  └─ middleware/      auth, roles, rate limit, error format
│  └─ tests/              unit + API tests
├─ docs/                  architecture, API, AI feature, review checklist, screenshots
└─ scripts/               setup and screenshot helpers
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `EPERM: operation not permitted, rename ... query_engine-windows.dll.node` during `npm install` or `npm run seed` | Windows locks Prisma's engine and the database file while the server runs. Stop `npm run dev`, run the command, start again. |
| `Port 5173/4000 is already in use` | Another copy is running. Stop it, or change `API_PORT` (and the proxy in `client/vite.config.ts`). |
| The app loads but shows "API not reachable" / data errors | Make sure the database exists: `npm run seed`. |
| `Invalid environment configuration` at startup | Fix the variable named in the message in `server/.env` (see `server/.env.example`). |
| AI badge says "Offline assistant" although you want Claude answers | Set `AI_PROVIDER=llm` and `ANTHROPIC_API_KEY` in `server/.env`, then restart the server. Without a key, or if Claude fails, the offline assistant answers instead. |

## Further documentation

Everything someone needs to run this without us, kept in the repo next to the code:

| Need | Document |
|---|---|
| **README**: what it is, how to run it | This file |
| **Requirements**: PRD, user stories, NFRs | [docs/Required Docs/](docs/Required%20Docs/README.md): [PRD](docs/Required%20Docs/01-PRD.md), [User Stories](docs/Required%20Docs/02-User-Stories.md), [NFR](docs/Required%20Docs/05-NFR.md) |
| **Architecture**: HLD, LLD, design decisions | [HLD](docs/Required%20Docs/03-HLD.md) and [LLD](docs/Required%20Docs/04-LLD.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (diagram, folders, data model, request flow), [docs/AI_FEATURE.md](docs/AI_FEATURE.md) (AI pipeline, prompt, grounding) |
| **API spec**: endpoints, errors | [docs/openapi.json](docs/openapi.json) (OpenAPI 3.1, import into Postman or Swagger UI), [docs/API.md](docs/API.md) (guide with real examples) |
| **Deployment**: PostgreSQL, Docker, HTTPS, backups | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| **Runbook**: deploy, monitor, roll back | [docs/deliverables/07-handover-runbook.md](docs/deliverables/07-handover-runbook.md) |
| **Test report**: RTM and NFR results | [docs/TEST_REPORT.md](docs/TEST_REPORT.md), plus test cases, SQL reconciliation and bug log in [deliverable 06](docs/deliverables/06-qa-test-plan-and-reconciliation.md) |
| **Release notes**: changes, known issues | [CHANGELOG.md](CHANGELOG.md) |
| **User guide**: store staff and admins | [docs/deliverables/08-user-manual.md](docs/deliverables/08-user-manual.md) |
| **Decision log**: why we chose X over Y | [docs/DECISIONS.md](docs/DECISIONS.md) |

Also:

- [docs/REVIEW_CHECKLIST.md](docs/REVIEW_CHECKLIST.md): requirement-by-requirement final review
- [docs/deliverables/](docs/deliverables/README.md): the 9 intern deliverables (charter, SRS and KPI dictionary, user stories, data dictionary, UI spec, weekly status and risk log, QA and reconciliation, runbook, user manual, final report and deck)
- [docs/ppt-docs/](docs/ppt-docs/README.md): SDLC document pack in PowerPoint, one professional deck per phase (planning, requirements, design, development, testing, deployment, maintenance, closure) plus an overview
