# Technical Design Supplement: Data Dictionary and Data Sync Strategy

| | |
|---|---|
| **Document** | Architecture, Data Dictionary & API Spec (Deliverable 3 of 9) |
| **Author / Date** | [Intern Name] / [Date] |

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
```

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
| `region` | Text (enum-like) | `North` \| `South` \| `East` \| `West` \| `Central` | Region (filter planned for Phase 2) |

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
| `reference` | Text | Required | Source document, e.g. `PO-001234`, `SO-20261205-BLR`, `TRF-000045`, `ADJ-000012` |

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

### Volumes (demo dataset, verified)

| Table | Rows |
|---|---|
| Location | 18 (5 warehouses, 13 stores) |
| Product | 180 (6 categories × 30; no name repeated) |
| InventoryItem | 2,241 (900 at warehouses, 1,341 at stores) |
| StockMovement | 2,11,399 (90 days): 1,92,799 outbound, 7,993 inbound, 8,438 transfer (4,219 transfers), 2,169 adjustment |
| Alert | 679 (649 active, 30 resolved history) |
| User | 3 |

InventoryItem rows per location (= products stocked there). Each product is stocked at 8–16 of the
18 locations (all 5 warehouses plus at least 3 stores).

| Location | Type | Rows |
|---|---|---:|
| Mumbai Central Warehouse | Warehouse | 180 |
| Delhi North Warehouse | Warehouse | 180 |
| Hyderabad Gachibowli Warehouse | Warehouse | 180 |
| Lucknow Amausi Warehouse | Warehouse | 180 |
| Ahmedabad Naroda Warehouse | Warehouse | 180 |
| Bengaluru Indiranagar Store | Store | 154 |
| Pune Koregaon Park Store | Store | 139 |
| Chennai T. Nagar Store | Store | 134 |
| Kolkata Park Street Store | Store | 110 |
| Jaipur MI Road Store | Store | 107 |
| Chandigarh Sector 17 Store | Store | 101 |
| Surat Adajan Store | Store | 105 |
| Kochi MG Road Store | Store | 100 |
| Indore Vijay Nagar Store | Store | 86 |
| Nagpur Sitabuldi Store | Store | 80 |
| Coimbatore RS Puram Store | Store | 71 |
| Bhubaneswar Saheed Nagar Store | Store | 78 |
| Guwahati Paltan Bazaar Store | Store | 76 |
| **Total** | | **2,241** |

## 3. Data sync strategy

### 3.1 Current phase (what runs today)

| Process | Type | Schedule | Failure handling |
|---|---|---|---|
| **Demo data load** (`npm run seed`) | One-off batch | On demand (about 1 minute) | Resets the database and re-applies migrations; deterministic (same data every run); fails on a duplicate product name |
| **Alert sync** (`syncAlerts`) | In-process scheduled job | At server start-up, then every 5 minutes | Errors are logged and the job retries on the next cycle; it writes all changes in one transaction, so a failure leaves alerts unchanged |
| **Dashboard data** | On request | On page load / Refresh button | Client shows an error state with a Retry button |

There is **no external source system** in this phase: the database is the source of truth, populated by the seed.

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
| Failure visibility | `SyncRun` table + "Data as of HH:MM" on every page; banner if the last success is > 30 minutes old | Users always know whether numbers are fresh (the UI spec's stale-data state) |
| Reconciliation | Daily totals check: dashboard vs source system (template in `06`) | Proves numbers match the system of record |

## 4. API specification

See [`docs/API.md`](../API.md). Summary of the conventions requested for this deliverable:

| Topic | Implementation |
|---|---|
| Core endpoints | Inventory summary `GET /dashboard/kpis`, `/dashboard/trends` · warehouse drill-down `GET /inventory?locationId=` · SKU details `GET /products/:id` (+ `/movements`) · alerts `GET /alerts`, `PATCH /alerts/:id` · export `GET /inventory/export` |
| Pagination | `page` (≥ 1) and `pageSize` (1–100, default 20); responses include `total` and `totalPages` |
| Errors | `{ "error": { "code", "message" } }` with 400, 401, 403, 404, 409, 429, 500 |
| Auth | `Authorization: Bearer <JWT>` on every endpoint except login |
