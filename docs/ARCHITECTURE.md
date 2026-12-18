# Architecture

This document explains how the Inventory Visibility Dashboard is put together: the big picture,
what lives in each folder, how one request flows through the system, and the main design decisions.

| Level | Where |
|---|---|
| **High-level design (HLD)**: components, runtime, external services | §1 The big picture, §1.1 Components (table), §6 Security summary |
| **Low-level design (LLD)**: modules, data model, request flow | §2 Folder structure, §2.1 Server modules and §2.2 Client pages (tables), §3 Data model, §4 Request flows (inventory read, transfer, import, notifications, sign-in, data sync), [AI_FEATURE.md](AI_FEATURE.md) (AI pipeline) |
| **Design decisions** | §5 below (summary), [DECISIONS.md](DECISIONS.md) (full decision log, why X over Y) |
| **API contract** | [API.md](API.md) (guide with examples), [openapi.json](openapi.json) (OpenAPI 3.1) |

## 1. The big picture

```mermaid
flowchart LR
    subgraph Browser["Browser: React app (client/)"]
        UI["Pages & components<br/>(Home, Inventory, Product, Alerts, AI Insights,<br/>Transfers, Purchase orders, Reports,<br/>Import, Notifications, Activity log)"]
        RQ["TanStack Query<br/>(cache + loading states)"]
        APIC["lib/api.ts<br/>(sends the session cookie, parses errors)"]
        UI --> RQ --> APIC
    end

    subgraph Server["API server: Express (server/)"]
        MW["Middleware<br/>helmet · CORS · JSON<br/>requireAuth · requireRole"]
        RT["Routes<br/>validate input (Zod)<br/>apply location scope"]
        SV["Services<br/>business logic<br/>(stock rules, KPIs, alerts, transfers,<br/>purchase orders, import, analytics, audit)"]
        NS["notificationService<br/>email · webhook · outbox"]
        AI["AI service<br/>interpret → fetch facts → write"]
        MW --> RT --> SV
        RT --> AI
        AI --> SV
    end

    DB[("SQLite database<br/>via Prisma ORM")]

    subgraph Providers["AI providers (AIProvider interface)"]
        MOCK["MockAIProvider<br/>offline templates"]
        LLM["LLMProvider<br/>Claude via Anthropic SDK"]
    end

    APIC -- "/api/... + httpOnly cookie ivd_token<br/>(API clients: Bearer header)" --> MW
    SV -- "Prisma queries" --> DB
    AI -- "grounded facts" --> MOCK
    AI -- "grounded facts" --> LLM
    LLM -- "Messages API" --> CLAUDE(["Anthropic API"])

    JOB["Alert sync job<br/>(startup + every 5 min)"] --> SV
    JOB -- "new alerts ≥ NOTIFY_MIN_SEVERITY" --> NS
    NS -- "SMTP (nodemailer), optional" --> MAIL(["Mail server"])
    NS -- "JSON { text }, optional" --> HOOK(["Chat webhook<br/>(Slack / Teams style)"])
    NS -- "Notification rows<br/>(outbox when nothing configured)" --> DB
```

**In one sentence:** the React app calls a REST API; the API checks who you are and what you may
see, then calls services that read and write the SQLite database through Prisma; the AI feature gathers
facts from those same services and hands them to an AI provider (offline or Claude) to put into words.
Since v1.4 the app also *acts*: it approves stock transfers, drafts purchase orders, imports stock
files, records every action in an activity log and sends alert notifications.

### 1.1 Components (HLD)

| Component | Technology | Responsibility | Talks to |
|---|---|---|---|
| Web app | React 18, Vite, TanStack Query, Recharts, Tailwind | Login, 12 menu pages in three groups (Overview / Act / Admin) and the product page (with forecast); region / location filter; charts; custom date ranges; stale-data banner; downloads | API (same origin, session cookie) |
| API server | Express 4, Zod, Prisma | 40 documented endpoints under `/api`; auth, role and location scope; business logic; in production also serves the built web app | Database, AI provider, mail server, webhook, ERP/WMS |
| Database | SQLite via Prisma for development, PostgreSQL 16 in production (11 tables) | Locations, products, stock, movements, alerts, users (20: Planner, Ops Head, one manager per location), activity log, notifications, sync runs and rejected rows, backorders | API only |
| Alert sync job | `setInterval` in `server/src/index.ts` | Re-checks every item at start-up and every 5 min; sends one notification digest for new alerts; fulfils backorders that stock now covers | alertService, notificationService, backorderService |
| ERP/WMS data sync (v1.5, off by default) | `setInterval` in `server/src/index.ts`, `services/sync/` | Every `SYNC_INTERVAL_MINUTES`: fetch new movements from the source (simulated feed or `ERP_URL`), validate, load the good ones, keep the bad ones for review | ERP/WMS over HTTPS (when `SYNC_SOURCE=http`) |
| Production stack (v1.5) | Docker Compose: PostgreSQL 16, the app, Caddy, a backup container | HTTPS with automatic certificates, health checks, nightly `pg_dump` (see [DEPLOYMENT.md](DEPLOYMENT.md)) | — |
| Notification channels (optional) | `nodemailer` (SMTP), HTTPS webhook | Deliver alert digests; without configuration they go to the in-app outbox | External mail server / chat webhook |
| Excel / CSV | `exceljs` (`utils/xlsx.ts`), `utils/csv.ts` | Inventory and purchase-order downloads; reading uploaded stock files | — |
| AI provider | Mock (offline) or Claude (Anthropic SDK) | Turns server-chosen facts into words | Anthropic API (only with a key) |

## 2. Folder structure (one line per folder)

```
/                                   npm workspaces root: shared scripts (dev, test, seed, build)
├─ Dockerfile, docker-compose.yml   production image and stack: PostgreSQL, app, Caddy (HTTPS), backups
├─ deploy/                          container entrypoint, backup script, Caddyfile, .env.production.example
├─ scripts/                         setup helper (creates server/.env), screenshot script, PostgreSQL schema generator
├─ docs/                            these documents and README screenshots
│
├─ server/                          REST API (Express + TypeScript)
│  ├─ prisma/                       database schema, migrations, seed script and seed catalogue
│  │  ├─ migrations/                SQL generated by Prisma that creates the tables (SQLite)
│  │  └─ postgres/                  generated PostgreSQL schema + its own migrations (do not edit by hand)
│  ├─ src/
│  │  ├─ index.ts                   starts the server, the 5-minute alert sync (+ digest, backorders) and the ERP/WMS sync
│  │  ├─ app.ts                     builds the Express app (used by index.ts and the tests)
│  │  ├─ config/                    environment variables, validated with Zod at startup
│  │  ├─ db/                        the shared Prisma client
│  │  ├─ domain/                    allowed values for roles, statuses, alert types…
│  │  ├─ middleware/                auth (JWT from cookie or Bearer header), role checks, AI rate limit, error formatting
│  │  ├─ routes/                    thin HTTP layer: validate → scope → call service → JSON
│  │  ├─ services/                  all business logic (no Express code here)
│  │  │  ├─ ai/                     the GenAI feature: interpreter, facts, prompt, providers
│  │  │  └─ sync/                   ERP/WMS sync: sources (simulated, HTTP) and the run/validate/load service
│  │  ├─ types/                     shared TypeScript types (logged-in user, Express request)
│  │  └─ utils/                     AppError, async handler, CSV, Excel (xlsx.ts) and date helpers
│  └─ tests/                        unit tests and Supertest API tests (separate test database)
│
└─ client/                          web app (React 18 + TypeScript + Vite + Tailwind)
   ├─ public/                       static files (favicon)
   └─ src/
      ├─ main.tsx                   entry point: providers (query cache, router, toasts, auth)
      ├─ App.tsx                    route map; pages are code-split with React.lazy
      ├─ api/                       TanStack Query hooks per feature (dashboard, inventory, alerts, ai,
      │                             transfers, purchaseOrders, importStock, analytics, status, audit, notifications,
      │                             sync, backorders, forecast)
      ├─ auth/                      login state (AuthContext: cookie session, logout) and the RequireAuth route guard
      ├─ state/                     the global location and region switcher (LocationScope)
      ├─ components/
      │  ├─ ui/                     design system: Button, Card, KpiCard, DataTable, ChartCard…
      │  ├─ charts/                 Recharts charts + shared chart theme, legend and tooltip
      │  ├─ layout/                 app shell: sidebar (menu groups), mobile drawer, top bar, stale-data banner, navigation.ts
      │  └─ dashboard/              Home-only pieces (Needs action today, top 5 at-risk, regions, useHomeData)
      ├─ pages/                     one file or folder per page (inventory/, alerts/, ai/, transfers/,
      │                             purchaseOrders/, reports/, import/, notifications/, activity/, backorders/, sync/)
      ├─ hooks/                     small reusable hooks (debounce, page title, persistent state)
      ├─ lib/                       API client, response types, formatting, storage helpers (no tokens)
      └─ test/                      test setup, render helper, accessibility tests
```

### 2.1 Server modules (LLD)

| Route file (`/api/...`) | Service | What it does | Who may use it |
|---|---|---|---|
| `auth.ts` (`/auth/login`, `/auth/logout`, `/auth/me`) | `authService` | Checks the password, signs the JWT, sets / clears the `ivd_token` cookie, audits `auth.login` | Login and logout are public |
| `dashboard.ts` (`/dashboard/kpis`, `/dashboard/trends`) | `dashboardService`, `kpiCalculations` | KPI cards (7, incl. stockout rate) and trends; `region` filter, `days` (7–180) or `from`/`to` (`utils/dateRange.ts`) | All roles (scoped) |
| `inventory.ts` (`/inventory`, `/inventory/export`, `/inventory/export.xlsx`) | `inventoryService`, `inventoryMetrics` | List, CSV and Excel export (exports audited) | All roles (scoped) |
| `products.ts`, `alerts.ts`, `reference.ts`, `ai.ts` | `productService`, `alertService`, `referenceService`, `services/ai/` | Product detail, alerts (acknowledge / resolve audited), locations and categories, AI | All roles (scoped; resolve = Planner / Ops Head) |
| `transfers.ts` (`/transfers/suggestions`, `POST /transfers`) | `transferService` | Suggests surplus → shortage moves; approves one in a transaction | Suggestions: all (Managers: their store); approve: Planner / Ops Head |
| `purchaseOrders.ts` (`/purchase-orders/draft`, `.xlsx`, `.csv`) | `purchaseOrderService` | Draft orders by supplier, minus what transfers cover | All roles (scoped); downloads audited |
| `import.ts` (`/import/template.csv`, `POST /import/stock`) | `importService` | Preview, then apply a CSV / Excel stock file (2 MB max) | Planner / Ops Head |
| `notifications.ts` (`/notifications`, `/settings`, `POST /test`) | `notificationService` | Channel status, history, test message | Planner / Ops Head |
| `audit.ts` (`/audit`) | `auditService` | Activity log, newest first, filter by action | Planner / Ops Head |
| `analytics.ts` (`/analytics/aging`, `/analytics/regions`) | `analyticsService` | Stock ageing (days of inventory, slow stock) and region summary | All roles (scoped) |
| `status.ts` (`/status/freshness`) | `sync/syncService` | When data last changed (movement or import); stale after 24 h; sync freshness for the banner | All roles |
| `products.ts` (`/products/:id/forecast`), `inventory.ts` (`POST /inventory/:id/apply-forecast`) | `forecast` (pure maths), `forecastService` | 28-day demand forecast and suggested reorder point / max stock; apply them (audited) | Read: all (scoped); apply: Planner / Ops Head |
| `backorders.ts` (`/backorders`, `POST /backorders/:id/fulfil`) | `backorderService` | Customer orders waiting for stock; fulfil now (audited); automatic first-in-first-out fulfilment | Read: all (scoped); fulfil: Planner / Ops Head |
| `sync.ts` (`/sync/status`, `/sync/runs`, `/sync/rejections`, `POST /sync/run`) | `sync/sources`, `sync/syncService` | Sync status, run history, rejected rows, run now (audited) | Planner / Ops Head |
| `GET /health` (in `app.ts`) | — | Database check, version, uptime; 200 or 503 | Public |

Planner / Ops Head checks for the new actions go through one helper, `assertMayAct`
(`services/transferService.ts`), or `requireRole('Planner', 'OpsHead')` on the import upload;
a Store Manager gets `403 FORBIDDEN`. Every action worth tracing calls `recordAudit` (inside the
same database transaction when there is one).

### 2.2 Client pages and routes (LLD)

The menu is defined once in `components/layout/navigation.ts` and filtered by role. The logo in
the sidebar and mobile top bar always links to Home (`/`).

| Menu group | Page (route) | Roles |
|---|---|---|
| Overview | Home (`/`), Inventory (`/inventory`, product pages `/products/:id`), Alerts (`/alerts`), AI Insights (`/ai`) | All |
| Act | Transfers (`/transfers`), Purchase orders (`/purchase-orders`), Backorders (`/backorders`), Reports (`/reports`) | All (Managers see their own store; only Planner / Ops Head approve transfers and fulfil backorders) |
| Admin | Import stock (`/import`), Notifications (`/notifications`), Data sync (`/sync`), Activity log (`/activity`) | Planner, Ops Head |

Outside the menu: `/login`, `/styleguide` and a 404 page. The region filter in the top bar is
offered to Planners and Ops Heads only; Store Managers stay locked to their store.

## 3. Data model

```mermaid
erDiagram
    Location ||--o{ InventoryItem : holds
    Product  ||--o{ InventoryItem : "stocked as"
    Location ||--o{ StockMovement : records
    Product  ||--o{ StockMovement : records
    InventoryItem ||--o{ Alert : raises
    Location ||--o{ User : "managed by (one Manager each)"
    User |o--o{ AuditLog : "acted (userId, kept as text too)"
    Location ||--o{ Backorder : "owes"
    Product  ||--o{ Backorder : "ordered"
    SyncRun  ||--o{ SyncRejection : "refused"

    Location { int id string name string type string city string region }
    Product { int id string sku string name string category float unitCost float unitPrice string supplier }
    InventoryItem { int id int quantityOnHand int quantityReserved int reorderPoint int maxStock datetime lastUpdated }
    StockMovement { int id string type int quantity datetime timestamp string reference }
    Alert { int id string type string severity string status datetime createdAt datetime resolvedAt }
    User { int id string name string email string passwordHash string role }
    AuditLog { int id int userId string userName string role string action string entityType string entityId string summary string details datetime createdAt }
    Notification { int id string channel string recipient string subject string body string status string error datetime createdAt }
    Backorder { int id int quantity string customerRef string status datetime createdAt datetime fulfilledAt }
    SyncRun { int id string source string status datetime startedAt datetime finishedAt int rowsRead int rowsApplied int rowsSkipped int rowsRejected string cursor string error }
    SyncRejection { int id string reference string rowJson string reason datetime createdAt }
```

**8 tables.** v1.4 added two (migration `20261216090000_audit_and_notifications`):

- **`AuditLog`**: one append-only row per action (sign-in, alert acknowledge / resolve, transfer,
  import, export, notification). It stores the user's name and role as text, so the history still
  reads correctly if the user changes later. Indexed by time and by action + time
  ([DECISIONS.md D-18](DECISIONS.md#d-18-audit-trail-as-an-append-only-table)).
- **`Notification`**: one row per delivery attempt; `channel` = Email / Webhook / Outbox, `status`
  = Sent / Failed / Logged, with the error text when a send failed
  ([DECISIONS.md D-19](DECISIONS.md#d-19-notifications-with-an-outbox-fallback)).

Neither table has a foreign key to stock data: they are records of what happened, not part of it.

**11 tables.** v1.5 added three (migration `20261218090000_phase2_sync_backorders`):

- **`Backorder`**: a customer order waiting for stock at one location (`Open` / `Fulfilled`). Fulfilling
  one writes an `Outbound` movement with reference `BO-<id>`, so stock and history stay consistent.
- **`SyncRun`**: one row per ERP/WMS sync with its counts, the cursor to continue from, and the error if
  it failed. **`SyncRejection`**: each refused source row, with the reason and the raw row, deleted with
  its run ([DECISIONS.md D-22](DECISIONS.md#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels)).

`StockMovement.reference` gained an index, so the sync can check "already loaded?" quickly. The same
schema runs on PostgreSQL through a generated copy, `prisma/postgres/schema.prisma`
([D-24](DECISIONS.md#d-24-postgresql-through-a-generated-schema-sqlite-stays-for-development)).

Two ideas make the rest of the system simple:

- **Status is calculated, never stored.** `services/stockRules.ts` decides Healthy / Low / Out of
  stock / Overstock from the four numbers on an inventory item, so a status can never get out of date.
- **Movements are signed changes.** `+50` = stock arrived, `-12` = stock left; a transfer is two
  rows (− at source, + at destination). Starting from today's stock and undoing movements day by
  day rebuilds the stock level on any past day. That powers every trend chart and every
  "vs last 30 days" comparison.

An inventory item exists only where a location stocks the product. In the demo data the 5
warehouses stock all 180 products and each of the 13 stores carries its own range (79–150 products),
giving 2,253 stock lines across 18 locations (see [DECISIONS.md D-14](DECISIONS.md#d-14-each-store-carries-its-own-range)). A Store Manager who opens a
product their store doesn't stock gets `404`, the same as any product outside their scope.

### 3.1 Users, roles and locations (access model)

Every location has its own manager. A user is linked to **at most one location**, and products reach a
user only through what that location stocks; there is no direct user-to-product link.

```mermaid
flowchart LR
    subgraph All["All 18 locations (no locationId)"]
        P["Inventory Planner<br/>Sandeep"]
        O["Operations Head<br/>Hinata"]
    end
    subgraph Managers["Store Managers: one per location (locationId set)"]
        MW["5 warehouse managers<br/>Kakashi · Sasuke · Sakura<br/>Shikamaru · Itachi"]
        MS["13 store managers<br/>Naruto · Gaara · Ino · Neji · Tsunade<br/>Choji · Jiraiya · Tenten · Temari<br/>Kiba · Shino · Kankuro · Rock Lee"]
    end
    SCOPE{{"resolveLocationScope(user)<br/>on every stock request"}}
    P --> SCOPE
    O --> SCOPE
    MW --> SCOPE
    MS --> SCOPE
    SCOPE -- "Planner / Ops Head:<br/>any location or region" --> L18[("18 locations<br/>2,253 stock lines")]
    SCOPE -- "Manager:<br/>own location only" --> L1[("1 location<br/>79–180 stock lines")]
    L18 --> PR["Products<br/>(via InventoryItem)"]
    L1 --> PR
```

| Role | Users | `locationId` | Sees | Can act |
|---|---|---|---|---|
| Inventory Planner | 1 (Sandeep) | empty | All 18 locations; region filter | Everything: resolve alerts, approve transfers, import, notifications, activity log |
| Operations Head | 1 (Hinata) | empty | All 18 locations; region filter | Same as the Planner |
| Store Manager | 18, one per location | required | Their own location only (180 products at a warehouse, 79–150 at a store) | View and export, acknowledge alerts; no approvals or Admin pages |

**Managers by location:**

| Location | Manager | Location | Manager |
|---|---|---|---|
| Mumbai Central Warehouse | Kakashi | Kolkata Park Street Store | Neji |
| Delhi North Warehouse | Sasuke | Jaipur MI Road Store | Tsunade |
| Hyderabad Gachibowli Warehouse | Sakura | Kochi MG Road Store | Choji |
| Ahmedabad Naroda Warehouse | Shikamaru | Chandigarh Sector 17 Store | Jiraiya |
| Lucknow Amausi Warehouse | Itachi | Indore Vijay Nagar Store | Tenten |
| Bengaluru Indiranagar Store | Naruto | Surat Adajan Store | Temari |
| Chennai T. Nagar Store | Gaara | Coimbatore RS Puram Store | Kiba |
| Pune Koregaon Park Store | Ino | Nagpur Sitabuldi Store | Shino |
| | | Bhubaneswar Saheed Nagar Store | Kankuro |
| | | Guwahati Paltan Bazaar Store | Rock Lee |

How it is enforced:

- **The token carries the scope.** Sign-in puts `role` and `locationId` into the session; nothing the
  browser sends can change them.
- **One function decides.** `resolveLocationScope` (`services/accessScope.ts`) forces a Manager to their
  own `locationId` and returns `403` if they ask for another location
  ([DECISIONS.md D-09](DECISIONS.md#d-09-role-and-location-scoping-in-one-server-function)). Planners
  and the Ops Head may pick any location or region.
- **Actions are role-checked.** `assertMayAct` / `requireRole` keep approvals, import, notifications
  and the activity log to the Planner and Ops Head.
- **The seed checks the shape.** `prisma/seed.ts` stops if a location has no manager, two managers,
  or a manager points at an unknown location; `tests/auth.api.test.ts` signs in as all 18 managers and
  checks each sees exactly their own location's stock.
- **Adding a location** means adding it to `LOCATIONS` and its manager to `LOCATION_MANAGERS` in
  `prisma/seed-data.ts`; no code changes are needed.

## 4. Request flows

### 4.1 Reading data

**"A Store Manager opens the Inventory page filtered to Low stock."**

```mermaid
sequenceDiagram
    participant B as Browser (InventoryPage)
    participant Q as TanStack Query
    participant A as Express API
    participant S as inventoryService
    participant D as SQLite (Prisma)

    B->>Q: useInventory({ status: "Low", page: 1, ... })
    Q->>A: GET /api/inventory?status=Low&page=1<br/>Cookie: ivd_token=<JWT> (sent by the browser)
    A->>A: requireAuth: Bearer header or cookie → verify JWT → req.user = { role: Manager, locationId: 6 }
    A->>A: Zod validates the query (bad values → 400)
    A->>A: resolveLocationScope(user) → 6 (Managers are forced to their own store)
    A->>S: queryInventory({ status: "Low", locationId: 6 })
    S->>D: inventory items at location 6 (+ products, locations)
    S->>D: units sold per item in the last 30 days (one grouped query)
    D-->>S: rows
    S->>S: compute available, status, days of cover, reorder qty; filter Low; sort
    S-->>A: rows
    A-->>Q: 200 { items, page, total, totalPages }
    Q-->>B: data (cached by query key; previous page stays visible while loading)
```

What would happen if something were wrong:

| Situation | Where it's caught | Response |
|---|---|---|
| No / expired session | `requireAuth` | `401 UNAUTHORIZED` → the client logs out and shows "session expired" |
| Manager asks for `?locationId=1` | `resolveLocationScope` | `403 FORBIDDEN` |
| Manager calls `POST /transfers`, `/audit`, `/notifications` or the import upload | `assertMayAct` / `requireRole` | `403 FORBIDDEN` |
| `?status=Banana` or `?region=Mars` | Zod schema in the route | `400 VALIDATION_ERROR` |
| Unexpected crash | `errorHandler` | `500 INTERNAL_ERROR` (details logged, not sent) |

Every error uses the same body: `{ "error": { "code": "...", "message": "..." } }`.

The `region` filter (North / South / East / West / Central) is turned into "the locations in that
region" and intersected with the user's scope and any `locationId`, so a region never widens what
a user may see.

### 4.2 Signing in (cookie session)

1. `POST /api/auth/login` checks the password (bcrypt), signs a JWT and sets it as the cookie
   **`ivd_token`**: `httpOnly`, `SameSite=Strict`, `Path=/api`, 8 hours, `Secure` in production.
   It also returns `{ token, user }` for API clients and tests, and records `auth.login` in the activity log.
2. The browser app keeps the token in memory only; it remembers just the user's name and role in
   `localStorage` so a reload shows the right menu at once. On start-up `GET /api/auth/me` confirms
   the cookie is still valid.
3. Every `/api` request carries the cookie automatically (`credentials: 'same-origin'`); CORS
   allows credentials only for `CORS_ORIGIN`. A `Bearer` header, if present, wins over the cookie.
4. `POST /api/auth/logout` (public) clears the cookie. See [DECISIONS.md D-17](DECISIONS.md#d-17-session-in-an-httponly-cookie).

### 4.3 Approving a transfer

`GET /api/transfers/suggestions` (`transferService.buildTransferSuggestions`) treats every Low or
Out-of-stock item as a receiver. It needs enough to reach its reorder point plus 14 days of its own
sales (capped at max stock). Donors are other locations stocking the product with stock above
their own reorder point plus 14 days of sales: overstocked ones first, then the largest surplus.
One suggestion per receiver, quantity rounded down to a multiple of 5
([DECISIONS.md D-16](DECISIONS.md#d-16-suggest-transfers-before-purchases)).

```mermaid
sequenceDiagram
    participant B as Browser (TransfersPage)
    participant A as Express API
    participant T as transferService
    participant D as SQLite (one transaction)

    B->>A: POST /api/transfers { productId, fromLocationId, toLocationId, quantity }
    A->>A: requireAuth · Zod · assertMayAct (Planner / Ops Head)
    A->>T: createTransfer(user, request)
    T->>D: BEGIN; read both inventory items
    T->>T: same location, not stocked at both, or quantity > available → 400
    T->>D: next reference TRF-nnnnnn
    T->>D: 2 StockMovement rows (type Transfer, −qty at source, +qty at destination)
    T->>D: update quantityOnHand on both items
    T->>D: syncAlertsForItems (both items: open / resolve / re-rate alerts)
    T->>D: AuditLog row "transfer.create"
    T->>D: COMMIT (any failure rolls back everything)
    A-->>B: 201 { reference, productId, fromLocationId, toLocationId, quantity, movedAt }
    B->>B: invalidate all cached queries (inventory, KPIs, alerts, suggestions refetch)
```

The purchase-order draft (`purchaseOrderService`) calls the same suggestion builder across all
locations and subtracts the units a suggested transfer already brings, so the app never orders
what it can move.

### 4.4 Importing a stock file

1. The Import page reads the CSV or Excel file in the browser and sends it base64-encoded:
   `POST /api/import/stock { fileName, contentBase64, mode }`. This route alone accepts a 3 MB JSON
   body; the decoded file may be at most 2 MB.
2. `importService` reads the sheet (`utils/xlsx.ts`, `exceljs` for Excel), matches each row's SKU and
   location (full name, city or prefix) and marks it `update`, `new`, `unchanged` or `error` with a message.
3. `mode: "preview"` changes nothing and returns every row with a summary.
4. `mode: "apply"` is refused (`400`, with the preview) unless there are 0 errors. Otherwise, in one
   transaction: create / update the items, write one `Adjustment` movement per changed row with a
   shared `IMP-nnnnnn` reference, re-sync alerts for the touched items, record `import.stock`.
   See [DECISIONS.md D-20](DECISIONS.md#d-20-import-with-preview-then-apply).

### 4.5 Alert notifications

```mermaid
flowchart LR
    JOB["Alert sync job<br/>(start-up + every 5 min)"] --> SYNC["alertService.syncAlerts<br/>plan: create / resolve / re-rate"]
    SYNC --> DIG["sendAlertDigest(new alerts)"]
    DIG -->|"none ≥ NOTIFY_MIN_SEVERITY"| SKIP["nothing sent"]
    DIG -->|"one digest"| DEL["deliver(subject, body)"]
    DEL -->|"SMTP_URL set"| EM["Email via nodemailer<br/>to ALERT_EMAIL_TO"]
    DEL -->|"ALERT_WEBHOOK_URL set"| WH["POST { text } to webhook"]
    DEL -->|"neither set"| OB["Outbox (status Logged)"]
    EM & WH & OB --> ROW["Notification row per attempt<br/>(Sent / Failed + error / Logged)"]
```

- One digest per check, not one message per alert; High alerts are listed first.
- A failed send is stored with status `Failed` and the error; it is logged and **never stops the
  alert job**. The seed never sends anything.
- `POST /api/notifications/test` sends a test message the same way and records `notification.send`.

### 4.6 ERP/WMS data sync (v1.5)

```mermaid
flowchart LR
    T["Sync timer<br/>(start-up + every SYNC_INTERVAL_MINUTES)"] --> RUN["syncService.runSync<br/>(one at a time)"]
    NOW["Sync now<br/>POST /api/sync/run"] --> RUN
    RUN --> SRC["source.fetchChanges(cursor)<br/>simulated feed or GET ERP_URL?since=cursor<br/>(3 retries, honours Retry-After)"]
    SRC --> CHK["Check each row: shape (Zod), known SKU + location,<br/>sign matches type, not in the future,<br/>stocked there, stock stays ≥ 0"]
    CHK -->|"reference already loaded"| SKIP["skipped (safe re-run)"]
    CHK -->|"bad"| REJ["SyncRejection<br/>reason + raw row"]
    CHK -->|"good"| TX["One transaction: movements, stock,<br/>alerts, backorders first-in-first-out"]
    TX & REJ & SKIP --> LOG["SyncRun: counts, cursor, Succeeded / Failed"]
    LOG --> FR["/status/freshness → stale banner<br/>when the last success is too old"]
```

- `SYNC_SOURCE=off` (the default) schedules nothing, so the seeded demo figures never move.
- A failed fetch marks the run `Failed` with the error and keeps the cursor, so the next run retries the
  same window. Nothing is half-loaded: the good rows go in one transaction.

## 5. Key design decisions

| Decision | Why |
|---|---|
| **Business logic only in `services/`** | Routes stay ~5 lines (validate → scope → service → JSON). Logic is testable without HTTP. |
| **Pure functions for rules and maths** (`stockRules`, `kpiCalculations`, `inventoryMetrics`, `planAlertChanges`) | Numbers in, answer out: easy to unit-test and shared by the seed, API, alerts and AI, so every page agrees. |
| **One place for role scoping** (`resolveLocationScope`) | Every stock endpoint calls it before querying, so a Manager can't see other stores even by editing the URL. |
| **Auth applied by mount order** (`routes/index.ts`) | Everything mounted after `requireAuth` is protected automatically. A new route can't forget it. |
| **Filtering in memory for inventory** | Status depends on arithmetic across columns, which Prisma can't express in a `where`. With a few thousand rows (2,253 stock lines) this is fast and simple; at large scale it would move to SQL views. |
| **Alerts synced by a job, with a 24h cooldown after resolve** | Alerts always reflect current stock; a resolved alert doesn't bounce straight back while a reorder is on its way. |
| **Covering indexes for movement totals** | Two indexes on `StockMovement` let KPIs and trends sum ~214k movements without reading the table, keeping NFR-04 within target (see [DECISIONS.md D-15](DECISIONS.md#d-15-covering-indexes-for-movement-totals)). |
| **Seeded simulation instead of random numbers** | Today's stock is the result of 90 days of movements, so charts, KPIs and days-of-cover agree. A fixed random seed makes demos repeatable. |
| **TanStack Query for all server data** | Caching, loading/error states, and refetching in one place; the location is part of every query key. |
| **Filters in the URL** | Inventory views can be bookmarked/shared; the back button works. |
| **AI grounded by construction** | The server chooses and fetches the facts; the AI only writes. See [AI_FEATURE.md](AI_FEATURE.md). |
| **Code-split pages + error boundaries** | Login loads 58% less JavaScript; a crashing page shows a recovery message instead of a blank screen. |
| **Suggest transfers before purchases** | Moving surplus is cheaper and faster than buying; the PO draft subtracts what transfers cover ([D-16](DECISIONS.md#d-16-suggest-transfers-before-purchases)). |
| **Writes in one transaction** (transfer, import) | Movements, stock, alerts and the activity log change together or not at all. |
| **Session in an httpOnly cookie** | Page scripts can't read the token, so an XSS bug can't steal it; `SameSite=Strict` blocks cross-site requests ([D-17](DECISIONS.md#d-17-session-in-an-httponly-cookie)). |
| **Append-only activity log in the database** | Searchable and filterable on a page, written in the same transaction as the action ([D-18](DECISIONS.md#d-18-audit-trail-as-an-append-only-table)). |
| **Notifications with an outbox fallback** | Email and webhook are optional; the demo works with no accounts, and a failed send never breaks the alert job ([D-19](DECISIONS.md#d-19-notifications-with-an-outbox-fallback)). |
| **Import: preview, then apply all-or-nothing** | Nobody applies a file they haven't seen; one bad row stops the whole file ([D-20](DECISIONS.md#d-20-import-with-preview-then-apply)). |
| **Sync: load good rows, keep bad rows for review; off by default** | Unlike a file someone is looking at, a feed must keep flowing: one bad row is set aside, not allowed to block the rest ([D-22](DECISIONS.md#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels)). |
| **Explainable forecast; levels change only on Apply** | A weekday-seasonal moving average a planner can check by hand ([D-23](DECISIONS.md#d-23-forecast-with-a-weekday-seasonal-moving-average)). |
| **SQLite for development, PostgreSQL in production from one schema** | One-command local setup; a generated schema and a check script keep the two in step ([D-24](DECISIONS.md#d-24-postgresql-through-a-generated-schema-sqlite-stays-for-development)). |

## 6. Security summary

- Passwords stored as **bcrypt** hashes; login errors never reveal whether an email exists; timing is equalised.
- **JWT** (HS256) on every request except login and logout; tokens expire (`JWT_EXPIRES_IN`, 8 h).
- **Session in an httpOnly, `SameSite=Strict` cookie** (`ivd_token`, `Secure` in production): page
  scripts can't read it and other sites can't make the browser send it. The token is never stored
  in `localStorage`. The `Authorization: Bearer` header is still accepted for API clients and tests.
- **Role and location checks on the server**: the UI hides what you can't do, but the API is what
  enforces it. Transfers, imports, notifications and the activity log are Planner / Ops Head only.
- **All input validated with Zod**; JSON body size capped (100 kB; 3 MB on the import route only, 2 MB file);
  `helmet` security headers; CORS limited to the web app.
- **CSV and Excel exports** neutralise spreadsheet formulas (CSV injection).
- **Activity log**: sign-ins, alert actions, transfers, imports, exports and notifications are
  recorded with who and when; the API offers no way to edit or delete entries.
- **AI**: the model only sees facts for the user's permitted locations; the question is treated as data, not instructions; output is rendered as plain text (no HTML); per-user rate limit.
- **Dependencies**: `npm audit` reports a moderate advisory in `uuid` (via `exceljs`) affecting a
  buffer argument this app never uses.
- Known simplifications for a demo: no HTTPS hosting yet (the cookie's `Secure` flag needs it), the
  rate limiter is in-memory (one server), and SQLite is single-writer (PostgreSQL is the planned
  production database).
