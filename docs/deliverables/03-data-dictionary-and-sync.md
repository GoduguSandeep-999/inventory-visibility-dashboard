# Technical Design Supplement: Data Dictionary and Data Sync Strategy

| | |
|---|---|
| **Document** | Architecture, Data Dictionary & API Spec (Deliverable 3 of 9) |
| **Author / Date** | [Intern Name] / 17 Dec 2026 (v1.4: 8 tables, adds `AuditLog` and `Notification`) |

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
```

*v1.4:* `AuditLog` and `Notification` (migration `20261216090000_audit_and_notifications`) have **no
foreign keys** on purpose: an audit row keeps the user's name and role as text, so it stays readable
even if the user is later changed or removed, and a notification is one message that may cover many
alerts. The dotted lines are logical links only. 8 tables in total.

Database: **SQLite**, accessed only through the **Prisma ORM** (schema: `server/prisma/schema.prisma`,
migrations: `server/prisma/migrations/`). Fields marked *enum-like* are stored as text because SQLite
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
| `reference` | Text | Required | Source document, e.g. `PO-001234`, `SO-20261205-BLR`, `TRF-000045`, `ADJ-000012`; since v1.4 also `IMP-000001` (an applied stock import). An approved transfer gets the next `TRF-` number |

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
| `action` | Text (enum-like) | Indexed with `createdAt` | e.g. `auth.login`, `alert.acknowledge`, `alert.resolve`, `transfer.create`, `import.stock`, `export.inventory`, `purchaseOrder.export`, `notification.send` |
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

### Volumes (demo dataset, verified 17 Dec 2026, v1.4)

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

There is **no external source system** in this phase: the database is the source of truth, populated by the seed and, since v1.4, by stock files imported through the Import stock page (a manual bridge until the ERP/WMS sync below exists).

### 3.2 Proposed design for ERP/WMS integration (Phase 2)

```mermaid
flowchart LR
    ERP["ERP<br/>(products, costs, POs)"] --> J
    WMS["WMS<br/>(stock, movements)"] --> J
    J["Sync job<br/>every 15 min"] --> S["Staging tables<br/>(raw copy)"]
    S --> V{"Validate<br/>(Zod rules)"}
    V -- valid --> U["Upsert into<br/>InventoryItem / StockMovement"]
    V -- invalid --> Q["Rejected rows<br/>(review queue)"]
    U --> A["syncAlerts()"]
    U --> M["SyncRun log<br/>(start, end, rows, status)"]
    M --> B["Dashboard 'data as of' time<br/>+ stale-data banner"]
```

| Decision | Recommendation | Why |
|---|---|---|
| Batch vs real-time | **Scheduled batch every 15 minutes** (incremental: only rows changed since the last successful run) | Enough for stock decisions; far simpler and cheaper than real-time streaming. Real-time (webhooks) only if a business case appears. |
| Idempotency | Upsert keyed by `(sku, location)` for stock and by the source document reference for movements | Re-running a batch never creates duplicates |
| Validation | Reject negative stock, unknown SKUs/locations, reserved > on hand; keep rejected rows for review | Bad source data never silently corrupts dashboard numbers |
| Retries | 3 retries with exponential back-off (1 → 2 → 4 min) per run; respect API rate limits (`Retry-After`) | Handles temporary network or rate-limit failures |
| Failure visibility | `SyncRun` table + "Data as of HH:MM" on every page; banner if the last success is > 30 minutes old | Users always know whether numbers are fresh (the UI spec's stale-data state). v1.4 already shows "Data updated N min ago" (amber after 24 h) from the latest movement or import; a `SyncRun` would feed the same indicator |
| Reconciliation | Daily totals check: dashboard vs source system (template in `06`) | Proves numbers match the system of record |

## 4. API specification

See [`docs/API.md`](../API.md). Summary of the conventions requested for this deliverable:

| Topic | Implementation |
|---|---|
| Core endpoints | Inventory summary `GET /dashboard/kpis`, `/dashboard/trends` (`days`, `region`) · warehouse drill-down `GET /inventory?locationId=&region=` · SKU details `GET /products/:id` (+ `/movements`) · alerts `GET /alerts`, `PATCH /alerts/:id` · export `GET /inventory/export` (CSV), `/inventory/export.xlsx` |
| Added in v1.4 | `/transfers/suggestions`, `POST /transfers` · `/purchase-orders/draft` (+ `.xlsx`, `.csv`) · `/import/template.csv`, `POST /import/stock` · `/notifications`, `/notifications/settings`, `POST /notifications/test` · `/audit` · `/analytics/aging`, `/analytics/regions` · `/status/freshness` · `POST /auth/logout`. 32 documented endpoints in total |
| Pagination | `page` (≥ 1) and `pageSize` (1–100, default 20); responses include `total` and `totalPages` |
| Errors | `{ "error": { "code", "message" } }` with 400, 401, 403, 404, 409, 429, 500 |
| Auth | Every endpoint except login and logout needs sign-in: the httpOnly `ivd_token` cookie (browser, since v1.4) or `Authorization: Bearer <JWT>` (API clients, tests) |
