# High-Level Design (HLD)

| | |
|---|---|
| **Document** | High-Level Design (HLD) |
| **System** | Inventory Visibility Dashboard, version 1.5.0 |
| **Author** | Sandeep Godugu |
| **Version / Date** | 1.0 / 18 Dec 2026 |
| **Reviewers** | Mentor: Harish · Product owner: Meera |
| **Status** | Draft for review |

This HLD describes how the Inventory Visibility Dashboard is built: its parts and what each one does, the
main flows, the data, security and deployment, and how the design meets the quality targets. It is written
for reviewing the design. Module detail (tables and columns, every endpoint, function-level logic) is in
the [LLD](04-LLD.md), and the quality targets themselves are in the [NFR document](05-NFR.md). It draws
on [ARCHITECTURE.md](../ARCHITECTURE.md), [DECISIONS.md](../DECISIONS.md), [DEPLOYMENT.md](../DEPLOYMENT.md),
[AI_FEATURE.md](../AI_FEATURE.md), [API.md](../API.md), the
[data dictionary and sync strategy](../deliverables/03-data-dictionary-and-sync.md) and the code. Where a
document and the code disagree, this HLD follows the code.

**Status legend:** ✅ built · 🟡 partly built · ⏭ not built.

---

## 1. Purpose, scope and audience

| | |
|---|---|
| **Purpose** | One picture of the version 1.5.0 design: the parts, how they work together, why they were chosen and where the limits are |
| **In scope** | Web app, API, database, scheduled jobs, AI assistant, alert notifications, ERP/WMS data sync, production stack (Docker Compose) |
| **Out of scope** | Requirements ([PRD](01-PRD.md), [User Stories](02-User-Stories.md)); modules, tables and endpoints ([LLD](04-LLD.md)); quality targets ([NFR](05-NFR.md)); screen layouts ([UI spec](../deliverables/04-ui-dashboard-spec.md)) |
| **Audience** | Engineering lead, mentor and reviewers; the product owner for context |

**The system at a glance** (version 1.5.0 with the demo data):

| Item | Value |
|---|---|
| Users and roles | 20 users in 3 roles: 1 Inventory Planner, 1 Operations Head, 18 Store Managers (one per location) |
| Stock | 18 locations (5 warehouses, 13 stores), 180 products, 2,253 stock lines, 2,14,034 stock movements over 90 days |
| Web app | 12 menu pages in three groups (Overview, Act, Admin), plus the product page |
| API | 40 documented endpoints under `/api` |
| Database | 11 tables; SQLite in development, PostgreSQL 16 in production |
| Scheduled work | Alert check every 5 minutes; ERP/WMS sync every 15 minutes (off by default); nightly backup (production) |
| Tests | 368 automated tests (262 server, 106 client), all passing; the server tests also pass on PostgreSQL 16.6 |

## 2. System context

People use the dashboard in a browser. A few outside systems can be connected, and every one of them is
optional: with none set up, the app runs on its own database, the offline AI assistant writes the answers,
and alert digests wait in an in-app outbox.

```mermaid
flowchart LR
    P["Inventory Planner<br/>all locations"]
    O["Operations Head<br/>all locations"]
    M["18 Store Managers<br/>own location only"]
    SYS["Inventory Visibility Dashboard<br/>web app · API · database · jobs"]
    ERP["ERP / WMS<br/>optional"]
    MAIL["Mail server<br/>optional"]
    HOOK["Chat webhook<br/>optional"]
    CL["Anthropic API (Claude)<br/>optional"]
    MON["Uptime monitor<br/>not set up yet"]

    P -->|"browser"| SYS
    O -->|"browser"| SYS
    M -->|"browser"| SYS
    SYS -->|"GET movements since the cursor<br/>every 15 min"| ERP
    SYS -->|"alert digest (SMTP)"| MAIL
    SYS -->|"alert digest (JSON)"| HOOK
    SYS -->|"question + facts"| CL
    MON -->|"GET /api/health"| SYS
```

Arrows point from the side that starts the call. The app pulls from the ERP/WMS; nothing outside calls
into the app except browsers and the health check.

### 2.1 Users and roles

| Role | Users (demo) | Sees | May act |
|---|---|---|---|
| Inventory Planner | 1 | All 18 locations; location and region filter | Resolve alerts, approve transfers, fulfil backorders, apply suggested stock levels, import stock, manage notifications, run the data sync, read the activity log |
| Operations Head | 1 | Same as the Planner | Same as the Planner |
| Store Manager | 18, one per location | Their own location only: the location filter is locked and there is no region filter | View and export, acknowledge alerts. No approvals and no Admin pages |

The role and location travel inside the signed session token, and the server checks them on every
request (§8).

### 2.2 Outside systems

| System | In / out | How | Needed? | Status |
|---|---|---|---|---|
| ERP / WMS | In: stock movements | The app calls `GET ERP_URL?since=<cursor>` over HTTPS, with an optional bearer token (`ERP_API_KEY`) | Optional (`SYNC_SOURCE=http`). `SYNC_SOURCE=simulated` is a built-in demo feed | 🟡 Built; tested with the simulated feed and a fake endpoint, never the real ERP (R-01) |
| Mail server | Out: alert digests | SMTP through `nodemailer` (`SMTP_URL`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO`) | Optional | 🟡 Built; no mail account set up yet (R-16) |
| Chat webhook | Out: alert digests | HTTPS `POST` of JSON `{ text }` to `ALERT_WEBHOOK_URL` (Slack / Teams style) | Optional | 🟡 Built; no webhook set up yet (R-16) |
| Anthropic API | Out: the question and server-chosen facts. In: the wording | Official SDK `@anthropic-ai/sdk`, model `LLM_MODEL` (default `claude-opus-5-5`) | Optional (`AI_PROVIDER=llm` and `ANTHROPIC_API_KEY`) | 🟡 Built; tested with a fake API; no key yet, so the offline assistant answers |
| Stock files | In: CSV or Excel stock counts. Out: CSV and Excel downloads | Through the browser: Import stock, Inventory export, purchase-order drafts | — | ✅ |
| Let's Encrypt | Out: certificate requests | Caddy gets and renews a certificate for `SITE_ADDRESS` when it is a real domain | Production with a domain | ⏭ No domain yet; Caddy's local certificate tested |
| Uptime monitor | In: health checks | `GET /api/health`, no login | Recommended for production | ⏭ Not set up (no server yet) |

## 3. Architecture overview

```mermaid
flowchart LR
    subgraph BROWSER["Browser"]
        SPA["React app<br/>pages · TanStack Query cache<br/>lib/api.ts sends the session cookie"]
    end

    subgraph APP["App process: Node.js"]
        MW["Middleware<br/>helmet · CORS · body limits<br/>requireAuth · requireRole"]
        RT["16 route modules<br/>Zod · location scope · may-act check"]
        SV["Services<br/>stock rules · KPIs · alerts · transfers<br/>purchase orders · backorders · forecast<br/>import · analytics · audit"]
        AIS["AI service<br/>interpret · fetch facts · write"]
        NS["Notification service<br/>email · webhook · outbox"]
        SYN["Sync service<br/>simulated or HTTP source"]
        JOB["Timers<br/>alert check every 5 min<br/>data sync every 15 min, if on"]
        STATIC["Built web app<br/>static files (production)"]
    end

    PX["Caddy proxy (production)<br/>HTTPS · redirect · gzip"]
    DB[("Database through Prisma<br/>SQLite (development)<br/>PostgreSQL 16 (production)")]
    BK["Backup container<br/>pg_dump every night"]
    ERP(["ERP / WMS"])
    MAIL(["Mail server · chat webhook"])
    CL(["Anthropic API"])

    SPA -->|"/api/... with the cookie"| PX
    PX --> MW
    PX --> STATIC
    MW --> RT
    RT --> SV
    RT --> AIS
    RT --> SYN
    AIS --> SV
    JOB --> SV
    JOB --> NS
    JOB --> SYN
    SYN --> SV
    SV --> DB
    NS --> DB
    SYN --> DB
    BK --> DB
    SYN -.->|"optional"| ERP
    NS -.->|"optional"| MAIL
    AIS -.->|"optional"| CL
```

In development there is no proxy: the Vite dev server serves the web app on port 5173 and forwards `/api`
to the API on port 4000 (§9.1).

### 3.1 Building blocks

| Block | Technology | Responsibility | Runs in |
|---|---|---|---|
| Web app (`client/`) | React 18, Vite, Tailwind, TanStack Query, Recharts | Sign-in, 12 menu pages and the product page, the location and region filter, charts, downloads, the stale-data banner | The browser. Served by Vite in development, by the API in production |
| API (`server/`) | Node.js, Express 4, Zod | 40 endpoints under `/api`: authentication, role and location checks, validation, JSON answers | App process |
| Services (`server/src/services/`) | TypeScript, Prisma | All business logic: stock rules, KPIs, alerts, transfers, purchase-order drafts, backorders, forecast, import, analytics, activity log | App process |
| AI service (`services/ai/`) | Keyword rules; offline writer or Claude | Read a question, fetch the facts through the services, have them put into words | App process (the Claude call is optional) |
| Notification service | `nodemailer`, `fetch` | One digest per alert check by email and/or webhook, or kept in the outbox | App process |
| Data sync (`services/sync/`) | `fetch` (HTTP source), Zod | Load stock movements from the ERP/WMS, set bad rows aside, log every run | App process (off by default) |
| Scheduled jobs | `setInterval` in `server/src/index.ts` | Alert check every 5 minutes (with the digest and backorder fulfilment); data sync every `SYNC_INTERVAL_MINUTES` | App process |
| Database | Prisma 5.22 on SQLite or PostgreSQL 16 | 11 tables: reference data, stock, alerts, backorders, activity log, notifications, sync runs | A local file (development); the `db` container (production) |
| HTTPS proxy | Caddy 2 | HTTPS with automatic certificates, HTTP to HTTPS redirect, gzip, HSTS on a public domain, JSON access logs | The `proxy` container (production) |
| Backup | `pg_dump` in a `postgres:16-alpine` container, `deploy/backup.sh` | A dump on first start, then one every night, kept 14 days | The `backup` container (production) |

### 3.2 Architectural style

- **One deployable app.** The API, the scheduled jobs and, in production, the built web app run in one
  Node.js process. There are no queues or separate workers.
- **Layers on the server.** Middleware → thin routes (validate → scope → call a service → JSON) →
  services (all business logic, no Express code) → Prisma. Routes stay about five lines; services are
  tested without HTTP.
- **Pure functions for rules and maths** (`stockRules`, `kpiCalculations`, `inventoryMetrics`,
  `planAlertChanges`, `forecast`). The seed, the API, the alert job and the AI share them, so every page
  shows the same numbers.
- **Calculated, not stored.** Stock status is worked out on every read
  ([D-05](../DECISIONS.md#d-05-stock-status-is-calculated-never-stored)). Past stock levels are rebuilt by
  undoing signed movements day by day ([D-06](../DECISIONS.md#d-06-seeded-90-day-simulation-not-random-snapshots)).
- **One origin.** The browser only calls `/api` on the address it loaded the app from, so the session
  cookie can be `SameSite=Strict` ([D-17](../DECISIONS.md#d-17-session-in-an-httponly-cookie)).
- **Writes in one transaction.** Every action that changes stock saves its movements, stock levels,
  alert changes and activity-log row together, or nothing at all.

## 4. Technology stack

| Layer | Choice | Why | Decision |
|---|---|---|---|
| Repository | One repo, npm workspaces `client/` and `server/` | One install and one commit per feature for one developer | [D-01](../DECISIONS.md#d-01-one-repository-two-npm-workspaces) |
| Web app | React 18 single-page app, Vite 8, Tailwind 3, React Router 7 | An internal tool behind a login needs no server rendering; the static build can be hosted anywhere | [D-02](../DECISIONS.md#d-02-react--vite-single-page-app-not-nextjs) |
| Server data in the browser | TanStack Query 5 | Caching, loading and error states and refetching in one place | D-02 |
| Charts | Recharts 2 | Trend, category, location, ageing and forecast charts in React | D-02 |
| API | Express 4, TypeScript 5 | Few concepts for reviewers; thin routes with the logic in services; speed is not the limit (KPIs take 0.22 s, mostly database work) | [D-03](../DECISIONS.md#d-03-express-not-nestjs) |
| Validation | Zod 4 | Every query string, body and setting is checked, with one error format | — |
| Data access | Prisma 5.22 | Typed client and migrations | [D-04](../DECISIONS.md#d-04-sqlite-via-prisma-for-the-mvp-postgresql-later) |
| Database | SQLite (development), PostgreSQL 16 (production) | One-command local setup; a server database with backups in production; one schema, the PostgreSQL copy generated | D-04, [D-24](../DECISIONS.md#d-24-postgresql-through-a-generated-schema-sqlite-stays-for-development) |
| Sign-in | JWT (HS256, `jsonwebtoken`) in an httpOnly cookie; `bcryptjs` hashes | Page scripts cannot read the session; no session table | D-17 (replaces [D-08](../DECISIONS.md#d-08-jwt-bearer-token-in-localstorage-for-the-mvp)) |
| AI | Keyword interpreter; offline writer by default; Claude through `@anthropic-ai/sdk` | Works offline and free, and is testable; Claude only words the facts the server chose | [D-10](../DECISIONS.md#d-10-ai-is-grounded-by-construction-the-server-picks-the-facts), [D-11](../DECISIONS.md#d-11-rule-based-question-interpreter-not-llm-tool-calling), [D-12](../DECISIONS.md#d-12-offline-writer-by-default-claude-optional-with-fallback) |
| Spreadsheets | `exceljs` 4 and a small CSV writer | Excel and CSV downloads; reading uploaded stock files | — |
| Email | `nodemailer` 6 | SMTP digests, with the outbox as fallback | [D-19](../DECISIONS.md#d-19-notifications-with-an-outbox-fallback) |
| HTTP hardening | `helmet` 8, `cors` | Security headers; only the web app's origin may call the API with credentials | — |
| API contract | Hand-written OpenAPI 3.1, checked by a contract test | A machine-readable spec that cannot drift from the routes | [D-13](../DECISIONS.md#d-13-hand-written-openapi-checked-by-a-contract-test) |
| Tests | Vitest 5, Supertest 7, Testing Library, axe-core | 368 automated tests, including accessibility checks | — |
| Runtime | Node.js 20 or later; Node 22 in the Docker image | — | — |
| Production | Docker Compose: `postgres:16-alpine`, the app image, `caddy:2-alpine`, a backup container | One-command start, automatic HTTPS, nightly backups | D-24 |

## 5. Main components

### 5.1 Web app (`client/`)

- **Entry (`main.tsx`).** Providers for the TanStack Query cache (data counts as fresh for 30 s, one retry
  except on 4xx answers, no refetch on window focus), the router, toasts and the signed-in user.
- **Routes (`App.tsx`).** Every signed-in page is code-split with `React.lazy`, guarded by `RequireAuth`
  and wrapped in the location and region filter (`state/LocationScope.tsx`).
- **Shell (`components/layout/`).** Sidebar or mobile drawer, top bar with the filters and data freshness,
  the stale-data banner, a skip link, and an error boundary around each page.
- **One HTTP client (`lib/api.ts`).** Sends the session cookie, turns `{ error: { code, message } }` into
  typed errors, and signs the user out on any `401`.
- **Data hooks (`api/`).** One file per feature. The filters (location, region and the page's own) are
  part of each query's cache key, so changing a filter fetches new data and going back to an earlier one
  is instant.
- **Menu (`components/layout/navigation.ts`).** Defined once and filtered by role. The server enforces the
  same rules; the menu only hides what a role cannot use.

| Menu group | Page (route) | Who sees it | What it is for | API areas used |
|---|---|---|---|---|
| Overview | Home (`/`) | All | KPI cards, trends, "Needs action today", stock ageing, regions, top 5 at-risk items | dashboard, analytics, transfers, purchase orders, alerts, backorders, status |
| Overview | Inventory (`/inventory`) and product pages (`/products/:id`) | All | Search, filter, sort and export; product detail with movements, demand forecast and **Apply** | inventory, products, categories, backorders |
| Overview | Alerts (`/alerts`) | All | Acknowledge and resolve alerts | alerts |
| Overview | AI Insights (`/ai`) | All | Daily summary and "Ask your inventory" | ai |
| Act | Transfers (`/transfers`) | All (Managers: moves to or from their location) | Suggested moves; approve (Planner, Ops Head) | transfers |
| Act | Purchase orders (`/purchase-orders`) | All (scoped) | Draft orders by supplier; Excel and CSV | purchase orders |
| Act | Backorders (`/backorders`) | All (scoped) | Customer orders waiting for stock; fulfil (Planner, Ops Head) | backorders |
| Act | Reports (`/reports`) | All (scoped) | One-page stock report; print or save as PDF in the browser | dashboard, analytics, transfers, purchase orders |
| Admin | Import stock (`/import`) | Planner, Ops Head | Upload, preview, apply | import |
| Admin | Notifications (`/notifications`) | Planner, Ops Head | Channel status, history, test message | notifications |
| Admin | Data sync (`/sync`) | Planner, Ops Head | Sync status, run history, rejected rows, **Sync now** | sync, status |
| Admin | Activity log (`/activity`) | Planner, Ops Head | Who did what, and when | audit |

Outside the menu: `/login`, `/styleguide` (the design-system catalogue) and a 404 page. Two things refresh
on their own every 60 s: data freshness (`/status/freshness`, which drives the stale-data banner) and the
Data sync page. Everything else loads when a page opens, on **Refresh**, or after an action: a transfer,
an applied import, a fulfilled backorder, an applied forecast or **Sync now** refreshes all cached data.

### 5.2 API server (`server/`)

A request passes these steps in order (`app.ts`, `routes/index.ts`):

1. `helmet` security headers.
2. CORS: only `CORS_ORIGIN`, with credentials.
3. JSON body parser: 3 MB on `/api/import`, 100 kB everywhere else.
4. `GET /api/health` (public).
5. `/api/auth`: sign-in and sign-out are public; `me` needs a session.
6. `requireAuth` and `requireRole` (any of the three roles) guard every router mounted after them, so a new
   route cannot forget authentication.
7. The feature routers: validate with Zod → resolve the location scope → check "may act" where needed →
   call a service → JSON.
8. In production only: the built web app as static files, and `index.html` for any other non-API path.
9. The 404 handler, then the error handler: one error shape, `{ "error": { "code", "message" } }`. The
   details of a `500` are logged, never sent.

| Area | Route module | Services | Main tables | Who may use it |
|---|---|---|---|---|
| Sign-in | `auth.ts` | `authService`, `auditService` | User, AuditLog | Sign-in and sign-out public |
| KPIs and trends | `dashboard.ts` | `dashboardService`, `kpiCalculations`, `inventoryService` | InventoryItem, StockMovement, Product | All, scoped |
| Stock ageing and regions | `analytics.ts` | `analyticsService` | InventoryItem, StockMovement | All, scoped |
| Inventory, exports, Apply forecast | `inventory.ts` | `inventoryService`, `inventoryMetrics`, `forecastService` | InventoryItem, Product, Location, Alert, AuditLog | All, scoped. Apply: Planner, Ops Head |
| Product detail, movements, forecast | `products.ts` | `productService`, `forecastService`, `forecast` | Product, InventoryItem, StockMovement | All, scoped |
| Alerts | `alerts.ts` | `alertService`, `accessScope` | Alert, AuditLog | All, scoped. Resolve: Planner, Ops Head |
| Transfers | `transfers.ts` | `transferService` | InventoryItem, StockMovement, Alert, AuditLog | Suggestions: all, scoped. Approve: Planner, Ops Head |
| Purchase-order drafts | `purchaseOrders.ts` | `purchaseOrderService`, `transferService` | InventoryItem, Product, AuditLog (exports) | All, scoped |
| Backorders | `backorders.ts` | `backorderService` | Backorder, InventoryItem, StockMovement, Alert, AuditLog | All, scoped. Fulfil: Planner, Ops Head |
| Import stock | `import.ts` | `importService` | InventoryItem, StockMovement, Alert, AuditLog | Planner, Ops Head |
| Notifications | `notifications.ts` | `notificationService` | Notification, AuditLog | Planner, Ops Head |
| Activity log | `audit.ts` | `auditService` | AuditLog | Planner, Ops Head |
| Data freshness | `status.ts` | `sync/syncService` | StockMovement, AuditLog, SyncRun | All |
| Data sync | `sync.ts` | `sync/sources`, `sync/syncService` | SyncRun, SyncRejection and the stock tables | Planner, Ops Head |
| Locations and categories | `reference.ts` | `referenceService` | Location, Product | All, scoped |
| AI Insights | `ai.ts` | `services/ai/`, reading through the stock services | Read only | All, scoped; 20 requests a minute per user |
| Health | `app.ts` | — | `SELECT 1` | Public |

Shared building blocks, each kept in one place:

| Building block | File | Used for |
|---|---|---|
| `resolveLocationScope`, `canResolveAlerts` | `services/accessScope.ts` | Role and location rules ([D-09](../DECISIONS.md#d-09-role-and-location-scoping-in-one-server-function)) |
| `assertMayAct` | `services/transferService.ts` | "Planner or Ops Head only" for approvals, Apply, fulfilment and the Admin areas |
| `applyRegion`, `resolveScopeLocationIds` | `services/referenceService.ts`, `services/transferService.ts` | The region filter, intersected with the user's scope so it never widens it |
| `getStockStatus` | `services/stockRules.ts` | Healthy, Low, Out of stock, Overstock: calculated, never stored |
| `loadInventoryRows` | `services/inventoryService.ts` | One enriched row per stock line (available, status, days of cover, suggested reorder), used by every page and the AI |
| `planAlertChanges` | `services/alertService.ts` | Pure alert plan: create, resolve, re-rate ([D-07](../DECISIONS.md#d-07-alerts-synced-by-a-job-with-a-24-h-cooldown)) |
| `recordAudit` | `services/auditService.ts` | One activity-log row per action, in the action's own transaction ([D-18](../DECISIONS.md#d-18-audit-trail-as-an-append-only-table)) |
| `env` | `config/env.ts` | Every setting validated with Zod at start-up; the server refuses to start on a bad value |

### 5.3 Scheduled jobs

| Job | Where | When | What it does | When it fails |
|---|---|---|---|---|
| Alert check | `runAlertSync` in `server/src/index.ts` | At start-up, before the API starts listening, then every 5 minutes | Re-checks every stock line (create, resolve and re-rate alerts in one transaction), sends one digest of the new alerts at or above `NOTIFY_MIN_SEVERITY`, then fulfils open backorders that available stock now covers | The error is logged and the next check runs 5 minutes later. A failed send is saved as `Failed` and never stops the job |
| ERP/WMS data sync | `runDataSync` in `index.ts`, `services/sync/` | Only when `SYNC_SOURCE` is not `off`: at start-up, then every `SYNC_INTERVAL_MINUTES` (15). Also **Sync now** | One run at a time in the process; a timer tick is skipped while a run is busy | The run is saved as `Failed` with the error and keeps the cursor, so the next run tries the same window again |
| Nightly backup | `deploy/backup.sh` in the `backup` container (production) | Once on first start, then every night at about 02:00 UTC (07:30 in India) | `pg_dump` → gzip → the `backups` volume; deletes dumps older than `BACKUP_KEEP_DAYS` (14) | Logged as `[backup] FAILED`; the partial file is removed and the next night tries again. Until the first dump succeeds, it is retried about every 90 s |

The timers use `unref()`, so they never hold the process open when it stops.

### 5.4 Settings that change the design

| Setting | Default | What it changes |
|---|---|---|
| `NODE_ENV` | `development` | `production`: the API also serves the built web app, and the session cookie gets the `Secure` flag |
| `DATABASE_URL` | `file:./dev.db` (SQLite) | A `postgresql://` address switches the one raw SQL query (daily stock totals) to its PostgreSQL version. The Prisma client must be generated for PostgreSQL, as the Docker build does |
| `SYNC_SOURCE` | `off` | `simulated` or `http` schedules the data sync and turns on the stale-data banner. The server refuses to start with `http` and no `ERP_URL` |
| `AI_PROVIDER` | `mock` | `llm` with `ANTHROPIC_API_KEY` sends facts to Claude. Without a key the server logs a warning and stays offline |
| `SMTP_URL` with `ALERT_EMAIL_TO`; `ALERT_WEBHOOK_URL` | empty | Turn on the email and webhook channels. With neither, digests go to the in-app outbox |
| `NOTIFY_MIN_SEVERITY` | `High` | The lowest severity sent in a digest |
| `SEED_DEMO_DATA` (production) | `false` | `true` loads the demo data into an empty database on first start |

The full list, with the production-only settings (`SITE_ADDRESS`, ports, database credentials,
`BACKUP_KEEP_DAYS`), is in [DEPLOYMENT.md §4](../DEPLOYMENT.md#4-settings-reference) and the LLD.

## 6. Key flows

### 6.1 Sign-in and session

```mermaid
sequenceDiagram
    participant B as Browser (AuthContext)
    participant A as API (routes/auth.ts)
    participant S as authService
    participant D as Database

    B->>A: POST /api/auth/login { email, password }
    A->>A: Zod checks the email and password
    A->>S: login(email, password)
    S->>D: find the user by email
    S->>S: bcrypt compare (against a dummy hash when the email is unknown, so timing is the same)
    alt wrong email or password
        S-->>B: 401 "Invalid email or password"
    else match
        S->>D: AuditLog auth.login
        S->>S: sign a JWT, HS256, 8 h (user id, name, email, role, locationId)
        A-->>B: Set-Cookie ivd_token (httpOnly, SameSite=Strict, Path=/api, 8 h, Secure in production) and { token, user }
    end
    Note over B: Keeps the token in memory only and remembers just the name and role, for a fast reload
    B->>A: Every later /api call carries the cookie
    A->>A: requireAuth: Bearer header or cookie, verify signature and expiry, set req.user
    B->>A: After a reload: GET /api/auth/me
    Note over B,A: A 401 from any call signs the user out. POST /api/auth/logout clears the cookie and the browser clears its cache.
```

- The role and location come from the signed token; nothing the browser sends can change them.
- Sign-out is public on purpose, so an expired session can still clear its cookie.
- ⏭ Sign-in attempts are not rate-limited and failed attempts are not recorded (§8, NFR-16).

### 6.2 Loading Home (KPIs)

```mermaid
sequenceDiagram
    participant B as Browser (Home)
    participant A as API
    participant K as dashboardService
    participant I as inventoryService
    participant D as Database

    par KPI cards
        B->>A: GET /api/dashboard/kpis (locationId, region)
    and Charts and tiles
        B->>A: GET /dashboard/trends, /analytics/aging, /analytics/regions
    and Needs action today
        B->>A: GET /transfers/suggestions, /purchase-orders/draft, /alerts, /backorders?status=Open
    end
    A->>A: requireAuth · Zod · resolveLocationScope (Managers get their own location) · region intersected
    A->>K: getKpis(scope)
    K->>I: loadInventoryRows(scope)
    I->>D: stock lines with product and location, units sold per line in the last 30 days
    I-->>K: rows with available, status, days of cover, suggested reorder
    par Stock 30 days ago
        K->>D: net movement per line since 30 days ago, to rewind to the stock back then
    and Daily totals
        K->>D: daily value totals for 60 days, in one SQL query (SQLite or PostgreSQL version)
    and Turnover
        K->>D: cost of goods sold, this period and the one before
    end
    K-->>A: 7 KPI cards, each with its change against 30 days ago, and the top 5 at-risk items
    A-->>B: 200 JSON
    Note over B: Cached per scope and fresh for 30 s. Refresh fetches again. Freshness is polled every 60 s.
```

The seven cards are SKUs in stock, total stock value, low-stock, out-of-stock and overstock items,
inventory turnover and the stockout rate. Every tile loads on its own, so one slow or failed tile does not
block the others.

### 6.3 Alert generation and notifications

```mermaid
flowchart TD
    T["Timer: start-up, then every 5 min"] --> PLAN["alertService.syncAlerts<br/>planAlertChanges (pure): create · resolve · re-rate<br/>one active alert per item, 24 h cooldown after a manual resolve"]
    PLAN --> TX["One transaction: new alerts,<br/>auto-resolved alerts, new severities"]
    TX --> DIG{"New alerts at or above<br/>NOTIFY_MIN_SEVERITY?"}
    DIG -- "no" --> BO
    DIG -- "yes: one digest, High first" --> CH{"Channels set up?"}
    CH -- "SMTP_URL and ALERT_EMAIL_TO" --> EM["Email through nodemailer"]
    CH -- "ALERT_WEBHOOK_URL" --> WH["POST { text } to the webhook<br/>10 s timeout"]
    CH -- "neither" --> OB["In-app outbox"]
    EM --> ROW["One Notification row per attempt:<br/>Sent · Failed (with the error) · Logged"]
    WH --> ROW
    OB --> ROW
    ROW --> BO["Fulfil open backorders that available<br/>stock now covers, oldest first"]
```

- The status rules and severities live in `stockRules.ts`; `planAlertChanges` is pure and unit-tested.
- Every action that changes stock (transfer, import, sync run, backorder fulfilment, forecast **Apply**)
  re-checks the alerts of the lines it touched inside its own transaction (`syncAlertsForItems`), so
  alerts never lag those changes.
- 🟡 **Digest coverage.** Only alerts raised by this 5-minute check go into a digest. An alert raised
  inside one of those actions is saved at once, but the next check finds it already open and does not
  send it. With the data sync switched on, alerts caused by synced stock changes are therefore not sent
  (§13.4).

### 6.4 Approving a transfer

```mermaid
sequenceDiagram
    participant B as Browser (Transfers)
    participant A as API
    participant T as transferService
    participant D as Database (one transaction)

    B->>A: GET /api/transfers/suggestions (scope, region)
    A->>T: suggestions across all locations, kept if from or to is in scope
    T-->>B: shortages matched to surplus elsewhere, each with the reason
    B->>A: POST /api/transfers { productId, fromLocationId, toLocationId, quantity }
    A->>A: requireAuth · Zod · assertMayAct (Planner or Ops Head, else 403)
    A->>T: createTransfer(user, request)
    T->>D: begin, read both stock lines
    T->>T: same location, not stocked at both, or more than available → 400
    T->>D: two Transfer movements sharing one TRF- reference (minus at the source, plus at the destination)
    T->>D: update both on-hand quantities
    T->>D: re-check alerts for both lines
    T->>D: AuditLog transfer.create
    T->>D: commit (any failure rolls everything back)
    A-->>B: 201 { reference, quantity, movedAt, ... }
    Note over B: The browser refreshes all cached data: stock, KPIs, alerts, suggestions
```

A receiver is a Low or Out-of-stock line. It needs enough to get back to its reorder point plus 14 days of
its own sales, but never more than fits under its max stock. A donor is the same product at another
location with available stock above its own reorder point plus 14 days of sales; overstocked donors come
first. There is one suggestion per receiver, rounded down to packs of 5, and a donor's spare units are
never promised twice. The
purchase-order draft subtracts what suggested transfers already cover, so the app never orders what it
can move ([D-16](../DECISIONS.md#d-16-suggest-transfers-before-purchases)). Nothing moves until a person
approves.

### 6.5 Importing stock

1. On **Import stock** (Planner, Ops Head), the browser reads the CSV or Excel file and sends it
   base64-encoded: `POST /api/import/stock { fileName, contentBase64, mode }`. This route alone accepts a
   3 MB JSON body; the decoded file may be at most 2 MB. A template is at `GET /api/import/template.csv`.
2. `importService` reads the sheet (`exceljs` for Excel), matches each row's SKU and location (full name,
   city or a unique start of the name) and labels the row `update`, `new`, `unchanged` or `error`, with a
   message.
3. `mode: "preview"` saves nothing and returns every row with a summary.
4. `mode: "apply"` is refused (`400`, with the preview) unless there are 0 errors. Otherwise, in one
   transaction: create or update the stock lines, write one `Adjustment` movement per changed row (new
   minus current, under one `IMP-` reference), re-check alerts for the touched lines and record
   `import.stock`.
5. The browser refreshes all cached data, and "Data updated N min ago" now counts from the import
   ([D-20](../DECISIONS.md#d-20-import-with-preview-then-apply)).

### 6.6 An ERP/WMS sync run

```mermaid
sequenceDiagram
    participant T as Timer or Sync now
    participant S as syncService
    participant E as Source (simulated or ERP_URL)
    participant D as Database

    T->>S: runSync(source), one run at a time in the process
    S->>D: read the cursor of the last successful run, create a SyncRun (Running)
    S->>E: fetchChanges(cursor)
    Note over S,E: HTTP source: GET ERP_URL?since=cursor, 30 s timeout per call, up to 3 retries (1, 2, 4 s or Retry-After), no retry on a 4xx other than 429
    E-->>S: rows and the next cursor (the run uses at most 5,000 rows)
    S->>D: check each row, reading only: shape, known SKU and location, stocked there, sign matches type, not in the future, stock stays at 0 or above, reference not loaded before
    S->>D: one transaction: movements, on-hand stock, rejected rows with the reason, alert re-check, backorders oldest first
    alt fetch and load succeeded
        S->>D: SyncRun Succeeded with rows read, applied, skipped and rejected, and the new cursor
    else fetch or transaction failed
        S->>D: SyncRun Failed with the error, cursor unchanged
    end
    Note over T,D: Sync now (POST /api/sync/run, Planner or Ops Head) also writes sync.run to the activity log. Scheduled runs are logged in SyncRun and the server log only.
```

- The source sends stock **movements**, not stock levels, so the history every chart is built from stays
  whole ([D-22](../DECISIONS.md#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels)).
- A row whose reference was already loaded for the same product and location is skipped, so a re-run is
  safe. A bad row goes to `SyncRejection` with the reason and the row as sent; the good rows still load.
- The simulated source sends 10 good rows and 2 deliberately bad ones per run, so the rejection queue can
  be seen working.
- `GET /api/status/freshness` reports the last success. When the sync is on and that is older than
  `SYNC_STALE_AFTER_MINUTES` (30), every page shows an amber banner.

### 6.7 An AI question

```mermaid
sequenceDiagram
    participant B as Browser (AI Insights)
    participant A as API (routes/ai.ts)
    participant S as aiService
    participant W as Writer (offline or Claude)

    B->>A: POST /api/ai/ask { question, locationId?, previousQuestion? }
    A->>A: requireAuth · 20 requests a minute per user (else 429) · Zod (3 to 500 characters) · resolveLocationScope
    A->>S: askInventory(question, scope, previousQuestion)
    S->>S: 1. interpret with keyword rules: intent, time window, category, location, products, follow-up
    S->>S: 2. fetch the facts through the same services as the pages, in the user's scope: up to 25 rows, metrics, total matching
    alt help or off-topic
        S->>W: offline writer only, never sent to Claude
    else Claude set up (AI_PROVIDER=llm and a key)
        S->>W: system prompt with the rules, then the question and the facts inside tags
        W-->>S: wording, or on an error, refusal or empty answer the offline writer answers instead, with a notice
    else offline (the default)
        S->>W: facts to the offline writer's templates
    end
    S-->>A: answer, provider, basedOn (the exact facts), understoodAs, suggestions, disclaimer
    A-->>B: 200 JSON
    Note over B: Shown as plain text with a "Based on N items" panel and the "AI-generated: review before acting" label
```

The server decides which data answers a question and fetches it; the model only writes the words
([D-10](../DECISIONS.md#d-10-ai-is-grounded-by-construction-the-server-picks-the-facts)). Transfers,
purchase-order drafts and forecasts are ordinary rules, not AI. The assistant never changes data.

### 6.8 Applying a forecast

```mermaid
sequenceDiagram
    participant B as Browser (Product page)
    participant A as API
    participant F as forecastService
    participant M as forecast.ts (pure maths)
    participant D as Database

    B->>A: GET /api/products/:id/forecast (locationId optional)
    A->>A: requireAuth · resolveLocationScope
    A->>F: getProductForecast(product, scope)
    F->>D: units sold per day per location, last 90 complete days
    F->>M: per location: level (28-day average) × weekday index, error σ
    M-->>F: 28-day forecast, suggested reorder point and max stock
    F-->>B: 28 days actual and 28 days forecast, current and suggested levels per location
    B->>A: POST /api/inventory/:id/apply-forecast (a Planner or Ops Head presses Apply)
    A->>A: assertMayAct (a Store Manager gets 403)
    A->>F: applyForecastLevels(user, stock line)
    F->>F: unknown stock line → 404. Recompute the suggestion (no sales in the last 28 days → 409)
    F->>D: one transaction: new reorder point and max stock, alert re-check, AuditLog inventory.applyForecast
    A-->>B: 200 { before, after }
```

Reorder point = demand over the lead time + 1.65 × σ × √(lead time), for a 95% service level, with a lead
time of 7 days for a warehouse and 3 for a store. Max stock = reorder point + 14 days of demand, rounded up
to packs of 5. Nothing changes until someone presses **Apply**
([D-23](../DECISIONS.md#d-23-forecast-with-a-weekday-seasonal-moving-average)).

## 7. Data architecture

### 7.1 The 11 tables, in groups

| Group | Tables | What they hold |
|---|---|---|
| Reference | Location, Product, User | 18 locations with type, city and region; 180 products with cost, price and supplier; 20 users with their role and, for a Store Manager, their location |
| Stock | InventoryItem, StockMovement | The stock of one product at one location with its reorder point and max stock; every signed change (Inbound, Outbound, Transfer, Adjustment) |
| Work to do | Alert, Backorder | Stock problems to act on; customer orders waiting for stock |
| Records | AuditLog, Notification | Who did what (append-only); every notification attempt |
| Data sync | SyncRun, SyncRejection | One row per sync run; each source row the sync refused, with the reason |

### 7.2 How they relate

```mermaid
erDiagram
    Location ||--o{ InventoryItem : holds
    Product ||--o{ InventoryItem : "stocked as"
    Location ||--o{ StockMovement : records
    Product ||--o{ StockMovement : records
    InventoryItem ||--o{ Alert : raises
    Location ||--o{ Backorder : owes
    Product ||--o{ Backorder : "ordered as"
    Location |o--o{ User : "managed by"
    User |o..o{ AuditLog : "userId, no foreign key"
    SyncRun ||--o{ SyncRejection : refused
    Notification
```

AuditLog and Notification are records of what happened, not part of the stock data, and neither has a
foreign key into it. AuditLog keeps the user's name and role as text, so the history still reads correctly
if a user changes later. A SyncRejection is deleted with its run.

### 7.3 Data design rules

- **Status is calculated, never stored** ([D-05](../DECISIONS.md#d-05-stock-status-is-calculated-never-stored)).
- **Movements are signed changes.** `+50` arrived, `-12` left; a transfer is two rows. Undoing movements
  day by day from today's stock rebuilds any past day, which powers every trend and every "vs 30 days ago"
  comparison ([D-06](../DECISIONS.md#d-06-seeded-90-day-simulation-not-random-snapshots)).
- **Every stock change is a movement.** Transfers (`TRF-`), imports (`IMP-` adjustments), backorder
  fulfilment (`BO-<id>`, outbound) and synced rows (the source's reference) all write movements, so stock,
  history and trends always agree. A forecast **Apply** changes only the reorder point and max stock.
- **A stock line exists only where a location stocks the product.** Warehouses stock all 180 products;
  stores 79 to 150 ([D-14](../DECISIONS.md#d-14-each-store-carries-its-own-range)).
- **Enum-like values are text** (role, status, type, severity). The allowed values live in
  `domain/constants.ts` and are enforced by Zod and the services.
- **Money** is in rupees at cost, stored as `Float`; the schema notes that a production system would store
  whole paise.
- **Indexes for the heavy reads:** two covering indexes on StockMovement for KPI and trend totals
  ([D-15](../DECISIONS.md#d-15-covering-indexes-for-movement-totals)), an index on the movement reference
  for the sync's "already loaded?" check, and one stock line per product and location (unique).

### 7.4 Development and production databases

| | Development | Production |
|---|---|---|
| Database | SQLite file `server/prisma/dev.db` | PostgreSQL 16 (`postgres:16-alpine`), data in the `db-data` volume |
| Schema | `server/prisma/schema.prisma`, the source of truth | `server/prisma/postgres/schema.prisma`, generated by `npm run db:pg:schema`; `npm run db:pg:check` fails if it is out of date |
| Migrations | `server/prisma/migrations` (4) | `server/prisma/postgres/migrations` (1); applied by the app container at every start (`prisma migrate deploy`) |
| Hand-written SQL | The daily-totals query, SQLite version | The same query, PostgreSQL version, chosen from `DATABASE_URL` |
| Data | `npm run seed`: the deterministic demo data, about 1 minute | Empty, unless `SEED_DEMO_DATA=true` on first start; then Import stock or the data sync |
| Backups | Not needed (`npm run seed` rebuilds) | Nightly `pg_dump`, kept 14 days |

All 262 server tests pass on PostgreSQL 16.6, and the PostgreSQL seed gives the same figures as SQLite.

### 7.5 Demo data volumes

From the [data dictionary](../deliverables/03-data-dictionary-and-sync.md) (17 Dec 2026, backorders added 18 Dec 2026):

| Table | Rows |
|---|---|
| Location | 18 (5 warehouses, 13 stores) |
| Product | 180 (6 categories × 30) |
| InventoryItem | 2,253 |
| StockMovement | 2,14,034 over 90 days |
| Alert | 710 (680 active) |
| User | 20 |
| Backorder | 89 (64 open, 25 fulfilled) |
| AuditLog, Notification, SyncRun, SyncRejection | 0 after `npm run seed`; they grow with use |

## 8. Security architecture

### 8.1 Trust boundaries

- **Browser to proxy:** HTTPS in production (Caddy). The browser holds the session only in an httpOnly
  cookie.
- **Proxy to app to database:** the internal Compose network. The app's port 4000 and the database's port
  5432 are not published to the host.
- **App to outside systems:** outbound calls only (ERP/WMS, mail server, webhook, Anthropic API), each
  switched on by a setting. Nothing outside can call into the app except browsers and the health check.
- **App to the AI model:** the model receives facts the server already filtered to the user's scope, and
  the question as data. It never reaches the database.

### 8.2 Controls

| Concern | Design | Status |
|---|---|---|
| Passwords | bcrypt hashes. One "Invalid email or password" message for both mistakes; a dummy hash for unknown emails keeps the timing the same | ✅ (NFR-05) |
| Session | JWT, HS256, signed with `JWT_SECRET` (at least 16 characters, checked at start-up), 8 h (`JWT_EXPIRES_IN`; the cookie itself always lasts 8 h); the payload is checked with Zod on every request. Carried in the httpOnly, `SameSite=Strict` cookie `ivd_token` (Path `/api`, `Secure` in production). A `Bearer` header is also accepted for API clients and wins. The browser never stores the token | ✅ (NFR-05, [D-17](../DECISIONS.md#d-17-session-in-an-httponly-cookie)) |
| Password guessing | `POST /api/auth/login` has no rate limit or lockout, and failed attempts are not recorded | ⏭ (NFR-16) |
| Authorisation | `requireAuth` and `requireRole` guard every router mounted after `/auth`. `resolveLocationScope` forces a Store Manager to their own location (`403` for another; a product or alert outside the scope answers `404`). The region filter is intersected with the scope. `assertMayAct` or `requireRole('Planner', 'OpsHead')` guard approvals, **Apply**, fulfilment, import, notifications, the data sync and the activity log | ✅ (NFR-06, [D-09](../DECISIONS.md#d-09-role-and-location-scoping-in-one-server-function)) |
| Input | Zod on every query string, body and setting; JSON bodies capped at 100 kB (3 MB on `/api/import`, file at most 2 MB); one error shape; a `500` sends no details. An over-size body is refused, but the error handler answers it with `500 INTERNAL_ERROR` instead of `413` | 🟡 (NFR-07, NFR-17) |
| Output | CSV and Excel exports neutralise cells that start with `=`, `+`, `-` or `@`; AI answers are shown as plain text, never HTML | ✅ |
| Headers and origins | `helmet` headers; CORS allows only `CORS_ORIGIN`, with credentials; Caddy drops its `Server` header and sends HSTS (one year) on a public domain only | ✅ (NFR-17) |
| HTTPS | Caddy with automatic certificates; HTTP redirects to HTTPS | 🟡 Run on a test machine with Caddy's local certificate; no public domain yet (NFR-14) |
| Secrets and settings | `server/.env` (development) and the `.env` next to `docker-compose.yml` (production) are git-ignored, and the example files hold no secrets. Compose refuses to start without `POSTGRES_PASSWORD` and `JWT_SECRET`; the server refuses to start on an invalid setting. Notification errors hide SMTP and webhook credentials, and the app never logs passwords or tokens | ✅ (NFR-15) |
| AI | The model sees only facts from the user's permitted locations and no user details; the question sits inside tags and cannot change the rules; 20 requests a minute per user, counted in memory | ✅ (NFR-08, D-10) |
| Activity log | Append-only `AuditLog`, written in the same transaction as the action. 11 actions: `auth.login`, `alert.acknowledge`, `alert.resolve`, `transfer.create`, `purchaseOrder.export`, `export.inventory` (Excel only; the inventory CSV export is not recorded), `import.stock`, `notification.send`, `sync.run` (Sync now only), `backorder.fulfil`, `inventory.applyForecast`. The API offers no way to edit or delete entries | ✅ (NFR-09, D-18) |
| Containers | The app runs as the non-root `node` user and cannot change its own files (they belong to root); an init process passes stop signals on | ✅ |
| Dependencies | `npm audit` reports a moderate advisory in `uuid` (through `exceljs`) in a function the app never calls | ✅ Re-check before go-live (R-14, NFR-18) |
| Privacy | The only personal data is user accounts (name, email, role, location, password hash). Backorders carry an order reference, not customer details. With Claude switched on, the question and the stock facts go to Anthropic, never user details. No retention period is set yet for the activity log, sync history or notifications, and the demo users must be removed at go-live | 🟡 (NFR-26) |

## 9. Deployment architecture

### 9.1 Development

| Part | How it runs |
|---|---|
| Start | `npm run dev` starts the API and the web app together (`concurrently`) |
| API | `tsx watch src/index.ts` on port 4000 (`API_PORT`); restarts on save |
| Web app | Vite dev server on port 5173, reachable on the local network (`host: true`). It forwards `/api` to `http://localhost:4000`, so the browser sees one origin |
| Database | SQLite file `server/prisma/dev.db`, built by `npm run seed` |
| Settings | `server/.env`, created from `server/.env.example` by `npm install` |
| HTTPS | None. The cookie is not `Secure` outside production |

### 9.2 Production: Docker Compose

```mermaid
flowchart LR
    subgraph HOST["One server running Docker Compose"]
        PX["proxy<br/>caddy:2-alpine"]
        APP["app<br/>Node 22, non-root<br/>API + built web app"]
        DB[("db<br/>postgres:16-alpine")]
        BK["backup<br/>postgres:16-alpine<br/>deploy/backup.sh"]
        VDB[("db-data")]
        VBK[("backups")]
        VCD[("caddy-data<br/>caddy-config")]
        PX -->|"HTTP to port 4000<br/>not published"| APP
        APP -->|"port 5432<br/>not published"| DB
        BK -->|"pg_dump"| DB
        DB --- VDB
        BK --- VBK
        PX --- VCD
    end
    U["Browser"] -->|"HTTPS on 443<br/>80 redirects"| PX
    APP -.->|"optional"| EXT(["ERP / WMS · SMTP<br/>chat webhook · Anthropic API"])
    PX -.->|"real domain only"| LE(["Let's Encrypt"])
```

| Container | Image | Job | Health check | Ports | Volumes |
|---|---|---|---|---|---|
| `proxy` | `caddy:2-alpine` | HTTPS with automatic certificates, HTTP to HTTPS redirect, gzip, HSTS on a public domain, JSON access logs. Waits up to 20 s for a restarting app instead of answering 503 | Checks the app's `/api/health` every 10 s | `HTTP_PORT` and `HTTPS_PORT` (default 80 and 443), published | `caddy-data`, `caddy-config` |
| `app` | Built from the `Dockerfile` (`node:22-bookworm-slim`), tagged `inventory-visibility-dashboard:1.5.0` | On start: apply migrations, load the demo data into an empty database if `SEED_DEMO_DATA=true`, then run the API, which also serves the built web app | `curl /api/health` every 30 s (5 s timeout, 40 s start period, 3 retries) | 4000, internal only | None |
| `db` | `postgres:16-alpine` | The database | `pg_isready` every 10 s | 5432, internal only | `db-data` |
| `backup` | `postgres:16-alpine` | `deploy/backup.sh`: a dump on first start and every night at about 02:00 UTC, kept `BACKUP_KEEP_DAYS` (14) days | — | None | `backups` |

All four containers restart unless stopped. Compose starts the app once the database is healthy, and the
backup once the app is healthy, so the first dump is never of an empty database.

### 9.3 Lifecycle

| Step | How | Tested |
|---|---|---|
| First start | Copy `deploy/.env.production.example` to `.env`, fill in the secrets, `docker compose up -d --build` | 18 Dec 2026, empty volumes: every container healthy in about 50 s; the same figures as SQLite |
| Upgrade | `git pull`, `docker compose up -d --build`; migrations run on start and only add or change | 18 Dec 2026: every row kept, "No pending migrations to apply" |
| Stop | An init process passes `SIGTERM` to Node; the server stops taking connections, lets running requests finish (up to 8 s), closes the database connections and exits. Docker waits up to 10 s (`stop_grace_period`). The backup container stops at once; a dump in progress finishes first | 18 Dec 2026: a request in flight got its answer and the app exited with code 0; one still running after 8 s was cut; the backup stopped in 0.3 s |
| Restore | Stop the app, drop and re-create the database, feed a dump to `psql` inside the backup container, start the app ([DEPLOYMENT.md §6](../DEPLOYMENT.md#6-backups-and-restore)) | 18 Dec 2026: a 2.2 MB dump restored in 4 s, and every row count matched |
| Roll back | Check out the previous version and restore the last dump from before the upgrade | Not tested |

**Status:** ✅ built and run end to end on a test machine (Windows 11, Docker Desktop with Docker Engine
29.10, `HTTPS_PORT=8443`). ⏭ No company server or domain yet.

## 10. Integration points

| System | In / out | Protocol and settings | When it is down or sends bad data | Status |
|---|---|---|---|---|
| ERP / WMS | In: movement rows `{ reference, sku, location, type, quantity, timestamp }` and the next cursor | `GET ERP_URL?since=<cursor>` every `SYNC_INTERVAL_MINUTES`; optional bearer `ERP_API_KEY`; 30 s timeout per call; up to 3 retries (1, 2, 4 s, or `Retry-After` up to 5 minutes); no retry on a 4xx other than 429 | The run is `Failed` with the error and keeps the cursor; the app keeps serving the last loaded data, and after `SYNC_STALE_AFTER_MINUTES` (30) every page shows the amber banner. Bad rows are set aside with the reason and never block the good ones | 🟡 Built; tested with the simulated feed and a fake endpoint only (R-01, R-02, R-06) |
| Mail server | Out: one plain-text digest per alert check | SMTP through `nodemailer`: `SMTP_URL` and `ALERT_EMAIL_TO` both needed, `ALERT_EMAIL_FROM` optional | The attempt is saved as `Failed` with the error (credentials removed); the alert job carries on. There is no resend | 🟡 Built; no mail account yet (R-16) |
| Chat webhook | Out: the same digest as JSON `{ text }` | HTTPS `POST` to `ALERT_WEBHOOK_URL`, 10 s timeout; any non-2xx answer counts as failed | Same as the mail server | 🟡 Built; no webhook yet (R-16) |
| Anthropic API | Out: system prompt, question and up to 25 fact rows. In: the wording | `@anthropic-ai/sdk`; `AI_PROVIDER=llm`, `ANTHROPIC_API_KEY`, `LLM_MODEL` (default `claude-opus-5-5`); no streaming | Any error, refusal or empty answer: the offline writer answers from the same facts and the page says so | 🟡 Built; tested with a fake API; no key yet |
| Stock files | In: CSV or Excel up to 2 MB. Out: CSV and Excel downloads | Through the browser; uploads travel as base64 in JSON | A file with any error changes nothing | ✅ |
| Let's Encrypt | Out: certificate requests | Caddy, for `SITE_ADDRESS` when it is a real domain; needs DNS pointing at the server and ports 80 and 443 open | — | ⏭ No domain yet |
| Uptime monitor | In: health checks | `GET /api/health`, no login: `200` when the database answers, `503` when it does not | — | ⏭ Not set up |

**Row cap on the sync.** A run uses at most 5,000 rows of the source's answer but then stores the cursor
the source returned. The data dictionary and runbook say the remaining rows come in the next run; that is
true only if the source sends at most 5,000 rows per answer. Agree a page size with the ERP owner before
go-live (§13.4).

## 11. How the design meets the non-functional needs

The targets are in the [NFR document](05-NFR.md). This table shows which parts of the design serve each
one, and where the design stops.

| Need | NFR | How the design meets it | Limits and gaps |
|---|---|---|---|
| Data freshness | NFR-01, NFR-02 | Pages load current data; Home shows "Data updated N min ago" (amber after 24 h); alerts are re-checked every 5 minutes; when on, the sync loads movements every 15 minutes, and every page warns after 30 minutes without a successful run; freshness is polled every 60 s | The sync is off by default and has not run against the real ERP (R-01) |
| Performance | NFR-03, NFR-04 | Code-split pages (main bundle 86 kB compressed); a 30 s client cache; covering indexes on movements; daily totals summed in SQL; Caddy gzip; static files cached for 1 h. Measured: inventory list 85 ms, KPIs 0.22 s, trends 0.22 s (17 Dec 2026), product forecast 34 ms, backorders 4 ms, custom-range trend 0.21 s (18 Dec 2026), offline AI answer 78 ms | Status filtering happens in memory: fine at 2,253 lines, a SQL view at tens of thousands (D-05) |
| Availability | NFR-19 | Containers restart unless stopped; three health checks (database, app, proxy); Caddy holds requests for up to 20 s while the app restarts; graceful stop; migrations on start | One server and one app instance, no failover. The API starts listening only after the first alert check (and the first sync run, when on) |
| Fault isolation | NFR-21, NFR-12 | One transaction per action; a failed notification never stops the alert job; a bad sync row never blocks the others; a failed sync run keeps its cursor; the AI falls back to the offline writer; each job catches and logs its own errors; each page has an error boundary | 🟡 With the sync on, a slow or silent ERP delays the start: the first run happens before the API listens, each call waits up to 30 s and is retried 3 times, so the API can be down for about 2 minutes (§13.4) |
| Backup and recovery | NFR-20 | A dump on first start and every night at about 02:00 UTC, kept 14 days; a tested restore procedure | ⏭ Dumps stay on the same server until copied off by hand; the restore has not yet been repeated on a real server |
| Capacity | NFR-22 | Sized for the demo data (DEPLOYMENT.md suggests 2 vCPU, 2 GB RAM and 20 GB disk); at most 5,000 rows per sync run | One app instance only: the timers, the sync lock and the AI limit live in the process, so a second instance would run every job twice. AuditLog and SyncRun grow without limit; archiving is a production task (D-18) |
| Monitoring | NFR-23, NFR-09 | `/api/health` (status, version, database and its latency, uptime, AI provider, sync source); container health; logs tagged `[server]`, `[alerts]`, `[notify]`, `[sync]`, `[backorders]`, `[ai]`, `[entrypoint]`, `[backup]`, and Caddy's JSON access logs; sync run history and rejected rows; the stale-data banner; the Activity log; notification history | ⏭ Uptime monitor; ⏭ an alert to support when the sync fails (R-07); ⏭ central log store or metrics |
| Security | NFR-05 to NFR-08, NFR-14 to NFR-18, NFR-26 | See §8 | ⏭ Sign-in rate limit (NFR-16); 🟡 HTTPS on a real domain (NFR-14) |
| Accessibility and browsers | NFR-10, NFR-11, NFR-24 | axe checks in the test suite (0 violations); keyboard use and visible focus; layouts checked at 1440, 1100, 768 and 375 px, with a menu drawer on phones | 🟡 Checked so far in Chromium-based browsers only; Firefox and Safari not checked (NFR-24) |
| Portability | NFR-25 | Development needs only Node 20 or later (SQLite, no database server); production runs on any Docker Engine 24+ with the Compose plugin; one schema for SQLite and PostgreSQL | Tested on Windows 11 with Docker Desktop only. The image sets no time zone, so in production days split at midnight UTC (05:30 in India), not local midnight (§13.4) |
| Maintainability | NFR-13 | Strict TypeScript; 368 tests; the OpenAPI contract test; `npm run db:pg:check`; business logic in services, tested without HTTP | — |
| Task completion | NFR-27 | Not a property of the design; measured in the UAT session | ⏭ UAT pending |

## 12. Design decisions

The full records, with the alternatives rejected, are in [DECISIONS.md](../DECISIONS.md).

| # | Decision | Status | In short |
|---|---|---|---|
| [D-01](../DECISIONS.md#d-01-one-repository-two-npm-workspaces) | One repository, two npm workspaces | Accepted | One install and one commit per feature; client types are mirrored by hand |
| [D-02](../DECISIONS.md#d-02-react--vite-single-page-app-not-nextjs) | React + Vite single-page app, not Next.js | Accepted | No public pages, so no server rendering; static build; pages code-split |
| [D-03](../DECISIONS.md#d-03-express-not-nestjs) | Express, not NestJS | Accepted | Thin routes and logic in services; NestJS adds concepts without less code at this size |
| [D-04](../DECISIONS.md#d-04-sqlite-via-prisma-for-the-mvp-postgresql-later) | SQLite via Prisma for the MVP, PostgreSQL later | Accepted | Runs on a laptop with only Node; one writer is enough for one site |
| [D-05](../DECISIONS.md#d-05-stock-status-is-calculated-never-stored) | Stock status calculated, never stored | Accepted | One source of truth; filtering in memory at this size |
| [D-06](../DECISIONS.md#d-06-seeded-90-day-simulation-not-random-snapshots) | Seeded 90-day simulation | Accepted | Charts, KPIs and days of cover agree; a fixed seed gives the same figures every time |
| [D-07](../DECISIONS.md#d-07-alerts-synced-by-a-job-with-a-24-h-cooldown) | Alerts synced by a job, with a 24 h cooldown | Accepted | Alerts follow stock without a button; they may lag by up to 5 minutes |
| [D-08](../DECISIONS.md#d-08-jwt-bearer-token-in-localstorage-for-the-mvp) | JWT in `localStorage` for the MVP | Superseded by D-17 | — |
| [D-09](../DECISIONS.md#d-09-role-and-location-scoping-in-one-server-function) | Role and location scoping in one server function | Accepted | One place to audit; items outside the scope answer 404 |
| [D-10](../DECISIONS.md#d-10-ai-is-grounded-by-construction-the-server-picks-the-facts) | AI grounded by construction | Accepted | The server picks and fetches the facts (at most 25 rows); the model only writes |
| [D-11](../DECISIONS.md#d-11-rule-based-question-interpreter-not-llm-tool-calling) | Rule-based question interpreter | Accepted, revisit | Offline, free and testable; unusual phrasing can be misread |
| [D-12](../DECISIONS.md#d-12-offline-writer-by-default-claude-optional-with-fallback) | Offline writer by default; Claude optional, with fallback | Accepted | Demos never depend on the network or a key |
| [D-13](../DECISIONS.md#d-13-hand-written-openapi-checked-by-a-contract-test) | Hand-written OpenAPI, checked by a contract test | Accepted | A route change needs a spec change, and the test enforces it |
| [D-14](../DECISIONS.md#d-14-each-store-carries-its-own-range) | Each store carries its own range | Accepted | Warehouses stock all 180 products, stores 79 to 150: 2,253 stock lines |
| [D-15](../DECISIONS.md#d-15-covering-indexes-for-movement-totals) | Covering indexes for movement totals | Accepted | KPIs went from 2.6 s to 0.53 s (0.22 s on v1.4 data); inserts are slower |
| [D-16](../DECISIONS.md#d-16-suggest-transfers-before-purchases) | Suggest transfers before purchases | Accepted | Explainable moves, one donor per receiver; the purchase-order draft orders the rest |
| [D-17](../DECISIONS.md#d-17-session-in-an-httponly-cookie) | Session in an httpOnly cookie | Accepted | Scripts cannot read the session; `SameSite=Strict` instead of CSRF tokens |
| [D-18](../DECISIONS.md#d-18-audit-trail-as-an-append-only-table) | Audit trail as an append-only table | Accepted | Written in the action's transaction; grows without limit |
| [D-19](../DECISIONS.md#d-19-notifications-with-an-outbox-fallback) | Notifications with an outbox fallback | Accepted | Works with no accounts; a failed send never breaks the alert job |
| [D-20](../DECISIONS.md#d-20-import-with-preview-then-apply) | Import with preview, then apply | Accepted | All or nothing; every change is a movement |
| [D-21](../DECISIONS.md#d-21-one-manager-for-every-location) | One manager for every location | Accepted | 20 users and no new role; the scoping code is unchanged |
| [D-22](../DECISIONS.md#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels) | ERP/WMS sync off by default; loads movements | Accepted | The demo figures stay fixed; bad rows are set aside; re-runs are safe |
| [D-23](../DECISIONS.md#d-23-forecast-with-a-weekday-seasonal-moving-average) | Forecast with a weekday-seasonal moving average | Accepted | Explainable on one line; stock levels change only on **Apply** |
| [D-24](../DECISIONS.md#d-24-postgresql-through-a-generated-schema-sqlite-stays-for-development) | PostgreSQL through a generated schema | Accepted | SQLite stays for development; a check script keeps the two schemas in step |

## 13. Constraints, assumptions and technical risks

### 13.1 Constraints

- **No company server or domain.** The production stack has run only on a test machine.
- **No access to the real ERP/WMS.** The sync is proven against a simulated feed and a fake HTTP endpoint.
- **No Anthropic API key, mail account or webhook yet.** The offline assistant writes the answers and
  digests go to the outbox.
- **One developer, a four-week internship** ([Charter §5](../deliverables/01-project-charter.md#5-milestone-timeline-4-weeks)).
- **Prisma ties a schema file to one database provider,** so the PostgreSQL schema is generated (D-24).
- **Past reserved quantities are not stored,** so "30 days ago" figures assume today's reservations (R-05).

### 13.2 Assumptions

- One app instance per database (§11, Capacity).
- The web app and the API are served from one origin. If they are ever split across sites, the cookie and
  CORS settings must be reviewed (D-17).
- The ERP sends movements in the agreed row format, with a cursor, at most 5,000 rows per answer.
- Supplier lead times are 7 days for warehouses and 3 for stores until real ones are recorded (R-18).
- KPI formulas and thresholds stay proposals until Finance signs them off (R-03).

### 13.3 Technical risks from the risk log

Owners, ratings and history are in the [risk log](../deliverables/05-weekly-status-and-risk-log.md).

| ID | Risk | Design response | Status |
|---|---|---|---|
| R-01 | No real ERP/WMS data | Sync built and off by default; tested with a simulated feed and a fake endpoint | Open |
| R-02 | Real ERP data does not match (SKU codes, units, location names) | Every row checked; bad rows kept with the reason and the raw row; a mapping table may still be needed | Open |
| R-05 | Past reserved quantities not stored | Documented approximation | Accepted |
| R-06 | ERP rate limits | Incremental runs every 15 minutes; retries that honour `Retry-After` | Mitigated (confirm with the real ERP) |
| R-07 | Stale data not noticed | Run log, stale-data banner, health check. An alert to support when the sync fails is not built | Mitigated |
| R-08 | SQLite limits under real load | PostgreSQL 16 in production | Mitigated |
| R-09 | LLM cost and rate limits | Per-user limit; summaries cached for 15 minutes; off-topic questions never sent; offline fallback | Mitigated |
| R-14 | Package vulnerabilities | `npm audit`; the `uuid` advisory is not reachable | Mitigated |
| R-15 | A wrong stock file overwrites good figures | Preview, then all-or-nothing apply; Planner and Ops Head only; audited | Mitigated |
| R-16 | Notifications not delivered | Failures stored; outbox; test button | Open |
| R-18 | Forecast uses fixed lead times | Nothing changes until **Apply**; every Apply audited | Open |

### 13.4 Design notes found while writing this HLD

These come from reading the code and are not yet in the risk log.

| Note | Effect | Possible response |
|---|---|---|
| Digest coverage | Alerts raised inside a transfer, import, sync run, backorder fulfilment or forecast **Apply** are saved but never sent in a digest (§6.3) | Send the digest from those paths too, or let the 5-minute check also send alerts created since its last run |
| Sync row cap | If the source returns more than 5,000 rows in one answer, the rest are skipped, because the cursor still moves on (§10) | Agree a page size with the ERP owner, or keep the cursor at the last row used |
| One instance only | The timers, the sync lock and the AI rate limit live in the process | Run one app container; move them to the database or a shared store before adding a second |
| Over-size request body | Answered with `500 INTERNAL_ERROR` instead of `413` (§8.2) | Map the body parser's size error in the error handler |
| Sign-in not limited | Password guessing is unlimited and failed attempts leave no trace (§8.2) | A sign-in rate limit or lockout, and a record of failed attempts (NFR-16) |
| Scheduled sync runs not in the activity log | Only **Sync now** writes `sync.run`; scheduled runs are recorded in the run history and the server log only (§6.6). The SRS (FR-30) and the data dictionary say every run is in the activity log | Record scheduled runs too, or point the requirement at the run history |
| Forecast message | **Apply** with no sales answers "No sales in the last 90 days", but the check is on the last 28 days (§6.8) | Change the message to 28 days |
| Start waits for the first sync | With the sync on, the server runs the first sync before it listens. A silent ERP keeps the API and its health check down for about 2 minutes (30 s per call, 3 retries) | Start listening first, then run the sync in the background |
| No time zone in the image | Days are counted in the server's local time, which is UTC in the container, so daily figures split at 05:30 in India | Set `TZ` (for example `Asia/Kolkata`) in the Docker setup |
| Cookie lifetime fixed | The session cookie always lasts 8 hours, whatever `JWT_EXPIRES_IN` says | Derive the cookie's age from `JWT_EXPIRES_IN` |
| Inventory CSV export not audited | The Excel export writes `export.inventory`; the CSV export writes nothing | Record the CSV export too |

## 14. Related documents

| Document | What it adds |
|---|---|
| [Required Docs index](README.md) | The documents in this pack |
| [01 PRD](01-PRD.md) | The product requirements this design serves |
| [02 User Stories](02-User-Stories.md) | Stories and acceptance criteria |
| [04 LLD](04-LLD.md) | Modules, tables and columns, every endpoint, function-level logic |
| [05 NFR](05-NFR.md) | Quality targets NFR-01 to NFR-27 |
| [ARCHITECTURE.md](../ARCHITECTURE.md) | Folder structure, data model and request flows |
| [DECISIONS.md](../DECISIONS.md) | The decision records D-01 to D-24 |
| [DEPLOYMENT.md](../DEPLOYMENT.md) | Production setup, settings, backups, upgrades, monitoring |
| [AI_FEATURE.md](../AI_FEATURE.md) | The AI pipeline, prompt and limits |
| [API.md](../API.md) and [openapi.json](../openapi.json) | The API contract |
| [Data dictionary and sync strategy](../deliverables/03-data-dictionary-and-sync.md) | Tables, volumes and the sync design |
| [UI and dashboard spec](../deliverables/04-ui-dashboard-spec.md) | Screens and interactions |
| [Risk log](../deliverables/05-weekly-status-and-risk-log.md) | Risks R-01 to R-18 |
| [Handover runbook](../deliverables/07-handover-runbook.md) | Running and supporting the system |
| [TEST_REPORT.md](../TEST_REPORT.md) | Test results and NFR measurements |
| [docker-compose.yml](../../docker-compose.yml), [Dockerfile](../../Dockerfile), [deploy/](../../deploy/) | The production stack itself |
