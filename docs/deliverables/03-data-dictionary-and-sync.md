# Technical Design Supplement: Data Dictionary and Data Sync Strategy

| | |
|---|---|
| **Document** | Architecture, Data Dictionary & API Spec (Deliverable 3 of 9) |
| **Author / Date** | [Intern Name] / 18 Dec 2026 (v1.5: 11 tables, adds `Backorder`, `SyncRun` and `SyncRejection`; v1.4 added `AuditLog` and `Notification`) |

This deliverable has three parts. Two already exist as maintained project docs; this file adds the rest.

| Part | Where |
|---|---|
| High-level architecture (Mermaid), folder guide, request flow, design decisions | [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md) |
| REST API specification: every endpoint, parameters, real sample responses, pagination, error codes | [`docs/API.md`](../API.md) |
| **Data dictionary, ER diagram and data sync strategy** | **This document** |

---

## 1. Entity-relationship diagram

```mermaid
erDiagram
    Location ||--o{ InventoryItem : holds
    Product  ||--o{ InventoryItem : "stocked as"
    Location ||--o{ StockMovement : records
    Product  ||--o{ StockMovement : records
    InventoryItem ||--o{ Alert : raises
    Location |o--o{ User : "manages (Managers only)"
    User |o--o{ AuditLog : "did (userId kept as plain value)"
    Alert }o..o{ Notification : "summarised in a digest"
    Location ||--o{ Backorder : "owes"
    Product  ||--o{ Backorder : "ordered"
    SyncRun  ||--o{ SyncRejection : "refused"
```

*v1.4:* `AuditLog` and `Notification` (migration `20261216090000_audit_and_notifications`) have **no
foreign keys** on purpose: an audit row keeps the user's name and role as text, so it stays readable
even if the user is later changed or removed, and a notification is one message that may cover many
alerts. The dotted lines are logical links only. 8 tables after v1.4.

*v1.5:* `Backorder`, `SyncRun` and `SyncRejection` (migration `20261218090000_phase2_sync_backorders`),
and an index on `StockMovement.reference`. **11 tables in total.**

Database: **SQLite** in development and **PostgreSQL 16** in production (v1.5), accessed only through the
**Prisma ORM** (schema: `server/prisma/schema.prisma`, migrations: `server/prisma/migrations/`). The
PostgreSQL schema `server/prisma/postgres/schema.prisma` is generated from it (`npm run db:pg:schema`,
checked by `npm run db:pg:check`) and has its own migrations
([D-24](../DECISIONS.md#d-24-postgresql-through-a-generated-schema-sqlite-stays-for-development)). Fields marked *enum-like* are stored as text because SQLite
has no enum type; their allowed values are enforced in code (`server/src/domain/constants.ts`) and by Zod validation.

## 2. Data dictionary

### Location: a warehouse or store

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Location identifier |
| `name` | Text | Required | Display name, e.g. "Mumbai Central Warehouse" |
| `type` | Text (enum-like) | `Warehouse` \| `Store` | Kind of location |
| `city` | Text | Required | City (used by AI questions like "…in Chennai") |
| `region` | Text (enum-like) | `North` \| `South` \| `East` \| `West` \| `Central` | Region; since v1.4 the region filter and the Regions summary use it |

### Product: something we sell (one row per SKU)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Product identifier |
| `sku` | Text | **Unique** | Stock-keeping unit code, e.g. `GRO-008` |
| `name` | Text | Required; never repeated (the seed fails on a duplicate name) | Product name |
| `category` | Text | Required, indexed | One of 6 categories, e.g. `Grocery` |
| `unitCost` | Real (₹) | Required | Purchase cost per unit; used for stock value and COGS |
| `unitPrice` | Real (₹) | Required | Selling price per unit; used for "sales at risk" |
| `supplier` | Text | Required | Supplier name |

### InventoryItem: stock of one product at one location

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Item identifier |
| `productId` | Integer | FK → Product.id (cascade delete) | Which product |
| `locationId` | Integer | FK → Location.id (cascade delete), indexed | Which location |
| `quantityOnHand` | Integer | Required, ≥ 0 (enforced by app) | Units physically present |
| `quantityReserved` | Integer | Required, 0 ≤ reserved ≤ on hand | Units promised to open orders |
| `reorderPoint` | Integer | Required | At or below this **available** quantity, the item is Low |
| `maxStock` | Integer | Required | Above this **on-hand** quantity, the item is Overstock |
| `lastUpdated` | DateTime | Default now | Time of the last stock change |
| — | — | **Unique (productId, locationId)** | A product appears once per location (prevents duplicate records). A row exists only where the location stocks the product: warehouses stock every product, each store its own range |

*Derived, not stored:* `available` = on hand − reserved; `status`; `daysOfCover`; `suggestedReorderQty` (formulas in the KPI Dictionary, `02`).

### StockMovement: every change in stock (signed)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Movement identifier |
| `productId` | Integer | FK → Product.id | Which product |
| `locationId` | Integer | FK → Location.id | Where the change happened |
| `type` | Text (enum-like) | `Inbound` \| `Outbound` \| `Transfer` \| `Adjustment` | Delivery, sale, transfer, or correction |
| `quantity` | Integer | **Signed** | Change at this location: + arrived, − left. A transfer = two rows (− source, + destination) with the same reference |
| `timestamp` | DateTime | Indexed with productId and with locationId; two covering indexes (timestamp, type, productId, locationId, quantity) and (type, timestamp, productId, locationId, quantity) for KPI and trend totals | When it happened |
| `reference` | Text | Required; **indexed** (*v1.5*, so the data sync can check "already loaded?" quickly) | Source document, e.g. `PO-001234`, `SO-20261205-BLR`, `TRF-000045`, `ADJ-000012`; since v1.4 also `IMP-000001` (an applied stock import); since v1.5 `BO-000022` (a fulfilled backorder) and the source system's own reference for synced rows (e.g. `ERP-202612180845-001`). An approved transfer gets the next `TRF-` number |

### Alert: a stock problem needing attention

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Alert identifier |
| `inventoryItemId` | Integer | FK → InventoryItem.id (cascade), indexed | The item with the problem |
| `type` | Text (enum-like) | `LowStock` \| `OutOfStock` \| `Overstock` | Problem type |
| `severity` | Text (enum-like) | `High` \| `Medium` \| `Low` | Urgency (rules in `02` §5) |
| `status` | Text (enum-like) | `Open` (default) \| `Acknowledged` \| `Resolved`; indexed with severity | Workflow state; Resolved is final |
| `createdAt` | DateTime | Default now | When raised |
| `updatedAt` | DateTime | Auto-updated | Last change |
| `resolvedAt` | DateTime | Nullable | When resolved (manually or automatically) |

### User: someone who can sign in

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | User identifier |
| `name` | Text | Required | Display name |
| `email` | Text | **Unique**; stored in lowercase | Login identifier |
| `passwordHash` | Text | Required | bcrypt hash: the password itself is never stored |
| `role` | Text (enum-like) | `Planner` \| `Manager` \| `OpsHead` | Access level |
| `locationId` | Integer | FK → Location.id, nullable | Required for Managers (their store); empty for others |

### AuditLog: who did what, and when (*v1.4*, append-only)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Entry identifier |
| `userId` | Integer | Nullable, no FK | The user who acted (kept as a plain value) |
| `userName` | Text | Required | Name at the time of the action |
| `role` | Text (enum-like) | `Planner` \| `Manager` \| `OpsHead` | Role at the time of the action |
| `action` | Text (enum-like) | Indexed with `createdAt` | e.g. `auth.login`, `alert.acknowledge`, `alert.resolve`, `transfer.create`, `import.stock`, `export.inventory`, `purchaseOrder.export`, `notification.send`; since v1.5 `sync.run`, `backorder.fulfil`, `inventory.applyForecast` |
| `entityType` | Text | Required | e.g. `Alert`, `Transfer`, `PurchaseOrder`, `Import`, `User` |
| `entityId` | Text | Nullable | Id or reference of the thing acted on, e.g. `TRF-000045`, `IMP-000001` |
| `summary` | Text | Required | One plain-English line shown on the Activity log page, e.g. "Acknowledged: Sugar 1kg at … (Out of stock)" |
| `details` | Text (JSON) | Nullable | The specifics (quantities, filters, row counts) |
| `createdAt` | DateTime | Default now, indexed | When it happened |

Rows are only ever **added** by the app (`recordAudit` in `server/src/services/auditService.ts`), in the
same transaction as the change they describe, so a rejected change writes no row. There is no
update or delete endpoint.

### Notification: an alert message sent or kept (*v1.4*)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Notification identifier |
| `channel` | Text (enum-like) | `Email` \| `Webhook` \| `Outbox` | How it went out; `Outbox` = kept in the app because no email or webhook is set up |
| `recipient` | Text | Required | Email addresses, or a label for the webhook (the webhook URL itself is never stored or shown) |
| `subject` | Text | Required | e.g. the digest title |
| `body` | Text | Required | The message text (one digest can list several alerts) |
| `status` | Text (enum-like) | `Sent` \| `Failed` \| `Logged` | `Logged` = kept in the outbox |
| `error` | Text | Nullable | Why a send failed |
| `createdAt` | DateTime | Default now, indexed | When it was attempted |

### Backorder: a customer order waiting for stock (*v1.5*)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Backorder identifier |
| `productId` | Integer | FK → Product.id (cascade delete); indexed with locationId | What the customer ordered |
| `locationId` | Integer | FK → Location.id (cascade delete) | Where the order is waiting |
| `quantity` | Integer | Required | Units ordered |
| `customerRef` | Text | Required | Customer order number, e.g. `CO-20261209-0022` |
| `status` | Text (enum-like) | `Open` (default) \| `Fulfilled`; indexed with locationId | Fulfilled is final |
| `createdAt` | DateTime | Default now | When the order came in (oldest is served first) |
| `fulfilledAt` | DateTime | Nullable | When it was fulfilled |

Fulfilling an order (automatically, oldest first, when available stock covers it; or by hand) writes an
`Outbound` movement with reference `BO-<id>` and lowers stock in the same transaction, so stock and
history stay consistent.

### SyncRun: one ERP/WMS data sync (*v1.5*)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Run identifier |
| `source` | Text (enum-like) | `simulated` \| `http` | Where the rows came from |
| `status` | Text (enum-like) | `Running` \| `Succeeded` \| `Failed`; indexed with finishedAt | Outcome |
| `startedAt` | DateTime | Default now, indexed | When the run started |
| `finishedAt` | DateTime | Nullable | When it ended |
| `rowsRead` / `rowsApplied` / `rowsSkipped` / `rowsRejected` | Integer | Default 0 | Rows received, loaded, skipped as already loaded, and refused |
| `cursor` | Text | Nullable | Where the next run continues (the newest source timestamp read) |
| `error` | Text | Nullable | Why a run failed, e.g. "ERP answered 503" |

### SyncRejection: a source row the sync refused (*v1.5*)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | Integer | PK, auto-increment | Rejection identifier |
| `runId` | Integer | FK → SyncRun.id (cascade delete), indexed | The run that refused it |
| `reference` | Text | Required | The row's reference as sent |
| `rowJson` | Text (JSON) | Required | The row exactly as the source sent it, so it can be fixed at the source |
| `reason` | Text | Required | e.g. "Unknown SKU UNKNOWN-999", "Stock would go below zero (91 on hand, change -141)" |
| `createdAt` | DateTime | Default now, indexed | When it was refused |

### Volumes (demo dataset, verified 17 Dec 2026, v1.4; backorders added 18 Dec 2026, v1.5)

| Table | Rows |
|---|---|
| Location | 18 (5 warehouses, 13 stores) |
| Product | 180 (6 categories × 30; no name repeated) |
| InventoryItem | 2,253 (900 at warehouses, 1,353 at stores); 120 with zero quantity |
| StockMovement | 2,14,034 (90 days): 1,94,192 outbound, 8,818 inbound, 8,780 transfer (4,390 transfers, 0 unbalanced), 2,244 adjustment |
| Alert | 710 (680 active: 468 open, 212 acknowledged; 30 resolved history) |
| User | 20: 1 Inventory Planner, 1 Operations Head and 18 Store Managers (one per location, each with its `locationId`) |
| AuditLog | 0 after `npm run seed` (the seed empties it); grows as people use the app |
| Notification | 0 after `npm run seed` (the seed never sends); grows with each alert digest or test |
| Backorder | 89: 64 open (1,009 units, ₹10.1 L at selling price) and 25 fulfilled |
| SyncRun, SyncRejection | 0 after `npm run seed`; grow only when the sync is switched on |

The PostgreSQL seed (v1.5) gives the same figures: 2,253 stock lines, 2,14,034 movements, 680 active alerts, 64 open + 25 fulfilled backorders, 20 users.

InventoryItem rows per location (= products stocked there). Each product is stocked at 8–16 (average 12.5) of the
18 locations (all 5 warehouses plus at least 3 stores).

| Location | Type | Rows |
|---|---|---:|
| Mumbai Central Warehouse | Warehouse | 180 |
| Hyderabad Gachibowli Warehouse | Warehouse | 180 |
| Delhi North Warehouse | Warehouse | 180 |
| Ahmedabad Naroda Warehouse | Warehouse | 180 |
| Lucknow Amausi Warehouse | Warehouse | 180 |
| Bengaluru Indiranagar Store | Store | 150 |
| Chennai T. Nagar Store | Store | 136 |
| Pune Koregaon Park Store | Store | 125 |
| Surat Adajan Store | Store | 108 |
| Kochi MG Road Store | Store | 105 |
| Kolkata Park Street Store | Store | 102 |
| Chandigarh Sector 17 Store | Store | 102 |
| Jaipur MI Road Store | Store | 100 |
| Indore Vijay Nagar Store | Store | 88 |
| Coimbatore RS Puram Store | Store | 88 |
| Bhubaneswar Saheed Nagar Store | Store | 87 |
| Guwahati Paltan Bazaar Store | Store | 83 |
| Nagpur Sitabuldi Store | Store | 79 |
| **Total** | | **2,253** |

## 3. Data sync strategy

### 3.1 Current phase (what runs today)

| Process | Type | Schedule | Failure handling |
|---|---|---|---|
| **Demo data load** (`npm run seed`) | One-off batch | On demand (about 1 minute) | Resets the database and re-applies migrations; deterministic (same data every run); fails on a duplicate product name |
| **Alert sync** (`syncAlerts`) | In-process scheduled job | At server start-up, then every 5 minutes | Errors are logged and the job retries on the next cycle; it writes all changes in one transaction, so a failure leaves alerts unchanged |
| **Notifications** (*v1.4*) | Runs after each alert sync | When a sync creates new alerts at or above `NOTIFY_MIN_SEVERITY` (default High) | One digest per sync, by email and/or webhook, else the in-app outbox. Every attempt is a `Notification` row; a failed send is stored as `Failed` with the error and never stops the alert job |
| **Stock import** (*v1.4*, Import stock page) | On demand, manual batch | When a Planner / Ops Head uploads a CSV or Excel file (max 2 MB) | Preview first; apply only with 0 errors, all rows in one transaction (Adjustment movements with an `IMP-` reference, items created/updated, alerts re-synced, audit row). Any error = nothing saved |
| **Transfer approval** (*v1.4*) | On request | When a Planner / Ops Head approves a suggested transfer | One transaction: two Transfer movements (same `TRF-` reference), both stock levels, alert re-sync and audit row; a failure changes nothing |
| **Home data** | On request | On page load / Refresh button | Client shows an error state with a Retry button per tile; "Data updated N min ago" from `GET /status/freshness` (latest movement or import), amber when older than 24 h |
| **Backorder fulfilment** (*v1.5*) | In-process, with the alert job and after each data sync | Every 5 minutes, and after each sync run | Open orders the available stock now covers are fulfilled oldest first, in one transaction (after a sync, inside the sync's transaction): Outbound movement `BO-<id>`, stock, status. A failure changes nothing and the next cycle tries again |
| **ERP/WMS data sync** (*v1.5*, off by default) | In-process scheduled batch | At start-up, then every `SYNC_INTERVAL_MINUTES` (15); or **Sync now** | See §3.2 |

With the sync off (the default), the database is the source of truth, populated by the seed and, since v1.4, by stock files imported through the Import stock page. Since v1.5 the ERP/WMS data sync (§3.2) can load stock movements from a source system; it has not yet been connected to the real ERP.

### 3.2 ERP/WMS data sync (built in v1.5)

*Proposed for Phase 2 in v1.0–v1.4; built in v1.5 (18 Dec 2026) as designed, with two changes noted
below. Code: `server/src/services/sync/`; decision record
[D-22](../DECISIONS.md#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels).*

```mermaid
flowchart LR
    T["Timer: start-up, then every<br/>SYNC_INTERVAL_MINUTES (15)"] --> R["runSync<br/>(one run at a time)"]
    N["Sync now<br/>(Admin → Data sync)"] --> R
    R --> SRC["Source: simulated feed, or<br/>GET ERP_URL?since=cursor<br/>(3 retries)"]
    SRC --> V{"Check each row"}
    V -- "reference already loaded" --> K["Skipped"]
    V -- invalid --> Q["SyncRejection<br/>(reason + raw row)"]
    V -- valid --> U["One transaction: StockMovement,<br/>InventoryItem stock, alerts,<br/>backorders first in, first out"]
    U & Q & K --> M["SyncRun<br/>(counts, cursor, status)"]
    M --> B["/status/freshness →<br/>stale-data banner"]
```

| Decision | What was built | Why |
|---|---|---|
| On or off | `SYNC_SOURCE` = `off` (default) · `simulated` (a built-in demo feed: 10 good rows and 2 deliberately bad ones per run) · `http` (`ERP_URL`, optional bearer token `ERP_API_KEY`; the server refuses to start with `http` and no `ERP_URL`) | Off by default so the seeded demo figures never move |
| What is loaded | **Stock movements** (sales, deliveries, transfers, adjustments), not stock levels. Each good row becomes a `StockMovement` and changes `InventoryItem.quantityOnHand` | *Changed from the proposal* (no staging tables, no stock upsert): every KPI and chart is built from movements, so overwriting stock levels would break the history |
| Batch vs real-time | **Scheduled batch** every `SYNC_INTERVAL_MINUTES` (default 15), incremental: the source is asked for rows since the last successful run's cursor. At most 5,000 rows per run; the rest wait for the next run | Enough for stock decisions; far simpler than streaming |
| Idempotency | A row whose `reference` was already loaded for the same product and location is **skipped** (counted as `rowsSkipped`). `StockMovement.reference` is indexed for this check | Re-running a batch never loads a movement twice |
| Validation | Each row is checked: shape (Zod), known SKU, known location, the location stocks the product, sign matches the type (`Inbound` +, `Outbound` −, never 0), timestamp not in the future (5 minutes' tolerance for clock differences), and stock never below zero. A bad row goes to `SyncRejection` with the reason and the row exactly as sent; the good rows still load | One typo in the source never stops all updates, and bad data never silently corrupts the numbers |
| Transaction | All good rows of a run in **one transaction** with the stock change, the alert re-check for the touched items and first-in-first-out backorder fulfilment | Nothing is half-loaded |
| Retries | HTTP: 3 retries, waiting 1 s, 2 s, 4 s, or what `Retry-After` says (up to 5 min); gives up at once on a 4xx other than 429; 30 s timeout per call. A failed run is `Failed` with the error and keeps the cursor, so the next run retries the same window | *Changed from the proposal* (seconds, not minutes, inside one run; the next scheduled run is the longer retry) |
| Failure visibility | Every run is a `SyncRun` row (Running → Succeeded / Failed), shown on **Admin → Data sync** with the rejected rows. `GET /status/freshness` reports the last success; when the sync is on and that is older than `SYNC_STALE_AFTER_MINUTES` (default 30), every page shows an amber banner. Each run is in the activity log (`sync.run`) and the server log | Users always know whether numbers are fresh |
| Reconciliation | Daily totals check: dashboard vs source system (template in `06`) | Proves numbers match the system of record. Still to do against the real ERP (risk R-01) |

**Row format for the HTTP feed.** The app calls `GET ERP_URL?since=<cursor>` and expects
`{ "rows": [ … ], "cursor": "…" }` (full guide: [DEPLOYMENT.md §5](../DEPLOYMENT.md#5-connecting-the-erp--wms)):

| Field | Type | Rule |
|---|---|---|
| `reference` | Text, 1–64 characters | The source document number, unique per product and location (e.g. `GRN-88121`); used to skip rows already loaded |
| `sku` | Text | Must match `Product.sku` |
| `location` | Text | The location's name, its city when only one location is there, or the start of its name when that is unique |
| `type` | Text | `Inbound`, `Outbound`, `Transfer` or `Adjustment` |
| `quantity` | Whole number, not 0 | Signed change at that location: + in, − out. `Inbound` must be positive, `Outbound` negative |
| `timestamp` | ISO 8601 with time zone | e.g. `2026-12-18T09:15:00+05:30`; not in the future |

**Tested:** the simulated feed, and the HTTP source against a fake endpoint (503 / 429 retries,
`Retry-After`, give-up on 401). **Not yet tested against the real ERP** (risk R-01).

## 4. API specification

See [`docs/API.md`](../API.md). Summary of the conventions requested for this deliverable:

| Topic | Implementation |
|---|---|
| Core endpoints | Inventory summary `GET /dashboard/kpis`, `/dashboard/trends` (`days`, `region`) · warehouse drill-down `GET /inventory?locationId=&region=` · SKU details `GET /products/:id` (+ `/movements`) · alerts `GET /alerts`, `PATCH /alerts/:id` · export `GET /inventory/export` (CSV), `/inventory/export.xlsx` |
| Added in v1.4 | `/transfers/suggestions`, `POST /transfers` · `/purchase-orders/draft` (+ `.xlsx`, `.csv`) · `/import/template.csv`, `POST /import/stock` · `/notifications`, `/notifications/settings`, `POST /notifications/test` · `/audit` · `/analytics/aging`, `/analytics/regions` · `/status/freshness` · `POST /auth/logout` (32 endpoints after v1.4) |
| Added in v1.5 | `/backorders`, `POST /backorders/:id/fulfil` · `/products/:id/forecast`, `POST /inventory/:id/apply-forecast` · `/sync/status`, `/sync/runs`, `/sync/rejections`, `POST /sync/run` · `GET /health` now checks the database (no sign-in). `from` + `to` on `/dashboard/trends` and `/products/:id/movements`. **40 documented endpoints in total** |
| Pagination | `page` (≥ 1) and `pageSize` (1–100, default 20); responses include `total` and `totalPages` |
| Errors | `{ "error": { "code", "message" } }` with 400, 401, 403, 404, 409, 429, 500 |
| Auth | Every endpoint except login, logout and health needs sign-in: the httpOnly `ivd_token` cookie (browser, since v1.4) or `Authorization: Bearer <JWT>` (API clients, tests) |
