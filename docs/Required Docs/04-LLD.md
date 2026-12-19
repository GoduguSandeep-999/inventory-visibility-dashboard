# Low-Level Design (LLD)

| | |
|---|---|
| **Document** | Low-Level Design (LLD) |
| **System** | Inventory Visibility Dashboard, version 1.5.0 |
| **Author** | Sandeep Godugu |
| **Version / Date** | 1.0 / 18 Dec 2026 |
| **Reviewers** | Mentor: Harish · Product owner: Meera |
| **Status** | Draft for review |

This LLD describes how the Inventory Visibility Dashboard works inside the code: the modules, the
request pipeline, every setting, table and endpoint, the algorithm behind each business rule, the
background jobs, the web client, the tests and the build. It is written for developers who change or
support the system. The requirements are in the [PRD](01-PRD.md), the [User Stories](02-User-Stories.md)
and the [NFR](05-NFR.md); the component view is in the [HLD](03-HLD.md). The detail here comes from the
code, checked against the [Data Dictionary](../deliverables/03-data-dictionary-and-sync.md), the
[SRS and KPI Dictionary](../deliverables/02-srs-and-kpi-dictionary.md), [ARCHITECTURE.md](../ARCHITECTURE.md),
[API.md](../API.md), [openapi.json](../openapi.json) and [DECISIONS.md](../DECISIONS.md). Where a document
and the code differ, this LLD follows the code.

---

## 1. Purpose and scope

The LLD answers "where is this done, and exactly how?". It names the file, function, table, field,
constant and setting behind each behaviour, so a developer can change one part without breaking another.
It does not repeat why the product exists or why each design choice was made.

| In scope | Covered elsewhere |
|---|---|
| `server/`: Express API, services, Prisma schema, migrations, seed and tests | Goals, users and requirements: [PRD](01-PRD.md), [SRS](../deliverables/02-srs-and-kpi-dictionary.md) |
| `client/`: React app, routing, state, components and tests | Components, flows and design decisions: [HLD](03-HLD.md), [DECISIONS.md](../DECISIONS.md) |
| `Dockerfile`, `docker-compose.yml`, `deploy/`, `scripts/` | Quality targets and results: [NFR](05-NFR.md), [TEST_REPORT.md](../TEST_REPORT.md) |
| | Running and supporting it: [DEPLOYMENT.md](../DEPLOYMENT.md), [runbook](../deliverables/07-handover-runbook.md) |
| | Screens and how to use them: [UI spec](../deliverables/04-ui-dashboard-spec.md), [user manual](../deliverables/08-user-manual.md) |

Terms used throughout:

| Term | Meaning in the code |
|---|---|
| Position (item) | One product at one location: one `InventoryItem` row |
| Available | `max(0, quantityOnHand − quantityReserved)` (`availableQuantity`) |
| Scope | The locations a request may see. Planner and Operations Head: all, or the location or region they choose. Store Manager: only their own location |
| Actor | A role allowed to change data: `Planner` or `OpsHead` (`canResolveAlerts`) |
| Active alert | An alert with status `Open` or `Acknowledged` (`ACTIVE_ALERT_STATUSES`) |
| Day | A calendar day in the server's time zone (`utils/dates.ts`). The Docker image sets no time zone, so in Docker a day is a UTC day |

Paths are relative to the repository root. Money is in Indian rupees (INR), formatted `en-IN`.

## 2. Code structure

### 2.1 Folder tree

```text
.
├── package.json                  npm workspaces "server" and "client"; root scripts; Node >= 20
├── Dockerfile                    two stages: build -> runtime (node:22-bookworm-slim)
├── docker-compose.yml            services db, app, proxy, backup
├── deploy/
│   ├── Caddyfile                 HTTPS reverse proxy to app:4000
│   ├── docker-entrypoint.sh      apply migrations, optional demo seed, then start the app
│   ├── backup.sh                 nightly pg_dump loop with retention
│   └── .env.production.example   settings for the Docker stack
├── scripts/
│   ├── ensure-env.mjs            postinstall: copy server/.env.example to server/.env if missing
│   ├── make-postgres-schema.mjs  write (or --check) server/prisma/postgres/schema.prisma
│   └── screenshots.mjs           README screenshots through playwright-core
├── server/
│   ├── .env.example              development settings
│   ├── vitest.config.mts         server test settings
│   ├── prisma/
│   │   ├── schema.prisma         SQLite schema: the source of truth
│   │   ├── migrations/           4 SQLite migrations
│   │   ├── postgres/             generated schema.prisma + migrations/ (1 PostgreSQL migration)
│   │   ├── seed.ts               90-day deterministic simulation
│   │   └── seed-data.ts          catalogue: 18 locations, 180 products, 20 users
│   ├── src/
│   │   ├── index.ts              process entry: background jobs, listen, graceful stop
│   │   ├── app.ts                createApp(): middleware, health check, /api, static client
│   │   ├── config/env.ts         settings, validated with Zod at start-up
│   │   ├── db/prisma.ts          the one shared PrismaClient
│   │   ├── domain/constants.ts   allowed values: roles, statuses, types
│   │   ├── middleware/           auth.ts, errorHandler.ts, rateLimit.ts
│   │   ├── routes/               index.ts (mount order), schemas.ts, one router per resource
│   │   ├── services/             business logic, plus ai/ and sync/ sub-folders
│   │   ├── types/                AuthUser; Express Request.user
│   │   └── utils/                AppError, asyncHandler, csv, xlsx, dates, dateRange
│   └── tests/                    23 test files, globalSetup.ts, helpers.ts
├── client/
│   ├── vite.config.ts            dev server on 5173, /api proxy, client test settings
│   └── src/
│       ├── main.tsx              QueryClient and providers
│       ├── App.tsx               routes and lazy pages
│       ├── api/                  TanStack Query hooks, one file per resource
│       ├── auth/                 AuthContext, RequireAuth
│       ├── state/                LocationScope (location and region)
│       ├── components/           layout/, ui/, charts/, dashboard/, ErrorBoundary, PageLoading
│       ├── pages/                one folder per page
│       ├── hooks/                useDebouncedValue, usePageTitle, usePersistentState
│       ├── lib/                  api.ts, format.ts, storage.ts, types.ts, cn.ts
│       └── test/                 setup.ts, render.tsx, a11y.test.tsx
└── docs/                         documentation (this pack is docs/Required Docs)
```

### 2.2 Server modules

| Module | Responsibility |
|---|---|
| `routes/*.ts` | Parse and validate input with Zod, resolve the scope, call one service, send JSON or a file |
| `services/accessScope.ts` | `resolveLocationScope`, `canResolveAlerts` |
| `services/authService.ts` | `login`, `signToken`, `verifyToken`; cookie name and lifetime |
| `services/stockRules.ts` | Available quantity, stock status, alert type and severity (pure) |
| `services/inventoryMetrics.ts` | Average daily sales, days of cover, suggested reorder quantity (pure) |
| `services/kpiCalculations.ts` | KPI formulas, period change, at-risk ranking (pure) |
| `services/inventoryService.ts` | `loadInventoryRows`, `queryInventory`, `paginate`, `locationWhere` |
| `services/dashboardService.ts` | KPIs, trends, daily stock series, cost of goods sold |
| `services/productService.ts` | Product detail and movement history |
| `services/analyticsService.ts` | Stock ageing, DIO, slow movers, region summary |
| `services/alertService.ts` | Alert planner, alert sync, alert list, status changes |
| `services/transferService.ts` | Transfer suggestions, `createTransfer`, `assertMayAct`, `resolveScopeLocationIds` |
| `services/purchaseOrderService.ts` | Purchase-order draft and its CSV and Excel files |
| `services/importService.ts` | Stock import (preview and apply), template, `matchLocation` |
| `services/backorderService.ts` | Backorder list and fulfilment |
| `services/forecast.ts`, `forecastService.ts` | Demand model and suggested levels (pure); loading sales history and applying levels |
| `services/notificationService.ts` | Email, webhook and outbox delivery; alert digest; test message |
| `services/auditService.ts` | `AUDIT_ACTIONS`, `recordAudit`, `listAudit` |
| `services/referenceService.ts` | Locations, categories, `applyRegion` |
| `services/ai/` | `aiService` (entry points), `questionInterpreter`, `insightContext`, `promptBuilder`, `llmProvider`, `mockProvider`, `suggestions`, `format`, `types` |
| `services/sync/` | `sources.ts` (simulated and HTTP sources), `syncService.ts` (runs and their log) |

### 2.3 Layering rules

- Routes hold no business rules. Services do not touch `req` or `res`; they signal problems by throwing
  `AppError`.
- Pure functions (status rules, planning metrics, KPI maths, the alert planner, the transfer builder, the
  forecast maths, the question interpreter) take plain values and are unit-tested without a database.
- Every write that changes stock (transfer, import, data sync, backorder fulfilment, applying a forecast)
  runs in one Prisma `$transaction`. The same transaction re-checks the alerts of the items it touched
  (`syncAlertsForItems`). For actions a person takes it also writes the audit row; the manual data sync
  writes its audit row after the run.
- Allowed values are defined once, as `as const` arrays in `domain/constants.ts`. SQLite stores them as
  plain strings, Zod validates against the same arrays, and TypeScript derives the union types from them.

## 3. Server request pipeline

### 3.1 Middleware order (`app.ts`, `createApp()`)

| # | Step | Detail |
|---|---|---|
| 1 | `helmet()` | Default security headers (NFR-17) |
| 2 | `cors({ origin: env.CORS_ORIGIN, credentials: true })` | Only the configured front end may call the API with cookies |
| 3 | `express.json({ limit: '3mb' })` on `/api/import` | Room for a 2 MB file sent as base64 |
| 4 | `express.json({ limit: '100kb' })` | Every other JSON body. A body already read in step 3 is not read again |
| 5 | `GET /api/health` | Public. Defined before the API router, so it needs no session (§7.13) |
| 6 | `app.use('/api', createApiRouter())` | Authentication, roles and the resource routers (§3.2) |
| 7 | Static client | Only when `NODE_ENV=production` and `index.html` exists in `CLIENT_DIST` (default `client/dist`): `express.static(clientDist, { index: false, maxAge: '1h' })`, then every GET outside `/api/` returns `index.html`, so client-side routes survive a reload |
| 8 | `notFoundHandler` | 404 `Route <METHOD> <path> not found` |
| 9 | `errorHandler` | Turns every error into `{ error: { code, message } }` (§10) |

Async handlers are wrapped in `asyncHandler`, which passes a rejected promise to `next(err)`.

### 3.2 API router (`routes/index.ts`)

1. `/auth` is mounted first, so sign-in and sign-out work without a session. `GET /auth/me` adds
   `requireAuth` itself.
2. `api.use(requireAuth, requireRole(...ROLES))`: every router mounted after this line needs a valid
   session with one of the three roles, so a new router cannot forget authentication (NFR-06).
3. `/dashboard`, `/inventory`, `/products`, `/alerts`, `/ai`, `/transfers`, `/purchase-orders`,
   `/notifications`, `/audit`, `/import`, `/analytics`, `/status`, `/sync`, `/backorders`, and finally `/`
   for the reference lists (`/locations`, `/categories`).

Finer checks happen inside the routers and services:

| Check | Where | Failure |
|---|---|---|
| Location scope | `resolveLocationScope(user, requested)` on every stock read; `applyRegion` or `resolveScopeLocationIds` add the region | 403 for a Manager (§3.4) |
| Actor only | `assertMayAct(user, what)`: transfers, apply forecast, backorder fulfilment, the `/audit` handler, and router-wide on `/notifications` and `/sync` | 403 `Only Planners and Operations Heads can <what>` |
| Actor only | `requireRole('Planner', 'OpsHead')` on `POST /import/stock` | 403 `You do not have permission to do this` |
| Resolve an alert | `canResolveAlerts(role)` inside `updateAlertStatus` | 403 `Only Planners and Operations Heads can resolve alerts` |
| AI rate limit | `perUserRateLimit(env.AI_REQUESTS_PER_MINUTE)` on `POST /ai/summary` and `POST /ai/ask` | 429 with `Retry-After` (NFR-08) |

### 3.3 Authentication (`middleware/auth.ts`, `services/authService.ts`)

```text
requireAuth(req):
  token = the Bearer token from the Authorization header, else the ivd_token cookie
          (readCookie parses the Cookie header; there is no cookie-parser)
  no token                -> 401 "Please log in to continue"
  req.user = verifyToken(token)
          (HS256 only; payload checked by tokenPayloadSchema: sub digits, name, email, role, locationId)
          any failure     -> 401 "Your session has expired or is invalid. Please log in again."

login(email, password):
  user = User with the lower-cased email
  ok   = bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH)   # same work for an unknown email
  if no user or not ok    -> 401 "Invalid email or password"
  recordAudit(user, "auth.login", entityType "User")
  token = jwt.sign({ name, email, role, locationId }, JWT_SECRET,
                   { subject: id, algorithm: HS256, expiresIn: JWT_EXPIRES_IN })
  return { token, user }
```

- `POST /auth/login` sets the cookie `ivd_token`: httpOnly, `SameSite=Strict`, `Path=/api`, `Secure` when
  `NODE_ENV=production`, max-age 8 hours (`AUTH_COOKIE_MAX_AGE_MS`). The JSON body also carries the token
  for API clients; the web client keeps it in memory only (D-17).
- `DUMMY_HASH` is a bcrypt hash (cost 10) made at start-up, so a wrong email costs as much time as a wrong
  password. Sign-in attempts are not limited (NFR-16).
- `req.user` (`AuthUser`: `id`, `name`, `email`, `role`, `locationId`) comes from the token, not the
  database. A change to a user's role or location applies from their next sign-in.
- The cookie always lasts 8 hours; the token inside expires after `JWT_EXPIRES_IN` (default `8h`). Keep the
  two equal.
- `POST /auth/logout` is public: it clears the cookie and returns `{ ok: true }`. There is no server-side
  revocation: a copied token stays valid until it expires.

### 3.4 Location scope (`services/accessScope.ts`, `referenceService.ts`, `transferService.ts`)

```text
resolveLocationScope(user, requested?):
  if user.role == "Manager":
    if user.locationId is null                         -> 403 "Your manager account has no location assigned"
    if requested is set and requested != locationId    -> 403 "Managers can only view their own location"
    return user.locationId
  return requested                                     # undefined = all locations

applyRegion(scope, region?)                            # referenceService
  no region      -> scope unchanged
  region         -> ids of the region's locations, limited to the scope
  empty list     -> "no locations": the caller returns empty results

resolveScopeLocationIds(user, { locationId, region })  # transferService: the same, as number[] or undefined
```

A record outside the caller's scope (alert, backorder, inventory item) is reported as 404, not 403, so it
looks as if it does not exist (D-09 in [DECISIONS.md](../DECISIONS.md)).

### 3.5 One request, end to end

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as app.ts
  participant R as routes/index.ts
  participant H as routes/alerts.ts
  participant S as alertService
  participant D as Database
  B->>A: PATCH /api/alerts/42 (cookie ivd_token, body status Resolved)
  A->>A: helmet, cors, express.json 100 kB
  A->>R: /api
  R->>R: requireAuth, then requireRole(Planner, Manager, OpsHead)
  R->>H: /alerts/42
  H->>H: idParam and updateBody (Zod)
  H->>S: updateAlertStatus(42, user, Resolved)
  S->>S: may this role resolve? (else 403)
  S->>D: read alert 42 (404 if missing or outside scope)
  S->>S: allowed change? (else 409)
  S->>D: transaction: update status, insert audit row
  D-->>S: committed
  S-->>H: alert view
  H-->>B: 200 JSON
  Note over A,S: A thrown AppError or ZodError reaches errorHandler through asyncHandler
```

## 4. Configuration

All server settings are read once, by `server/src/config/env.ts`: `dotenv/config` loads `server/.env`,
then a Zod schema parses `process.env`. An invalid setting stops start-up with
`Invalid environment configuration:`, one `- path: message` line per problem, and
`See server/.env.example.` (NFR-15). Empty strings count as "not set" for the optional text settings.

| Variable | Type and rule | Default | Used by |
|---|---|---|---|
| `API_PORT` | whole number > 0 | `4000` | `index.ts` (listen) |
| `NODE_ENV` | `development`, `test` or `production` | `development` | cookie `Secure`; serving the built client |
| `DATABASE_URL` | text, at least 1 character | `file:./dev.db` | Prisma. A `postgres:` or `postgresql:` URL also switches the raw SQL to its PostgreSQL form (§5.5) |
| `JWT_SECRET` | text, at least 16 characters | none: required | token signing |
| `JWT_EXPIRES_IN` | text in jsonwebtoken format | `8h` | token lifetime |
| `CORS_ORIGIN` | text | `http://localhost:5173` | `cors()` |
| `AI_PROVIDER` | `mock` or `llm` | `mock` | AI provider choice |
| `ANTHROPIC_API_KEY` | optional text | not set | `llm` provider. Without it, `llm` falls back to `mock` with a start-up warning |
| `LLM_MODEL` | text | `claude-opus-5-5` | `llm` provider |
| `AI_REQUESTS_PER_MINUTE` | whole number > 0 | `20` | AI rate limit |
| `SMTP_URL` | optional text | not set | email channel |
| `ALERT_EMAIL_FROM` | optional text | not set; the sender is then `Inventory Visibility Dashboard <no-reply@localhost>` | email channel |
| `ALERT_EMAIL_TO` | comma-separated list; entries trimmed, empty ones dropped | empty list | email channel (also needs `SMTP_URL`) |
| `ALERT_WEBHOOK_URL` | optional; must be a full URL | not set | webhook channel |
| `NOTIFY_MIN_SEVERITY` | `High`, `Medium` or `Low` | `High` | alert digest filter |
| `SYNC_SOURCE` | `off`, `simulated` or `http` | `off` | data sync (D-22) |
| `SYNC_INTERVAL_MINUTES` | whole number 1–1440 | `15` | sync timer (NFR-02) |
| `SYNC_STALE_AFTER_MINUTES` | whole number 1–10080 | `30` | stale-sync banner |
| `ERP_URL` | optional; must be a full URL; **required when `SYNC_SOURCE=http`** | not set | HTTP source |
| `ERP_API_KEY` | optional text | not set | HTTP source, sent as `Authorization: Bearer` |

Variables read outside `env.ts`:

| Variable | Read by | Purpose and default |
|---|---|---|
| `CLIENT_DIST` | `app.ts` | Folder of the built client. Default `client/dist`; the Docker image sets `/app/client/dist` |
| `TEST_DATABASE_URL` | `vitest.config.mts`, `tests/globalSetup.ts` | Test database. Default `file:./test.db`; a PostgreSQL URL selects the generated schema |
| `APP_URL`, `BROWSER_CHANNEL` | `scripts/screenshots.mjs` | App address (default `http://localhost:5173`); `chrome` to use Chrome instead of Edge |
| `SEED_DEMO_DATA` | `deploy/docker-entrypoint.sh` | `true` loads the demo data into an empty database. Compose default `false` |
| `BACKUP_KEEP_DAYS` | `deploy/backup.sh` | Days of dumps to keep. Default `14` |
| `SITE_ADDRESS`, `HTTP_PORT`, `HTTPS_PORT` | `docker-compose.yml`, `deploy/Caddyfile` | Public host name (default `localhost`) and ports (default `80` and `443`) |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | `docker-compose.yml` | Database name and user (default `ivd`); the password is required |

The example files are [`server/.env.example`](../../server/.env.example) for development (copied to
`server/.env` by `scripts/ensure-env.mjs` during `npm install`) and
[`deploy/.env.production.example`](../../deploy/.env.production.example) for Docker (copied to `.env` in the
repository root). In Docker, `docker-compose.yml` sets `NODE_ENV=production` and the PostgreSQL
`DATABASE_URL` (`postgresql://…@db:5432/…?schema=public`), defaults `CORS_ORIGIN` to
`https://<SITE_ADDRESS>`, and refuses to start without `JWT_SECRET` and `POSTGRES_PASSWORD`. It does not pass
`LLM_MODEL`, `AI_REQUESTS_PER_MINUTE` or `JWT_EXPIRES_IN`, so their defaults always apply there.

## 5. Data model

### 5.1 Tables and relations

Eleven tables, defined in [`server/prisma/schema.prisma`](../../server/prisma/schema.prisma). Field-level
meanings and sample values are in the [Data Dictionary](../deliverables/03-data-dictionary-and-sync.md).

```mermaid
erDiagram
  Location ||--o{ InventoryItem : "stocks"
  Product ||--o{ InventoryItem : "is stocked as"
  InventoryItem ||--o{ Alert : "raises"
  Location ||--o{ StockMovement : "records"
  Product ||--o{ StockMovement : "moves"
  Location ||--o{ Backorder : "owes"
  Product ||--o{ Backorder : "is ordered as"
  Location |o--o{ User : "is managed by"
  SyncRun ||--o{ SyncRejection : "rejects"
```

`AuditLog` and `Notification` stand alone. `AuditLog.userId` is a plain number with no foreign key, so
entries outlive the user. All other foreign keys cascade on delete, except `User.location`, which is
optional. Every `id` is an auto-incremented integer.

| Table | Fields (type) | Keys and indexes |
|---|---|---|
| `Location` | `name`, `type`, `city`, `region` (text) | – |
| `Product` | `sku` (text), `name`, `category`, `unitCost` (float: stock value), `unitPrice` (float: customer price), `supplier` | `sku` unique; index `[category]` |
| `InventoryItem` | `productId`, `locationId`, `quantityOnHand`, `quantityReserved`, `reorderPoint`, `maxStock` (int); `lastUpdated` (datetime, default now) | unique `[productId, locationId]`; index `[locationId]` |
| `StockMovement` | `productId`, `locationId`, `type`, `quantity` (signed int), `timestamp` (datetime), `reference` (text) | indexes `[productId, timestamp]`, `[locationId, timestamp]`, covering `[timestamp, type, productId, locationId, quantity]` and `[type, timestamp, productId, locationId, quantity]` (D-15), `[reference]` |
| `Alert` | `inventoryItemId`, `type`, `severity`, `status` (default `Open`), `createdAt` (default now), `updatedAt` (auto), `resolvedAt` (optional) | indexes `[status, severity]`, `[inventoryItemId]` |
| `User` | `name`, `email`, `passwordHash` (bcrypt, cost 10), `role`, `locationId` (optional: Managers only) | `email` unique |
| `AuditLog` | `userId` (optional), `userName`, `role`, `action`, `entityType`, `entityId` (optional text), `summary`, `details` (optional JSON text), `createdAt` | indexes `[createdAt]`, `[action, createdAt]` |
| `Notification` | `channel`, `recipient`, `subject`, `body`, `status`, `error` (optional), `createdAt` | index `[createdAt]` |
| `SyncRun` | `source`, `status`, `startedAt` (default now), `finishedAt` (optional), `rowsRead`, `rowsApplied`, `rowsSkipped`, `rowsRejected` (int, default 0), `cursor` (optional), `error` (optional, at most 500 characters) | indexes `[status, finishedAt]`, `[startedAt]` |
| `SyncRejection` | `runId`, `reference`, `rowJson` (the row as sent, at most 2,000 characters), `reason`, `createdAt` | indexes `[runId]`, `[createdAt]` |
| `Backorder` | `productId`, `locationId`, `quantity` (int), `customerRef`, `status` (default `Open`), `createdAt` (default now), `fulfilledAt` (optional) | indexes `[status, locationId]`, `[productId, locationId]` |

### 5.2 Status and type values

SQLite has no enums, so these are text columns checked by the code (`domain/constants.ts`).

| Field | Allowed values |
|---|---|
| `Location.type` | `Warehouse`, `Store` |
| `Location.region` | `North`, `South`, `East`, `West`, `Central` |
| `User.role` | `Planner`, `Manager`, `OpsHead` (shown as Inventory Planner, Store Manager, Operations Head) |
| `StockMovement.type` | `Inbound` (+), `Outbound` (−), `Transfer` (− at the source, + at the destination), `Adjustment` (±) |
| `Alert.type` / `severity` / `status` | `LowStock`, `OutOfStock`, `Overstock` / `High`, `Medium`, `Low` / `Open`, `Acknowledged`, `Resolved` |
| `AuditLog.action` | the 11 `AUDIT_ACTIONS` (§7.11) |
| `Notification.channel` / `status` | `Email`, `Webhook`, `Outbox` / `Sent`, `Failed`, `Logged` |
| `SyncRun.source` / `status` | `simulated`, `http` / `Running`, `Succeeded`, `Failed` |
| `Backorder.status` | `Open`, `Fulfilled` |

Stock status (`Healthy`, `Low`, `OutOfStock`, `Overstock`), available quantity, stock value, average daily
sales, days of cover and suggested reorder quantity are **computed on every read, never stored** (D-05,
§7.1). Alerts are stored because they have a life cycle.

### 5.3 Movement references

| Reference | Written by | Movement type | Format |
|---|---|---|---|
| `PO-` | seed (supplier deliveries) | Inbound | `PO-001001` onwards |
| `SO-` | seed (daily sales) | Outbound | `SO-<yyyymmdd>-<location code>` |
| `TRF-` | seed and `createTransfer` | Transfer pair (− and +) | `TRF-000501` onwards in the seed; a new transfer takes the highest number + 1, 6 digits |
| `ADJ-` | seed (shrinkage, cycle counts) | Adjustment | `ADJ-000101` onwards |
| `IMP-` | `applyImport` | Adjustment | `IMP-000001` onwards; continues from the audit trail and the movements |
| `BO-` | `shipBackorder` | Outbound | `BO-` + the backorder id, 6 digits |
| `ERP-` | simulated sync source | Inbound or Outbound | `ERP-<yyyymmddHHMM>-001` to `-010` (plus `-901`, `-902`, which are rejected) |
| as sent | HTTP sync source | as sent | the ERP's own reference |

### 5.4 Migrations

| Migration | Changes |
|---|---|
| `20261205045328_init` | `Location`, `Product`, `InventoryItem`, `StockMovement`, `Alert`, `User` and their indexes |
| `20261215090000_movement_covering_indexes` | Replaces the plain `StockMovement [timestamp]` index with the two covering indexes |
| `20261216090000_audit_and_notifications` | `AuditLog`, `Notification` |
| `20261218090000_phase2_sync_backorders` | `SyncRun`, `SyncRejection`, `Backorder`, and the `StockMovement [reference]` index |
| `postgres/migrations/20261218090000_init` | The whole schema in one PostgreSQL migration |

### 5.5 SQLite and PostgreSQL

- `server/prisma/schema.prisma` (SQLite) is the only schema edited by hand.
- `npm run db:pg:schema` (`scripts/make-postgres-schema.mjs`) writes
  `server/prisma/postgres/schema.prisma`: the same models with `provider = "postgresql"` and a two-line
  "generated" header. `npm run db:pg:check` exits with code 1 when that copy is out of date.
- The Docker build generates the PostgreSQL client (`prisma generate --schema prisma/postgres/schema.prisma`).
  Locally, `npm run db:pg:generate -w server` does the same; `npx prisma generate` switches back to SQLite.
- The only database-specific SQL is in `dashboardService.dailyStockSeries` (§7.2). `IS_POSTGRES`
  (`/^postgres(ql)?:/i` on `DATABASE_URL`) picks the quoted PostgreSQL form or the SQLite form. Everything
  else uses the Prisma query API, which behaves the same on both (NFR-25, D-24).

### 5.6 Seed

`npm run seed` runs `prisma migrate reset --force` in `server`: it drops the database, applies all
migrations, then runs `tsx prisma/seed.ts`.

- **Deterministic.** Seeded mulberry32 generators (`20261205` for the simulation, `20261216` for cycle-count
  corrections, `20261218` for backorders). Today is treated as a Thursday (`TODAY_WEEKDAY = 4`), so the
  figures are the same whatever day the seed runs; only the dates move (D-06).
- **Catalogue** (`seed-data.ts`): 18 locations (5 warehouses, 13 stores, in five regions); 6 categories ×
  30 products (Electronics `ELE`, Home & Kitchen `HOM`, Apparel `APP`, Grocery `GRO`, Personal Care `PER`,
  Beverages & Snacks `BEV`), with two suppliers per category; every product at every warehouse and at
  least 3 stores (`MIN_STORES_PER_PRODUCT`); 20 users: 1 Planner, 1 OpsHead and 18 Managers, one per
  location. The demo accounts are listed in the README under "Demo logins".
- **Levels.** `reorderPoint = max(3, ceil(daily demand × (lead time + 3)))`, with a lead time of 7 days for
  a warehouse and 4 for a store; `maxStock = reorderPoint + max(5, ceil(daily demand × cover))`, with a
  cover of 30 days for a warehouse and 18 for a store.
- **Simulation** (`seed.ts`): 30 warm-up days plus 90 saved days. Stores sell 1.3 times more at weekends.
  Low stock is reordered: stores usually by transfer from a warehouse (60%), otherwise by a purchase order
  that arrives 3–7 days later. Shrinkage happens with a 0.8% chance. Each item gets a scenario (about 71%
  healthy, 12% low, 5% out of stock, 12% overstock); if the simulation misses it, a final cycle-count
  Adjustment, dated within the last 45 days, corrects the level.
- **Alerts** come from `syncAlerts` (§7.3), with creation times spread over the last 1–72 hours and about
  30% acknowledged, plus 30 resolved history alerts.
- **Backorders:** open orders on out-of-stock items (30% chance) and low items (3%), larger than the
  available stock, sometimes two per item; plus 25 fulfilled history orders (no movements). Customer
  references are `CO-<yyyymmdd>-NNNN`.

Seeded volumes (Data Dictionary): 2,253 positions, 2,14,034 movements, 710 alerts (680 active), 89
backorders (64 open, 25 fulfilled), 20 users. The PostgreSQL seed gives the same figures.

## 6. API

All paths are under `/api`. There are **40 operations**: the health check plus 39 routes under the API
router. This matches the 40 operations in [openapi.json](../openapi.json) (OpenAPI 3.1.0, `info.version`
1.5.0, server `http://localhost:4000/api`), which `openapi.contract.test.ts` keeps in step with the code.
Full request and response shapes and examples are in [API.md](../API.md).

Roles: **Public** = no session; **Signed in** = any role; **All, scoped** = any role, with a Manager limited
to their own location; **Actors** = Planner and OpsHead. Every non-public route can also return 401 (no or
invalid session) and 400 `VALIDATION_ERROR` (bad query or body), and every scoped route 403 when a
Manager asks for another location. The table lists the other errors.

| # | Method | Path | Roles | Main parameters (default) | Response | Main errors |
|---|---|---|---|---|---|---|
| 1 | GET | `/health` | Public | – | `{ status, version, database, databaseLatencyMs, uptimeSeconds, aiProvider, syncSource, time }` | 503 `status: degraded` when the database is unreachable |
| 2 | POST | `/auth/login` | Public | body `email`, `password` (1–200 characters) | `{ token, user }`; sets the `ivd_token` cookie; audit `auth.login` | 401 `Invalid email or password` |
| 3 | POST | `/auth/logout` | Public | – | `{ ok: true }`; clears the cookie | – |
| 4 | GET | `/auth/me` | Signed in | – | `{ user }` from the token | – |
| 5 | GET | `/dashboard/kpis` | All, scoped | `locationId`, `region` | `{ asOf, periodDays, kpis, topAtRisk }`: 7 KPIs, 5 at-risk rows | – |
| 6 | GET | `/dashboard/trends` | All, scoped | `locationId`, `region`; `days` 7–180 (90), or `from` and `to` | `{ range, stockValueTrend, healthByCategory, stockByLocation }` | 400 date-range rules (§7.14) |
| 7 | GET | `/inventory` | All, scoped | `search` (≤ 100), `locationId`, `region`, `category` (≤ 50), `status`, `sort` (`productName`), `order` (`asc`), `page` (1), `pageSize` 1–100 (20) | `{ items, page, pageSize, total, totalPages }` | – |
| 8 | GET | `/inventory/export` | All, scoped | the filters of #7, no paging | CSV `inventory-YYYY-MM-DD.csv`, UTF-8 BOM | – |
| 9 | GET | `/inventory/export.xlsx` | All, scoped | the filters of #7, no paging | Excel `inventory-YYYY-MM-DD.xlsx`; audit `export.inventory` | – |
| 10 | POST | `/inventory/:id/apply-forecast` | Actors | `id` (inventory item) | `{ inventoryItemId, before, after }`; audit `inventory.applyForecast` | 404 `Inventory item not found`; 409 `No sales in the last 90 days, so there is nothing to forecast` |
| 11 | GET | `/products/:id` | All, scoped | `locationId` | `{ product, totals, locations }` | 404 `Product not found` |
| 12 | GET | `/products/:id/movements` | All, scoped | `locationId`; `days` 7–90 (90), or `from` and `to` | `{ days, range, daily, recent }` (25 latest movements) | 400 date-range rules; 404 |
| 13 | GET | `/products/:id/forecast` | All, scoped | `locationId` | `{ productId, method, horizonDays, series, totalForecastUnits, locations }` | 404 |
| 14 | GET | `/alerts` | All, scoped | `locationId`, `status`, `severity`, `type` | `{ summary, alerts }` | – |
| 15 | PATCH | `/alerts/:id` | All; resolving: Actors | body `status`: `Acknowledged` or `Resolved` | the updated alert; audit `alert.acknowledge` or `alert.resolve` | 403; 404 `Alert not found`; 409 not an allowed change |
| 16 | GET | `/ai/status` | Signed in | – | `{ provider, model, warning }` | – |
| 17 | POST | `/ai/summary` | All, scoped; rate-limited | body `locationId` (optional) | AI insight response (§7.12) | 429 |
| 18 | POST | `/ai/ask` | All, scoped; rate-limited | body `question` (3–500), `locationId`, `previousQuestion` (≤ 500) | AI insight response | 429 |
| 19 | GET | `/transfers/suggestions` | All, scoped | `locationId`, `region`, `limit` 1–500 (50) | `{ items, summary: { count, units, value } }` | – |
| 20 | POST | `/transfers` | Actors | body `productId`, `fromLocationId`, `toLocationId`, `quantity` 1–1,000,000 | 201 `{ reference, productId, fromLocationId, toLocationId, quantity, movedAt }`; audit `transfer.create` | 400 `Choose two different locations`, `This product is not stocked at both locations`, `Only N <product> available at <location>` |
| 21 | GET | `/purchase-orders/draft` | All, scoped | `locationId`, `region`, `category` (1–50) | `{ generatedAt, totalUnits, totalValue, lineCount, suppliers }` | – |
| 22 | GET | `/purchase-orders/draft.xlsx` | All, scoped | as #21 | Excel `purchase-order-draft-YYYY-MM-DD.xlsx`; audit `purchaseOrder.export` | – |
| 23 | GET | `/purchase-orders/draft.csv` | All, scoped | as #21 | CSV with a UTF-8 BOM; audit `purchaseOrder.export` | – |
| 24 | GET | `/notifications` | Actors | `page` (1), `pageSize` ≤ 100 (20) | `{ items, total, page, pageSize, totalPages }` | 403 |
| 25 | GET | `/notifications/settings` | Actors | – | `{ email: { configured, recipients }, webhook: { configured }, minSeverity }`; no secrets | 403 |
| 26 | POST | `/notifications/test` | Actors | – | `{ sent }`; audit `notification.send` | 403 |
| 27 | GET | `/audit` | Actors | `action` (one of the 11), `page` (1), `pageSize` ≤ 100 (25) | `{ items, total, page, pageSize, totalPages }` | 403 |
| 28 | GET | `/import/template.csv` | Signed in | – | CSV `stock-import-template.csv`: header and 2 example rows | – |
| 29 | POST | `/import/stock` | Actors | body `fileName` (≤ 200, ending `.csv` or `.xlsx`), `contentBase64` (≤ 3,000,000 characters), `mode` (`preview` or `apply`) | `{ mode, fileName, reference, summary, rows }`; apply: audit `import.stock` | 400 file problems; 400 on apply when rows have errors, with the preview in the body; 403 |
| 30 | GET | `/analytics/aging` | All, scoped | `locationId`, `region` | `{ dio, tiedUpValue, buckets, slowMovers }` | – |
| 31 | GET | `/analytics/regions` | All, scoped | `locationId` | `{ regions }` | – |
| 32 | GET | `/status/freshness` | Signed in | – | `{ lastMovementAt, lastImportAt, lastUpdatedAt, minutesSinceUpdate, stale, syncEnabled, lastSyncAt, minutesSinceSync, syncStaleAfterMinutes, syncStale }` | – |
| 33 | GET | `/sync/status` | Actors | – | `{ enabled, source, intervalMinutes, staleAfterMinutes, running, lastSuccessAt }` | 403 |
| 34 | GET | `/sync/runs` | Actors | `page` (1), `pageSize` ≤ 100 (20) | `{ page, pageSize, total, totalPages, runs }` | 403 |
| 35 | GET | `/sync/rejections` | Actors | `runId`, `page` (1), `pageSize` ≤ 100 (20) | `{ page, pageSize, total, totalPages, rejections }` | 403 |
| 36 | POST | `/sync/run` | Actors | – | the run result: counts, `backordersFulfilled`, `error`; audit `sync.run` | 409 `The data sync is switched off (SYNC_SOURCE=off)`, `A sync is already running. Try again in a minute.` |
| 37 | GET | `/backorders` | All, scoped | `locationId`, `region`, `status`, `productId`, `page` (1), `pageSize` ≤ 100 (20) | `{ page, pageSize, total, totalPages, summary, backorders }` | – |
| 38 | POST | `/backorders/:id/fulfil` | Actors | `id` | `{ id, status: "Fulfilled", fulfilledAt }`; audit `backorder.fulfil` | 404 `Backorder not found`; 409 already fulfilled or not enough stock |
| 39 | GET | `/locations` | All, scoped | – | locations (a Manager gets only theirs), warehouses first, then by name | – |
| 40 | GET | `/categories` | Signed in | – | category names, sorted | – |

The `region` filter is accepted by #5, #6, #7–#9, #19, #21–#23, #30 and #37. The `/audit` service can also
filter by user and date, but the route exposes only `action`.

## 7. Business logic

### 7.1 Stock status and planning metrics (`stockRules.ts`, `inventoryMetrics.ts`, `inventoryService.ts`)

```text
available = max(0, quantityOnHand − quantityReserved)
status    = OutOfStock   if available == 0
            Low          else if available <= reorderPoint
            Overstock    else if quantityOnHand > maxStock
            Healthy      otherwise                           # the first rule that matches wins
```

`loadInventoryRows(scope)` reads every position in scope with its product and location, plus one
`groupBy` of Outbound quantities over the last 30 days (`DEMAND_WINDOW_DAYS`), and computes per row:

| Field | Formula |
|---|---|
| `stockValue` | `quantityOnHand × unitCost`, 2 decimals |
| `avgDailyOutbound` | units sold in the last 30 days ÷ 30, 2 decimals; 0 with no sales |
| `daysOfCover` | `available ÷ avgDailyOutbound`, 1 decimal; `null` when there are no sales |
| `suggestedReorderQty` | 0 when `available > reorderPoint`; otherwise `needed = maxStock − available`, 0 when `needed ≤ 0`, else `max(5, floor(needed ÷ 5) × 5)` (`REORDER_PACK_SIZE = 5`) |

`queryInventory(filters)` filters by category in the database, then by status and search (product name or
SKU, case-insensitive) in memory, and sorts by one of `INVENTORY_SORT_FIELDS` (`productName`, `sku`,
`category`, `locationName`, `quantityOnHand`, `available`, `stockValue`, `daysOfCover`, `status`,
`lastUpdated`), breaking ties by product name, then location name. Status sorts as OutOfStock, Low,
Overstock, Healthy. `paginate` returns `{ items, page, pageSize, total, totalPages }`, with at least one
page.

### 7.2 KPIs: stockout rate, turnover, DIO and ageing (`dashboardService.ts`, `kpiCalculations.ts`, `analyticsService.ts`)

`getKpis(scope)` compares now with 30 days ago (`KPI_PERIOD_DAYS = 30`):

| KPI (`kpis.*`) | Formula |
|---|---|
| `totalSkus` | distinct products with `quantityOnHand > 0` |
| `totalStockValue` | Σ `quantityOnHand × unitCost`, 2 decimals |
| `lowStockItems`, `outOfStockItems`, `overstockItems` | positions with that status |
| `inventoryTurnover` | `round(COGS ÷ average daily stock value × 365 ÷ 30, 1)` over the last 30 days; 0 when the average is 0 or less. The previous value uses days 31–60 |
| `stockoutRate` | `round(out-of-stock positions ÷ all positions × 100, 1)`; 0 with no positions |

- **Previous levels** are rewound: for each position, `onHandThen = max(0, onHand − net movements since the
  period start)` and `reservedThen = min(reserved, onHandThen)`, with today's reorder point and max stock.
- **COGS** (`costOfGoodsSold`) = Σ units sold (Outbound, in `[from, to)`) × today's `unitCost`.
- **Average stock value** comes from a 60-day `dailyStockSeries`: the first 30 points give the previous
  average, the last 30 the current one.
- Each KPI is returned by `kpiChange(value, previous)` as `{ value, previous, change, changePercent }`:
  `change` to 2 decimals; `changePercent = (value − previous) ÷ |previous| × 100` to 1 decimal, or `null`
  when `previous` is 0.
- `topAtRisk` (`rankAtRisk`, 5 rows): out-of-stock positions first, highest daily sales first; then low
  positions, lowest days of cover first (no sales last), then lowest `available ÷ reorderPoint`.

The daily stock series rewinds from today's stock, so the chart always agrees with the current figures:

```text
dailyStockSeries(rows, scope, days, now):
  value = Σ stockValue of the rows in scope;   units = Σ quantityOnHand
  perDay = one SQL query over StockMovement joined to Product, since the first day:
           SUM(quantity × unitCost) and SUM(quantity), grouped by local day number
           PostgreSQL: FLOOR((EXTRACT(EPOCH FROM m."timestamp") × 1000 + offset) / DAY_MS)::int
           SQLite:     CAST((m.timestamp + offset) / DAY_MS AS INTEGER)
           an empty location list adds AND 1 = 0
  for each day from today back to the first:
      point[day] = { date, value: round(value), units }
      value -= perDay.value[day];  units -= perDay.units[day]      # undo that day's movements
```

The series is valued at today's unit costs. `getTrends(scope, range)` uses 90 days by default
(`TREND_DAYS`), `days` 7–180, or a custom `from`–`to` up to 180 days back, and returns `range { from, to,
days, custom }`, `stockValueTrend` (cut to the custom range when given), `healthByCategory` (status counts
per category, by name) and `stockByLocation` (value per location, highest first).

**Stock ageing** (`getAgingReport(scope)`):

| Output | Rule |
|---|---|
| `buckets` | Every position except out-of-stock ones goes into a bucket by days of cover: `0-7`, `8-30`, `31-60`, `61-90`, `90+`, or `no-sales` (nothing sold in 30 days); items and value per bucket |
| `tiedUpValue` | stock value of positions with over 90 days of cover (`SLOW_COVER_DAYS = 90`) or no sales |
| `dio` | `round(total stock value ÷ (COGS over the last 30 days ÷ 30), 1)`; `null` when COGS ≤ 0 |
| `slowMovers` | the 10 most valuable slow positions, with `lastSaleAt` and `daysSinceLastSale` |

`getRegionSummary(locationId)` returns, per region, the number of locations, stock value, units and the
four status counts, highest value first.

### 7.3 Alert sync (`alertService.ts`)

| Stock status | Alert type | Severity (`alertSeverity`) |
|---|---|---|
| OutOfStock | `OutOfStock` | High |
| Low | `LowStock` | High when `available ≤ reorderPoint ÷ 2`, else Medium |
| Overstock | `Overstock` | Medium when `quantityOnHand > 1.5 × maxStock`, else Low |
| Healthy | none | – |

`planAlertChanges(items, activeAlerts, recentlyResolved)` is pure and decides, per item:

```text
wanted = evaluateAlert(item)                       # { type, severity } or nothing
for each active alert of the item:
    if its type is wanted.type and no alert is kept yet:
        keep it; if its severity differs -> updateSeverity
    else -> resolve                                # problem gone, type changed, or a duplicate
if wanted and nothing was kept
   and no alert of this item and type was resolved in the last 24 hours (RESOLVE_COOLDOWN_HOURS):
    create { inventoryItemId, type, severity }
```

- `syncAlerts(prisma, { inventoryItemIds?, now? })` loads the items, their active alerts and the alerts
  resolved in the last 24 hours, plans, and writes in one `$transaction`: `createMany` (status `Open`,
  `createdAt = now`), `updateMany` to `Resolved` with `resolvedAt = now`, and the severity updates. It
  returns the plan, which the scheduled job uses for the digest (§7.10).
- `syncAlertsForItems(tx, ids, now)` does the same for the given items inside the caller's transaction, so
  alerts change in the same commit as the stock (transfers, imports, the data sync, backorder fulfilment,
  applying a forecast).
- The cooldown applies to any resolved alert, whether a person or the sync resolved it (D-07).

`listAlerts({ locationId, status, severity, type })` returns `{ summary, alerts }`. The summary counts
`open`, `acknowledged` and `resolved`, and `high`, `medium`, `low` over active alerts only. Alerts are
ordered by status (Open, Acknowledged, Resolved), then severity (High first), then newest first.

`updateAlertStatus(id, user, status)`:

| From | Allowed to | Otherwise |
|---|---|---|
| Open | Acknowledged, Resolved | – |
| Acknowledged | Resolved | 409 `Alert is already Acknowledged and cannot be changed to Acknowledged` |
| Resolved | nothing | 409 `Alert is already Resolved and cannot be changed to <status>` |

The checks run in this order: resolving needs an actor (403); the alert must exist and, for a Manager, be at
their location (404 `Alert not found`); the change must be allowed (409). Then the update (with `resolvedAt`
set when resolving) and its audit row (`alert.acknowledge` or `alert.resolve`) are saved in one transaction.

### 7.4 Transfers (`transferService.ts`)

**Suggestions** are built over all locations, so a donor outside the user's scope still counts
(`computeAllTransferSuggestions`); `listTransferSuggestions(locationIds, limit)` keeps those whose source
or destination is in scope, returns at most `limit`, and summarises all matches as `{ count, units, value }`.

```text
target(row)  = reorderPoint + 14 × avgDailyOutbound          # TRANSFER_COVER_DAYS = 14
surplus(row) = floor(available − max(target, 0))             # what a donor can spare
need(row)    = min(ceil(target − available), maxStock − quantityOnHand)

for each product:
  remaining[row] = surplus(row) for rows with surplus > 0
  receivers = Low and OutOfStock rows: OutOfStock first, then lowest days of cover, then id
  for each receiver with need > 0:
      donor = the best row at another location with remaining >= 5:
              Overstock first, then the largest remaining surplus, then id
      if none: next receiver
      qty = max(5, floor(min(need, remaining[donor]) ÷ 5) × 5)
      if qty > receiver.maxStock − receiver.quantityOnHand: next receiver   # a whole pack must fit
      remaining[donor] −= qty
      add { id: "<productId>-<fromLocationId>-<toLocationId>", quantity: qty,
            value: qty × unitCost, reason: reasonFor(...) }
sort: OutOfStock receivers first, then value (highest first), then id
```

Each receiver gets at most one suggestion, from its single best donor (D-16).

**`createTransfer(user, request)`** (after `assertMayAct(user, 'transfer stock')`):

1. Same source and destination: 400 `Choose two different locations`.
2. In one transaction: both positions must exist (400 `This product is not stocked at both locations`) and
   `quantity ≤ available` at the source (400 `Only N <product> available at <location>`). The destination's
   max stock is not checked.
3. Reference: the highest existing `TRF-` number + 1, padded to 6 digits.
4. Two `Transfer` movements (−quantity at the source, +quantity at the destination), on-hand decreased and
   increased, `lastUpdated` set.
5. `syncAlertsForItems` for both positions, then audit `transfer.create` with the reference as `entityId`.
6. Returns `{ reference, productId, fromLocationId, toLocationId, quantity, movedAt }` with status 201.

### 7.5 Purchase-order draft (`purchaseOrderService.ts`)

```text
buildPurchaseOrderDraft({ locationIds?, category? }):
  rows    = loadInventoryRows(all locations)
  covered = Σ suggestion quantity per (productId, toLocationId), over all transfer suggestions
  for each row in scope (and in the category, if given)
          with available <= reorderPoint and suggestedReorderQty > 0:
      qty = suggestedReorderQty − covered[productId, locationId]
      if qty > 0: add a line { …, quantity: qty, lineValue: qty × unitCost } under the row's supplier
  lines per supplier:  OutOfStock first, then line value (highest first), then product name
  suppliers:           total value (highest first), then name
  return { generatedAt, totalUnits, totalValue, lineCount, suppliers }
```

Stock that a suggested transfer will bring is not ordered again. The CSV and Excel files have the columns
Supplier, SKU, Product, Category, Location, Status, Available, Reorder Point, Order Qty, Unit Cost (INR) and
Line Value (INR). Both downloads write the audit action `purchaseOrder.export`.

### 7.6 Stock import (`importService.ts`, D-20)

```text
importStock({ fileName, contentBase64, mode }, user):
  buffer = base64 decode             empty -> 400; over 2 MB (MAX_IMPORT_BYTES) -> 400
  raw    = readSheet(buffer, fileName)    # CSV via parseCsv, or the first Excel sheet
  map headers: lower-case, with spaces, "_" and "-" removed -> sku, location, onhand, reserved,
               reorderpoint, maxstock
  missing SKU, Location or OnHand column -> 400; blank rows dropped;
  no rows -> 400; over 10,000 rows (MAX_IMPORT_ROWS) -> 400
  planned = planImport(rows)         # read-only; line number = row index + 2
  preview -> { ok: true, result }
  apply with any error row -> { ok: false, result }  # the route answers 400 with the preview
  apply -> applyImport(planned)      # reference IMP-NNNNNN
```

Row checks, all reported together on the row:

| Check | Error text |
|---|---|
| SKU present and known (case-insensitive) | `SKU is missing` / `Unknown SKU "<sku>"` |
| Location present and matched by `matchLocation`: exact name, then city, then a name prefix, each only if exactly one location matches | `Location is missing` / `Unknown location "<text>"` |
| OnHand present, whole number ≥ 0 (commas allowed) | `OnHand is required` / `OnHand must be a whole number of 0 or more` |
| Reserved and ReorderPoint ≥ 0; MaxStock > 0 | `… must be a whole number of 0 or more` / `MaxStock must be a whole number above 0` |
| A position not stocked yet needs ReorderPoint and MaxStock | `ReorderPoint and MaxStock are required for a product not yet stocked at this location` |
| One row per SKU and location | `Duplicate of line N (same SKU and location)` |
| Reserved ≤ OnHand (current reserved when the column is empty) | `Reserved (R) cannot be more than OnHand (H)` or a hint to add a Reserved value |
| ReorderPoint < MaxStock (current values fill empty columns) | `ReorderPoint (R) must be below MaxStock (M)` |

Each row ends as `new`, `update`, `unchanged` (same on-hand, reserved, reorder point and max stock) or
`error`. The summary is `{ rows, valid, errors, unchanged, unitsChange, newItems }`.

`applyImport` runs one transaction with a 60-second timeout (`{ timeout: 60_000 }`): the next `IMP-`
reference (highest of the audit trail's `entityId` and the movement references, + 1), an update or create
per `new` and `update` row, an `Adjustment` movement for every on-hand change, `syncAlertsForItems`, then
audit `import.stock`. The file's OnHand is a counted level, not a change. Planning reads outside the write
transaction, so a movement saved between the two is overwritten by the file's count.

### 7.7 Backorders (`backorderService.ts`)

- `listBackorders(scope, filters)` orders Open before Fulfilled, then oldest first, then id. Its summary
  (`open`, `openUnits`, `openValue` at `unitPrice`, `fulfilledLast30Days`) follows the location and product
  filters but not the status filter. Each row carries `ageDays`, `available` and `canFulfil`.
- `shipBackorder(tx, backorder, now)`: an `Outbound` movement of −quantity with reference
  `BO-<id, 6 digits>`, on-hand decreased, status `Fulfilled` with `fulfilledAt`.
- `fulfilCoveredBackorders(tx, inventoryItemIds?, now)`: open backorders for those items, oldest first;
  each is shipped while available stock covers it. **Strictly first in, first out:** when an order cannot be
  covered, its product and location are blocked for the rest of the run, so a newer, smaller order never
  jumps an older one. Then `syncAlertsForItems` for the items shipped from.
- Called by the data sync (for the items it touched) and by the 5-minute job through
  `fulfilAllCoveredBackorders` (all items, own transaction). Neither writes an audit row.
- `fulfilBackorder(user, id, scope)` (manual, actors only): 404 `Backorder not found` outside scope; 409
  `This backorder is already fulfilled`; 409 `Not enough stock: X available, the order needs Y`; then ship,
  `syncAlertsForItems` and audit `backorder.fulfil`, in one transaction. The manual route checks only this
  order's stock, not the first-in-first-out queue.

### 7.8 ERP / WMS data sync (`sync/sources.ts`, `sync/syncService.ts`, D-22)

A source implements `SyncSource { name, fetchChanges({ cursor, now, db }) → { rows, cursor } }`.
`configuredSource()` returns the simulated source, the HTTP source (when `ERP_URL` is set) or `null` (off).

| Source | Behaviour |
|---|---|
| `simulatedErpSource` | mulberry32 seeded with `floor(now ÷ 60,000)`, so the same minute gives the same rows. 10 good rows from positions with more than 20 on hand, references `ERP-<yyyymmddHHMM>-001` to `-010`, timed 10 to 1 minutes before now: Inbound of 10–49 units (70% of warehouse rows, 10% of store rows), otherwise Outbound of 1 to min(8, on hand − 1) units. 2 bad rows: `-901` with SKU `UNKNOWN-999` and `-902`, a sale 50 units larger than the stock. Cursor = now |
| `createHttpErpSource(url, { apiKey })` | `GET <ERP_URL>?since=<cursor>` with `Accept: application/json`, `Authorization: Bearer <ERP_API_KEY>` and a 30-second timeout. Up to 4 attempts (`HTTP_MAX_RETRIES = 3`): network errors, 5xx and 429 are retried after `Retry-After` seconds (capped at 300) or 1, 2, then 4 seconds; other 4xx stop at once. The body must be `{ rows: [...], cursor? }`, else `ERP response has no "rows" list` |

```text
runSync(db, source):                       # module flag `running`: one run per process
  if running -> throw "A sync is already running"
  cursor = cursor of the newest Succeeded run of this source
  run    = SyncRun { source, status: Running }
  batch  = source.fetchChanges({ cursor, now, db });  rows = first 5,000 rows (MAX_ROWS_PER_RUN)
  planned, rejected, skipped = planRows(rows)          # read-only checks below
  one transaction:
      per planned row: StockMovement, quantityOnHand += quantity, lastUpdated = now,
                       quantityReserved lowered to quantityOnHand if it is now higher
      SyncRejection rows (rowJson cut to 2,000 characters)
      syncAlertsForItems(touched), then fulfilCoveredBackorders(touched)
  run -> Succeeded { rowsRead, rowsApplied, rowsSkipped, rowsRejected, cursor: batch cursor or the old one }
  any error -> run Failed with the message (500 characters at most); nothing from the batch is saved
```

`planRows` checks each row in this order; the first failure decides:

| Check | Result | Reason saved |
|---|---|---|
| Shape (`rowSchema`): `reference` 1–64, `sku` 1–64, `location` 1–120, `type` one of the four, `quantity` a non-zero whole number, `timestamp` ISO 8601 with offset | rejected | `<field>: <message>` |
| SKU known (case-insensitive) | rejected | `Unknown SKU <sku>` |
| Location matched (`matchLocation`, §7.6) | rejected | `Unknown location "<text>"` |
| Inbound must be positive | rejected | `A delivery (Inbound) must add stock: quantity must be positive` |
| Outbound must be negative | rejected | `A sale (Outbound) must take stock away: quantity must be negative` |
| At most 5 minutes in the future (`FUTURE_TOLERANCE_MS`) | rejected | `Timestamp is in the future` |
| Same reference, product and location earlier in this batch | skipped | – |
| Same reference, product and location already in `StockMovement` | skipped | – |
| Product stocked at that location | rejected | `<sku> is not stocked at <location>` |
| Stock stays at 0 or more, counting earlier rows of the batch | rejected | `Stock would go below zero (X on hand, change Y)` |

Rows past the first 5,000 are not loaded, yet the run still saves the batch's cursor. They are picked up
by the next run only if the ERP's cursor stops at the last row it sent, so an ERP feed should page at
5,000 rows or fewer. `listSyncRuns` and `listSyncRejections` page the log, newest first;
`lastSuccessfulSyncAt` is the `finishedAt` of the newest Succeeded run.

### 7.9 Forecast (`forecast.ts`, `forecastService.ts`, D-23)

History: units sold (Outbound) per day for 90 complete days (`HISTORY_DAYS`; today is excluded). The
forecast starts today.

```text
fitDemandModel(history):
  level          = mean of the last 28 days                     # LEVEL_WINDOW_DAYS
  weekdayIndex[w]= mean(units on weekday w) ÷ mean(all 90 days), 3 decimals; 1 with no data
  sigma          = sqrt(mean over the last 28 days of (actual − level × weekdayIndex[w])²)
forecastDays(model, weekdays) = level × weekdayIndex[w], 1 decimal, for 28 days   # FORECAST_HORIZON_DAYS
suggestLevels(model, upcoming, leadTime):                       # LEAD_TIME_DAYS: Warehouse 7, Store 3
  if level <= 0 -> null                                         # no sales in the last 28 days
  leadTimeDemand = Σ forecast for the first leadTime days
  safetyStock    = 1.65 × sigma × sqrt(leadTime)                # SERVICE_LEVEL_Z: about 95% service
  reorderPoint   = max(1, ceil(leadTimeDemand + safetyStock))
  maxStock       = max(ceil((reorderPoint + 14 × level) ÷ 5) × 5, reorderPoint + 5)
```

`getProductForecast(productId, locationId)` returns, per location in scope, `{ inventoryItemId,
locationId, locationName, locationType, avgDailyDemand, forecastUnits, leadTimeDays, current, suggested }`,
plus a series of the last 28 days of actual sales followed by 28 days of forecast, and the `method` text
(404 `Product not found` or `Product not found at this location`).

`applyForecastLevels(user, inventoryItemId, scope)`: 404 `Inventory item not found` outside scope; 409
`No sales in the last 90 days, so there is nothing to forecast` when `suggestLevels` returns `null`; else,
in one transaction, it writes the new `reorderPoint` and `maxStock`, runs `syncAlertsForItems` and records
audit `inventory.applyForecast`. It returns `{ inventoryItemId, before, after }`.

### 7.10 Notifications (`notificationService.ts`, D-19)

| Channel | Used when | Delivery |
|---|---|---|
| Email | `SMTP_URL` set and `ALERT_EMAIL_TO` not empty | nodemailer transport (cached), from `ALERT_EMAIL_FROM` or the default sender, plain text |
| Webhook | `ALERT_WEBHOOK_URL` set | `POST` JSON `{ "text": "*<subject>*\n<body>" }`, 10-second timeout; a non-2xx answer counts as a failure |
| Outbox | neither is configured | one `Notification` row: channel `Outbox`, recipient `In-app outbox`, status `Logged` |

- `deliver(subject, body)` tries each configured channel and saves one `Notification` row per attempt
  (`Sent`, or `Failed` with the error). It never throws.
- `scrub()` replaces the configured `SMTP_URL` and webhook URL, and any `user:password@` in a URL, with
  `[redacted]`, and cuts the text to 500 characters, so errors never show secrets (NFR-15).
- `sendAlertDigest(created)` keeps the new alerts at or above `NOTIFY_MIN_SEVERITY` (High > Medium > Low),
  High first, and sends **one** message: subject `N new inventory alert(s)`, with ` (H High)` when there are
  High ones, and a body line per alert. It never throws. It is called only by the 5-minute job with the
  alerts that job created; alerts created inside a transfer, import, sync, backorder or forecast transaction
  are not sent in a digest.
- `sendTestNotification(user)` sends a fixed test message and records audit `notification.send`.
- `getNotificationSettings()` shows whether each channel is configured, the email recipients and the
  minimum severity, never the URLs.

### 7.11 Audit trail (`auditService.ts`, D-18, NFR-09)

`AUDIT_ACTIONS` (11): `auth.login`, `alert.acknowledge`, `alert.resolve`, `transfer.create`,
`purchaseOrder.export`, `import.stock`, `export.inventory`, `notification.send`, `sync.run`,
`backorder.fulfil`, `inventory.applyForecast`.

`recordAudit(actor, { action, entityType, entityId?, summary, details? }, db = prisma)` writes `userId`,
`userName` and `role` (both `System` when there is no actor), the action, `entityType`, `entityId` as text,
a one-line `summary` and `details` as JSON text. Passing `tx` as `db` puts the row in the caller's
transaction. The code only ever inserts audit rows. `listAudit` returns newest first (by `id`) as
`{ items: [{ id, at, userName, role, action, entityType, entityId, summary, details }], total, page,
pageSize, totalPages }`. The inventory CSV export (`/inventory/export`) is not audited; the Excel export is.

### 7.12 AI insights (`services/ai/`, D-10 to D-12)

```text
POST /ai/ask { question, locationId?, previousQuestion? }       # POST /ai/summary: buildSummaryContext
  scope   = resolveLocationScope(user, locationId)
  context = buildQuestionContext(question, scope, previousQuestion)
            interpretation = interpretQuestion(question, known values, previousQuestion)   # rules, no LLM
            rows           = inventory rows in scope, narrowed by the interpretation
            items          = selectRowsForIntent(...), at most 25 (MAX_ITEMS)
            metrics        = exact figures, already formatted (₹ en-IN), plus the data description
  provider = mockProvider when the intent is help or offTopic, else the configured provider
  answer   = provider.answerQuestion(context)
             on any provider error: mockProvider writes the answer from the same context, with the notice
             "The AI service was unavailable, so the offline assistant wrote this answer from the same data."
  return { answer, provider, model, usedFallback, notice, basedOn, generatedAt, disclaimer,
           intent, understoodAs, followUp, suggestions }
```

- **Interpreter** (`questionInterpreter.ts`): intents are tried in this order: help, slowMoving,
  topSellers, runOutSoon, outOfStock, overstock, reorder, alerts, locationBreakdown, stockValue,
  categoryBreakdown, lowStock, overview; `product` applies when products are named without another intent.
  A question is `offTopic` unless it uses an inventory word, matches a strong intent (not `stockValue` or
  `overview`), or names a category, location or product. The look-ahead defaults to 7 days; "N days" is
  clamped to 1–90; today = 1, tomorrow = 2, week = 7, fortnight = 14, month = 30. A follow-up (starting
  with a word such as "and", "also", "what about", or a short question with only a filter) keeps the
  previous question's intent, look-ahead and filters unless it sets its own.
- **Context** (`insightContext.ts`): `basedOn` returns the same facts the provider saw, so people can check
  every number. AI "slow moving" means over 60 days of cover (`SLOW_COVER_DAYS = 60` here), not the 90
  days used by the ageing report. The daily summary context holds the KPIs, alert counts, the 5 most at-risk
  positions and the 5 largest overstocks.
- **Claude provider** (`llmProvider.ts`): `client.beta.messages.create` with `model: LLM_MODEL`,
  `max_tokens: 16000`, `betas: ['server-side-fallback-2026-07-01']`, `fallbacks: 'default'`,
  `output_config: { effort: 'medium' }` and `system: SYSTEM_PROMPT`. The user message carries the data as
  JSON inside `<inventory_data>` (with a field guide) and the question inside `<question>`. A refusal or an
  empty answer raises `AIProviderError`, which triggers the fallback (NFR-12).
- **Offline provider** (`mockProvider.ts`): template answers built from the same context; it is the default.
- Every response carries the disclaimer `AI-generated from your inventory data. Review the numbers before
  acting on them.` and follow-up suggestions (`suggestions.ts`).
- There is no server-side cache. The browser caches the daily summary for 15 minutes (§9.6).

### 7.13 Health and data freshness (`app.ts`, `routes/status.ts`)

- `GET /api/health` runs `SELECT 1` through Prisma and answers 200 `status: ok` or 503 `status: degraded`
  with `database: unreachable`, plus `version` (from `server/package.json`), `databaseLatencyMs`,
  `uptimeSeconds`, `aiProvider`, `syncSource` and `time`. Docker and Caddy use it (§12, NFR-19, NFR-23).
- `GET /status/freshness`: `lastMovementAt` (newest movement), `lastImportAt` (newest `import.stock`
  audit row), `lastUpdatedAt` (the later of the two), `minutesSinceUpdate`, and `stale` when there is no
  update or it is older than 24 hours (`STALE_AFTER_HOURS`). For the sync: `syncEnabled`, `lastSyncAt`
  (`lastSuccessfulSyncAt`), `minutesSinceSync`, `syncStaleAfterMinutes`, and `syncStale` when the sync is on
  and has never succeeded or last succeeded more than `SYNC_STALE_AFTER_MINUTES` ago (NFR-01, NFR-02).

### 7.14 Shared utilities (`utils/`)

| Utility | Behaviour |
|---|---|
| `resolveDateRange({ days, from, to }, now, maxLookback)` | Returns `{ from, to, days, lookback, custom }`. Errors (400): `Give both "from" and "to" for a custom date range`; `"from" must be on or before "to"`; `"to" cannot be in the future`; `"from" can be at most N days back (from YYYY-MM-DD)`. `inRange(key, range)` tests a day key |
| `dates.ts` | `startOfDay`, `addDays`, `dayKey` (local `YYYY-MM-DD`), `dayKeysEndingToday` |
| `csv.ts` | RFC 4180 quoting, CRLF line ends; a text value starting with `=`, `+`, `-`, `@`, tab or carriage return gets a leading `'` (formula-injection guard). Routes add a UTF-8 BOM so Excel reads the file correctly |
| `xlsx.ts` | `toXlsx` (exceljs; bold, frozen header row; the same guard), `parseCsv`, `readSheet` (CSV or the first Excel sheet of an upload) |
| `AppError`, `asyncHandler` | §10 |

## 8. Scheduled jobs and process lifecycle (`index.ts`)

| Job | When | Steps | On error |
|---|---|---|---|
| Alert job, `runAlertSync` | at start-up, then every 5 minutes (`ALERT_SYNC_INTERVAL_MS`) | 1. `syncAlerts(prisma)` over all items; logs `[alerts] N created, N resolved, N re-rated` when anything changed. 2. `sendAlertDigest(plan.create)`; logs `[notify] Alert digest: …`. 3. `fulfilAllCoveredBackorders(prisma)`; logs `[backorders] N fulfilled from new stock` | caught; logs ``[alerts] Could not sync alerts. Has the database been created? Run `npm run seed`.`` |
| Data sync, `runDataSync` | only when `SYNC_SOURCE` is not `off`: at start-up, then every `SYNC_INTERVAL_MINUTES` (15) | skipped when there is no source or a run is going; `runSync(prisma, source)`; logs `[sync] <source>: X loaded, Y skipped, Z rejected` or `[sync] <source> failed: <error>` | caught; logs `[sync] Could not run the data sync:` |

Both timers use `.unref()`, so they never keep the process alive on their own. The sync cannot overlap
itself (`isSyncRunning()`); the alert job has no such guard. Both jobs run inside every app process, so
running two app instances would run them twice (the `running` flag is per process).

**Start-up** (`start()`):

1. Importing `config/env.ts` validates the settings; a bad setting stops the process (§4).
2. `await runAlertSync()`, then the 5-minute timer.
3. When the sync is on: `await runDataSync()`, then its timer.
4. `createApp().listen(API_PORT)`; logs `[server] API ready at http://localhost:<port>/api (AI: <provider>,
   sync: <source>)`.

Steps 2 and 3 finish before the server listens. With `SYNC_SOURCE=http` and an ERP that does not answer,
the first run can take about two minutes (4 attempts of up to 30 seconds, plus 1 + 2 + 4 seconds of
waiting) or longer when the ERP sends `Retry-After`. Until then `/api/health` does not answer, so Docker's
health check (40-second start period) and Caddy see the app as down.

**Stop** (on `SIGTERM`; Docker sends it on `docker compose stop` and on upgrades):

1. `stopping = true`; a `request` listener added first (`prependListener`) sets `Connection: close` on every
   response from now on, so the proxy does not reuse the connection.
2. Logs `[server] Stopping: finishing open requests`.
3. A safety timer (8 seconds, `.unref()`) logs `[server] Requests still running after 8 s: stopping anyway`
   and exits with code 0.
4. `server.close()` stops accepting connections; once all are closed it runs `prisma.$disconnect()` and
   exits with code 0.
5. Every 100 ms `server.closeIdleConnections()` closes keep-alive connections as soon as their request ends.

`init: true` in Compose passes the signal to Node, and `stop_grace_period: 10s` leaves room for the
8-second window (NFR-19). Only `SIGTERM` is handled; `SIGINT` (Ctrl+C in development) keeps Node's default.

## 9. Client design

### 9.1 Start-up and data access

- `main.tsx` creates one `QueryClient`: `staleTime: 30_000`, `refetchOnWindowFocus: false`, and one retry,
  never for an `ApiError` with a 4xx status. Providers, outer to inner: `QueryClientProvider`,
  `BrowserRouter`, `ToastProvider`, `AuthProvider`, `ErrorBoundary`, `App`.
- `lib/api.ts`:
  - `apiFetch<T>(path, { method, body, query, signal, auth })` calls `buildUrl` (adds `/api`, drops empty
    query values), sends cookies (`credentials: 'same-origin'`) and the in-memory Bearer token, and parses
    JSON.
  - A non-2xx answer becomes `ApiError(status, code, message)` from the server's `{ error }`, or `HTTP_ERROR`.
  - A network failure becomes `ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check that it is
    running.')`.
  - A 401 on a call with `auth !== false` calls the sign-out handler.
  - `apiDownload(path, query, fallbackName)` saves a file, using the name from `Content-Disposition`.
- In development Vite serves the client on port 5173 and proxies `/api` to `http://localhost:4000`; in
  production the API serves the built client itself (§3.1), so the browser always calls the same origin.

### 9.2 Routes and lazy pages (`App.tsx`)

`/login` stands alone. Every other route sits inside `RequireAuth` › `LocationScopeProvider` › `AppLayout`.
All pages except Login and NotFound are loaded with `React.lazy`; `AppLayout` shows `PageLoading` in a
`Suspense` while a page's code downloads.

| Path | Page (under `client/src/pages/`) | Menu group (label) | Shown in the menu to |
|---|---|---|---|
| `/login` | `LoginPage` | – | everyone (public) |
| `/` | `DashboardPage` | Overview (Home) | all roles |
| `/inventory` | `inventory/InventoryPage` | Overview | all roles |
| `/products/:productId` | `ProductPage` | Inventory stays highlighted (`matches: ['/products']`) | – |
| `/alerts` | `alerts/AlertsPage` | Overview | all roles |
| `/ai` | `ai/AiInsightsPage` | Overview (AI Insights) | all roles |
| `/transfers` | `transfers/TransfersPage` | Act | all roles |
| `/purchase-orders` | `purchaseOrders/PurchaseOrdersPage` | Act (Purchase orders) | all roles |
| `/backorders` | `backorders/BackordersPage` | Act | all roles |
| `/reports` | `reports/ReportsPage` | Act | all roles |
| `/import` | `import/ImportPage` | Admin (Import stock) | Planner, OpsHead |
| `/notifications` | `notifications/NotificationsPage` | Admin | Planner, OpsHead |
| `/sync` | `sync/SyncPage` | Admin (Data sync) | Planner, OpsHead |
| `/activity` | `activity/ActivityPage` | Admin (Activity log) | Planner, OpsHead |
| `/styleguide` | `StyleguidePage` | not in the menu | – |
| `*` | `NotFoundPage` | – | – |

### 9.3 Menu and role gating

- `components/layout/navigation.ts` defines `NAV_ITEMS` with a `group` (Overview, Act, Admin) and optional
  `roles`; `navItemsFor(role)` filters them for `Sidebar` (desktop, collapsible, `ivd.sidebarCollapsed`)
  and the mobile drawer. `NavLink` marks the current page with `aria-current="page"`.
- Hiding a menu item is only a convenience. The Admin pages also check `canAct(user.role)` and show
  `RoleRestricted` to a Manager who types the URL, and the server refuses anyway (§3.2).
- Buttons that change data (Approve a transfer, Fulfil a backorder, Apply a forecast, Resolve an alert,
  Import) are shown only to actors (`canAct`). Acknowledge is open to every role.

### 9.4 Session (`auth/AuthContext.tsx`, `auth/RequireAuth.tsx`)

- `localStorage` key `ivd.session` remembers the profile only, never the token (`lib/storage.ts` wraps
  every access in try/catch). With a remembered profile the app paints at once while `GET /auth/me`
  re-checks the cookie; without one, `RequireAuth` shows a skeleton until `/auth/me` answers, then
  redirects to `/login` with `state.from` when signed out.
- `login()` calls `POST /auth/login`. The cookie is the session; the returned token is kept in memory only
  (`setAuthToken`).
- Any 401 from an authenticated call signs the user out: in-memory token, stored profile and the whole
  query cache (`queryClient.clear()`) are cleared, and the toast says `Your session has expired. Please sign
  in again.`
- `logout()` calls `POST /auth/logout` (errors ignored) and does the same clean-up.

### 9.5 Location and region scope (`state/LocationScope.tsx`)

- Planners and Operations Heads choose a location and a region in the top bar (`ScopeControls`). The
  choice is remembered per user (`ivd.location.<userId>`, `ivd.region.<userId>`).
- Choosing a region clears a location outside it; choosing a location clears a region it is not in.
- A Manager is locked to their own location and has no region control.
- Pages read the scope with `useLocationScope` or `usePageScope` and pass `locationId` and `region` to the
  API; the server checks them again.

### 9.6 Server state: TanStack Query keys and cache times

Default: data is fresh for 30 seconds. Keys include every filter, so each combination is cached apart.

| Key | Hook / file | Cache rule |
|---|---|---|
| `['dashboard', 'kpis', loc]`, `['dashboard', 'trends', loc]` | `api/dashboard.ts` (`dashboardKeys`) | default |
| `['dashboard', 'home-kpis', loc, region]`, `['dashboard', 'home-trends', loc, region, period]` | `components/dashboard/useHomeData.ts` | trends keep the previous data while loading |
| `['dashboard', 'kpis', 'report', loc, region]` | `pages/reports/ReportsPage.tsx` | default |
| `['inventory', query]` | `api/inventory.ts` | keeps the previous page on screen |
| `['product', id, loc]`, `[…, 'movements', period]`, `[…, 'forecast']` | `api/products.ts`, `api/forecast.ts` | movements keep the previous data |
| `['alerts', loc]` (`alertKeys`) | `api/alerts.ts` | default |
| `['ai', 'status']` / `['ai', 'summary', loc]` | `api/ai.ts` | 10 minutes / **15 minutes** |
| `['analytics', 'aging', loc, region]`, `['analytics', 'regions', loc]` | `api/analytics.ts` | default |
| `['transfers', 'suggestions', loc, region, limit]` (`transferKeys`) | `api/transfers.ts` | default |
| `['purchase-orders', 'draft', loc, region, category]` | `api/purchaseOrders.ts` | default |
| `['backorders', query]` | `api/backorders.ts` | keeps the previous data |
| `['notifications', page]`, `['notifications', 'settings']` | `api/notifications.ts` | default; page size 20 |
| `['audit', action, page, pageSize]` | `api/audit.ts` | default; page size 25 |
| `['status', 'freshness']` | `api/status.ts` | refetched every 60 seconds |
| `['sync', 'status']`, `['sync', 'runs', page]`, `['sync', 'rejections', page]` | `api/sync.ts` | refetched every 60 seconds; page sizes 15 and 10 |
| `['locations']`, `['categories']` | `api/queries.ts` | 10 minutes |

After a change, mutations refresh what it affects:

| Mutation | Invalidates |
|---|---|
| Acknowledge or resolve an alert | `['alerts']` and `['dashboard']` |
| Transfer, backorder fulfilment, apply forecast, manual sync, import apply | every query |
| Test notification | `['notifications']` |
| Home "Refresh" button | `['dashboard']`, `['transfers']`, `['purchase-orders']`, `['analytics']`, `['alerts']`, `['status']` |

### 9.7 Filters in the URL

- **Inventory** (`pages/inventory/inventoryParams.ts`): `search`, `category`, `status`, `region`, `sort`,
  `order`, `page`, `pageSize` (20, 50 or 100). Invalid values fall back to the defaults (product name,
  ascending, page 1, 20 rows). The location is not in the URL: it comes from the global scope; the region is
  mirrored both ways with the global scope. The search box is debounced by 300 ms (`useDebouncedValue`).
- **Alerts** (`pages/alerts/AlertsPage.tsx`, `alertFilters.ts`): `tab` (Active, Open, Acknowledged,
  Resolved, All; default Active), `severity` and `type` (default All), written with `replace: true`. The page
  loads all alerts for the scope and filters and groups them in the browser.
- **Global search** in the top bar goes to `/inventory?search=<text>` from any page.
- Other pages keep their filters in component state and take location and region from the global scope.

### 9.8 Shared components and charts

| Area | Components |
|---|---|
| Layout (`components/layout/`) | `AppLayout` (skip link, sidebar, top bar, banner, page error boundary, `Suspense`), `Sidebar`, `TopBar` (global search), `ScopeControls` (`RegionSwitcher`, `DataFreshness`: "Data updated N min ago", amber when stale), `StaleDataBanner` (shown when `syncEnabled` and `syncStale`, with a "Check the data sync" link for actors), `Logo` |
| UI (`components/ui/`) | `Button`, `Card`, `ChartCard`, `DataTable` (sorting, paging, loading, empty and error states), `EmptyState` and `ErrorState`, `Fields` (`TextField`, `SelectField`), `KpiCard` (value and change against the last period), `PageHeader` (sets the tab title), `PeriodPicker` (presets or a custom From–To range checked by `validateRange`), `SegmentedControl` (radio group), `Skeleton`, `StatusBadge` (icon + text + colour from `STATUS_META`), `AlertBadges`, `Toast` (5 seconds, `aria-live`) |
| Home (`components/dashboard/`) | `NeedsActionPanel` (suggested transfers, reorders to place, high-severity alerts), `AtRiskList`, `RegionSummaryCard`, `useHomeData` |
| Charts (`components/charts/`, Recharts) | Home: `StockValueTrendChart`, `CategoryHealthChart`, `LocationStockChart`, `StockAgingChart`. Product page: `MovementCharts` (daily in, out, transfers, adjustments and closing stock), `ForecastChart` (28 days of sales, then 28 days of forecast) |
| Chart theme (`chartTheme.tsx`) | One look for every chart: slate grid and axes, 12 px ticks, `SERIES` blue `#2A78D6` and orange `#EB6834` (warehouse blue, store orange), status colours from `STATUS_META`, a blue ramp with orange for tied-up stock in ageing, `ChartTooltip`, `ChartLegend`, `ChartDataTable`; animation only when reduced motion is off (`ANIMATE`) |
| Formatting (`lib/format.ts`) | `en-IN`: `formatCurrency`, `formatCurrencyCompact`, `formatNumber`, `formatPercent`, `formatDate`, `formatRelativeTime`, `formatDaysOfCover` and others |
| Print (`pages/reports/PrintStyles.tsx`) | Hides the app frame when printing Reports and Purchase orders, so they fill an A4 page |

Home presets are 30, 60 and 90 days with a custom range up to 180 days back (`MAX_TREND_LOOKBACK_DAYS`);
the product page uses the same presets within its 90-day history (`MOVEMENT_HISTORY_DAYS`).

### 9.9 Accessibility (NFR-10)

- A "Skip to main content" link (`#main-content`) comes first. On every route change focus moves to
  `<main tabIndex={-1}>`, and `usePageTitle` sets the tab title (for example "Alerts · Inventory
  Visibility"), which screen readers announce.
- Status is never shown by colour alone: `StatusBadge` always has an icon and a text label.
- Each chart has a screen-reader table of its numbers (`ChartDataTable`, inside an `sr-only` wrapper) and
  follows `prefers-reduced-motion`.
- `SegmentedControl` is a `radiogroup`; the menu marks the current page with `aria-current="page"`; toasts
  use an `aria-live` region and errors use `role="alert"`; `StaleDataBanner` uses `role="status"`.
- `src/test/a11y.test.tsx` runs axe-core on the login, alerts and AI pages, `DataTable`, the error boundary
  and page titles. The `color-contrast` and `region` rules are off there because jsdom cannot judge them;
  contrast is checked by hand (see [NFR](05-NFR.md)).

### 9.10 Error and empty states

- Tables (`DataTable`) and charts (`ChartCard`) each show a skeleton while loading, an error with a Retry
  button, a helpful empty message, or the content.
- `errorText(error, fallback)` shows the server's message from an `ApiError`, or
  `We couldn’t load this data.`
- A page crash is caught by `ErrorBoundary`: one inside `AppLayout`, keyed by path so navigating clears it,
  and a last-resort one in `main.tsx`. It shows `This page ran into a problem` with Reload and Go to
  dashboard, or `A new version is available` when a page's code failed to download after a deployment.
- Actions report success and failure with toasts.

## 10. Error handling and logging

### 10.1 Server errors

Every error leaves the server as `{ "error": { "code": "...", "message": "..." } }` (NFR-07).

| Source | Status | `code` | Message |
|---|---|---|---|
| `AppError.badRequest`, or Zod | 400 | `VALIDATION_ERROR` | the service's text; for Zod, `path: message` items joined by `; ` |
| Malformed JSON (`entity.parse.failed`) | 400 | `VALIDATION_ERROR` | `Request body is not valid JSON` |
| `AppError.unauthorized` | 401 | `UNAUTHORIZED` | e.g. `Please log in to continue` (default `Authentication required`) |
| `AppError.forbidden` | 403 | `FORBIDDEN` | e.g. `Only Planners and Operations Heads can transfer stock` (default `You do not have permission to do this`) |
| `AppError.notFound`, `notFoundHandler` | 404 | `NOT_FOUND` | e.g. `Alert not found`, `Route GET /api/x not found` (default `Resource not found`) |
| `AppError.conflict` | 409 | `CONFLICT` | e.g. `This backorder is already fulfilled` |
| AI rate limit | 429 | `RATE_LIMITED` | `Too many AI requests. Please wait N seconds and try again.`, with `Retry-After` |
| Anything else | 500 | `INTERNAL_ERROR` | `Something went wrong on our side`; the details go only to the log as `[unhandled error]` |

A JSON body over the size limit (100 kB, or 3 MB on `/api/import`) is stopped by `express.json`, but its
error (`entity.too.large`, status 413) is not mapped by `errorHandler`, so the client gets the 500 answer
above and the log shows `[unhandled error]`.

### 10.2 Logging

The server writes plain lines to stdout and stderr with a prefix per area. It does not log each request;
in Docker, Caddy writes one JSON access-log line per request.

| Prefix | Lines |
|---|---|
| `[server]` | API ready; stopping; requests still running after 8 s |
| `[alerts]` | created, resolved and re-rated counts; could not sync |
| `[notify]` | digest result per channel; a channel's send failed; could not send the digest |
| `[backorders]` | fulfilled from new stock |
| `[sync]` | loaded, skipped and rejected counts; run failed; could not run |
| `[ai]` | provider in use; missing-key warning; provider failed, offline assistant used |
| `[unhandled error]` | any error that reached the 500 branch |
| `[entrypoint]`, `[backup]` | Docker start-up seed; backup written, failed or stopping |

Secrets never reach the logs: notification errors pass through `scrub()`, and the settings error lists
only the names of the bad settings (NFR-15).

## 11. Test design

Tests use Vitest. They were not run for this document; the counts below were taken from the test files and
match [TEST_REPORT.md](../TEST_REPORT.md): **368 tests**, 262 server tests in 23 files and 106 client tests
in 20 files.

### 11.1 How the suites run

| | Server (`server/tests/`) | Client (`client/src/**/*.test.ts(x)`) |
|---|---|---|
| Config | `server/vitest.config.mts`: environment `node`, files `tests/**/*.test.ts`, `fileParallelism: false`, test timeout 20 s, hook timeout 180 s, `NODE_ENV=test`, a test JWT secret, `DATABASE_URL` = `TEST_DATABASE_URL` or `file:./test.db` | `client/vite.config.ts` (`test`): environment `jsdom`, setup `src/test/setup.ts` (jest-dom, cleanup, `ResizeObserver` stub), files `src/**/*.test.{ts,tsx}`, CSS off |
| Data | `tests/globalSetup.ts` runs `prisma migrate reset --force --skip-generate` once, which also seeds, so the API tests run against the full seeded data. A PostgreSQL `TEST_DATABASE_URL` uses the generated schema (after `npm run db:pg:generate`) | API calls are mocked per test |
| Helpers | `tests/helpers.ts`: one `createApp()` instance for Supertest, `loginAs(role)` with a per-role token cache, and `getAs`, `patchAs`, `postAs` | `src/test/render.tsx` (render with providers), `pages/reports/pageTestUtils.tsx` |
| Commands | `npm test` runs the server suite, then the client suite; `npm run test -w server -- <name>` runs one file | |

### 11.2 Server suites

| File | Tests | Covers |
|---|---:|---|
| `ai.test.ts` | 29 | Question interpreter, grounding rules, offline writers, Claude provider (mocked SDK) |
| `openapi.contract.test.ts` | 28 | Every mounted route is in `openapi.json`; 20 live GET responses match their schemas |
| `calculations.test.ts` | 20 | KPI maths, days of cover, reorder quantity, at-risk ranking, scoping, CSV escaping |
| `stockRules.test.ts` | 20 | Status and severity rules; the alert planner |
| `ai.api.test.ts` | 17 | AI endpoints: grounding, role scope, validation, off-topic questions, LLM-failure fallback |
| `inventory.api.test.ts` | 16 | Filters, sorting, paging, region, CSV and Excel export, scope |
| `auth.api.test.ts` | 15 | Sign-in, cookie, logout, `/auth/me`, sign-in audit, all 18 managers |
| `phase2.api.test.ts` | 11 | Custom date ranges (5 parameterised error cases), stockout rate, health check |
| `alerts.api.test.ts` | 10 | Alert list and status changes by role |
| `import.api.test.ts` | 10 | Preview, apply, row errors, role |
| `sync.api.test.ts` | 10 | ERP/WMS sync, retries, rejections, roles |
| `transfers.api.test.ts` | 10 | Suggestions and creating transfers |
| `dashboard.api.test.ts` | 9 | KPIs and trends, including `days` and `region` |
| `backorders.api.test.ts` | 8 | Scope, manual fulfilment, first in first out |
| `seedData.test.ts` | 8 | Catalogue rules: 18 locations, 180 products, unique names, demo users |
| `products.api.test.ts` | 7 | Product detail and movements |
| `analytics.api.test.ts` | 6 | Ageing and region summary |
| `forecast.test.ts` | 6 | Forecast maths; applying levels by role |
| `app.test.ts` | 5 | Health check, unknown routes, malformed JSON, `/api` protected |
| `notifications.api.test.ts` | 5 | Log, settings, test message |
| `purchaseOrders.api.test.ts` | 5 | Draft and downloads |
| `audit.api.test.ts` | 4 | Activity log and its access rule |
| `status.api.test.ts` | 3 | Data freshness |

### 11.3 Client suites

| File | Tests | Covers |
|---|---:|---|
| `pages/DashboardPage.test.tsx` | 9 | Home page |
| `components/layout/layout.test.tsx` | 9 | Menu groups, logo link to Home, region filter, freshness |
| `components/ui/components.test.tsx` | 8 | Shared UI components |
| `pages/transfers/transfers.test.tsx` | 8 | Suggestions and approval |
| `test/a11y.test.tsx` | 7 | axe checks, error boundary, page titles |
| `pages/alerts/alerts.test.tsx` | 7 | Alerts centre |
| `pages/ai/ai.test.tsx` | 7 | AI page |
| `pages/LoginPage.test.tsx` | 6 | Sign-in page |
| `pages/inventory/inventoryParams.test.ts` | 6 | URL ↔ filter conversion |
| `pages/sync/sync.test.tsx` | 6 | Data sync page, stale-data banner |
| `auth/auth.test.tsx` | 5 | Cookie session, logout |
| `lib/format.test.ts` | 5 | Number and date formats |
| `pages/import/import.test.tsx` | 5 | Import page |
| `pages/activity/activity.test.tsx` | 3 | Activity log |
| `pages/backorders/backorders.test.tsx` | 3 | Backorders page |
| `components/ui/PeriodPicker.test.tsx` | 3 | Custom date range |
| `pages/purchaseOrders/purchaseOrders.test.tsx` | 3 | Purchase-order page |
| `pages/inventory/inventory.test.tsx` | 2 | Region in the URL, exports |
| `pages/notifications/notifications.test.tsx` | 2 | Notifications page |
| `pages/reports/reports.test.tsx` | 2 | Reports page |

Test cases, the SQL reconciliation and the bug log are in the
[QA test plan](../deliverables/06-qa-test-plan-and-reconciliation.md) (NFR-13).

## 12. Build and runtime

### 12.1 npm scripts

| Where | Script | Runs |
|---|---|---|
| root | `postinstall` | `node scripts/ensure-env.mjs` |
| root | `dev` | `concurrently` the server and client `dev` scripts |
| root | `build`, `test`, `typecheck` | the server's, then the client's |
| root | `seed` | the server's `seed` |
| root | `format` | Prettier on `**/*.{ts,tsx,json,md,css}` |
| root | `screenshots` | `node scripts/screenshots.mjs` |
| root | `db:pg:schema`, `db:pg:check` | `make-postgres-schema.mjs`, without and with `--check` |
| server | `dev` / `build` / `start` | `tsx watch src/index.ts` / `tsc -p tsconfig.build.json` (to `server/dist`) / `node dist/index.js` |
| server | `test`, `test:watch`, `typecheck` | `vitest run`, `vitest`, `tsc --noEmit` |
| server | `postinstall` | `prisma generate` (SQLite client) |
| server | `db:migrate`, `db:studio` | `prisma migrate dev`, `prisma studio` |
| server | `seed` | `prisma migrate reset --force` (runs `tsx prisma/seed.ts`) |
| server | `db:pg:deploy`, `db:pg:generate`, `seed:pg` | `migrate deploy`, `generate` and `migrate reset --force` with `--schema prisma/postgres/schema.prisma` |
| client | `dev`, `build`, `preview` | `vite`; `tsc --noEmit && vite build` (to `client/dist`); `vite preview` |
| client | `test`, `test:watch`, `typecheck` | `vitest run`, `vitest`, `tsc --noEmit` |

Local development: `npm install` (creates `server/.env` and the Prisma client), `npm run seed`, then
`npm run dev` (API on 4000, web app on 5173). In production one Node process serves both the API and the
built client.

### 12.2 Docker image (`Dockerfile`)

| Stage | Base | Steps |
|---|---|---|
| `build` | `node:22-bookworm-slim` + `openssl` | Copy the package files, `scripts/` and `server/prisma`; `npm ci --ignore-scripts`; copy the rest; `prisma generate --schema prisma/postgres/schema.prisma`; build the server and the client |
| `runtime` | `node:22-bookworm-slim` + `openssl`, `curl` | `NODE_ENV=production`, `API_PORT=4000`, `CLIENT_DIST=/app/client/dist`; copy `node_modules`, the server's `dist`, `src` and `prisma`, and `client/dist`; files stay owned by root and the app runs as `USER node`; `WORKDIR /app/server`; `EXPOSE 4000`; `HEALTHCHECK` every 30 s (timeout 5 s, start period 40 s, 3 retries) with `curl -fsS http://localhost:4000/api/health`; `ENTRYPOINT docker-entrypoint.sh`; `CMD node dist/index.js` |

`deploy/docker-entrypoint.sh`: `npx prisma migrate deploy --schema prisma/postgres/schema.prisma`; when
`SEED_DEMO_DATA=true` and the database has no products, logs `[entrypoint] Empty database: loading demo
data` and runs `npx tsx prisma/seed.ts`; then `exec` the command.

### 12.3 Compose services (`docker-compose.yml`)

| Service | Image | Key settings |
|---|---|---|
| `db` | `postgres:16-alpine` | volume `db-data`; health check `pg_isready` every 10 s, 10 retries; `restart: unless-stopped` |
| `app` | `inventory-visibility-dashboard:1.5.0` (built here) | waits for a healthy `db`; `init: true`; `stop_grace_period: 10s`; environment as in §4; port 4000 only on the internal network (`expose`); `restart: unless-stopped` |
| `proxy` | `caddy:2-alpine` | ports `${HTTP_PORT:-80}` and `${HTTPS_PORT:-443}`, the same inside and out so the HTTPS redirect is right; volumes for the Caddyfile, `caddy-data` (certificates) and `caddy-config` |
| `backup` | `postgres:16-alpine` | waits for a healthy `db` and `app`; `init: true`; `PGHOST=db` and the database user; `BACKUP_KEEP_DAYS` (14); runs `/bin/sh /backup.sh`; volume `backups` |

### 12.4 Backup (`deploy/backup.sh`, NFR-20)

```text
every 30 seconds:
  if the time is 02:00 (container clock, UTC) or /backups/.first-done is missing:
      pg_dump --no-owner | gzip > /backups/ivd-YYYYMMDD-HHMM.sql.gz.tmp, then rename (no half-written dumps)
      on success: touch .first-done and log "[backup] wrote <file> (<size>)"; on failure: log "[backup] FAILED"
      delete ivd-*.sql.gz older than BACKUP_KEEP_DAYS days
      wait 61 seconds (so 02:00 runs once)
SIGINT or SIGTERM: log "[backup] stopping" and exit 0
```

The dumps stay on the same Docker host; restore steps are in [DEPLOYMENT.md](../DEPLOYMENT.md).

### 12.5 Proxy (`deploy/Caddyfile`, NFR-14)

- Global option `http_port {$HTTP_PORT:80}`; site `{$SITE_ADDRESS}:{$HTTPS_PORT:443}`. Caddy obtains the
  certificate (a local one for `localhost`) and redirects HTTP to HTTPS.
- `encode gzip`; `reverse_proxy app:4000` with `health_uri /api/health`, `health_interval 10s` and
  `lb_try_duration 20s`, so requests wait up to 20 seconds for the app during a restart.
- `header -Server`. On a public host name it adds `Strict-Transport-Security "max-age=31536000;
  includeSubDomains"`; on `localhost` and `127.0.0.1` it removes it.
- Access log in JSON to stdout.

## 13. Related documents

| Document | What it adds |
|---|---|
| [PRD](01-PRD.md) | Goals, users, scope and release criteria |
| [User Stories](02-User-Stories.md) | Stories with acceptance criteria and tests |
| [HLD](03-HLD.md) | Components, flows, data, security and deployment at system level |
| [NFR](05-NFR.md) | Quality targets (NFR-01 to NFR-27), how each is measured, and the results |
| [ARCHITECTURE.md](../ARCHITECTURE.md) | The architecture as built, with data flows |
| [API.md](../API.md) and [openapi.json](../openapi.json) | Every endpoint with examples; the machine-readable contract |
| [Data Dictionary](../deliverables/03-data-dictionary-and-sync.md) | Every field, sample values, seeded volumes, the sync feed format |
| [SRS and KPI Dictionary](../deliverables/02-srs-and-kpi-dictionary.md) | Functional requirements, business rules and KPI definitions |
| [DECISIONS.md](../DECISIONS.md) | D-01 to D-24 and why each was chosen |
| [AI_FEATURE.md](../AI_FEATURE.md) | The AI feature in depth |
| [DEPLOYMENT.md](../DEPLOYMENT.md) | Docker set-up, backups and restore, PostgreSQL tests, go-live checks |
| [TEST_REPORT.md](../TEST_REPORT.md) | Test results and requirements traceability |
| [QA test plan and reconciliation](../deliverables/06-qa-test-plan-and-reconciliation.md) | Test cases, SQL reconciliation, bug log |
| [Handover runbook](../deliverables/07-handover-runbook.md) | Day-to-day operation and support |
| [REVIEW_CHECKLIST.md](../REVIEW_CHECKLIST.md) | Checks before a change is merged |

## 14. Sign-off

| Name | Role | Decision | Signature | Date |
|---|---|---|---|---|
| Harish | Mentor | ☐ Approved ☐ Changes requested | | |
| Meera | Product owner | ☐ Approved ☐ Changes requested | | |
| [Name] | Developer (peer review) | ☐ Approved ☐ Changes requested | | |
| Sandeep Godugu | Author | Submitted | | |
