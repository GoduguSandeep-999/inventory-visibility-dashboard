# API reference

Base URL: `http://localhost:4000/api` (in development the web app calls `/api/...` and Vite proxies it).

Examples use the v1.4.0 demo data (seeded 15 Dec 2026). They are shortened where marked `…`; ids,
timestamps and fields not shown are omitted. 32 endpoints are documented.

**Machine-readable spec:** [openapi.json](openapi.json) (OpenAPI 3.1). Import it into Postman,
Insomnia or Swagger UI. `server/tests/openapi.contract.test.ts` checks that every route is documented
and that real responses match the schemas, so the spec can't silently drift from the code.

## Conventions

- **Auth**: every endpoint except `POST /auth/login`, `POST /auth/logout` and `GET /health` needs a
  session. The web app uses the **httpOnly cookie `ivd_token`** set at login (SameSite=Strict,
  Path `/api`, 8 h, `Secure` in production); page scripts never see the token. API clients (Postman,
  scripts, the tests) can instead send `Authorization: Bearer <token>` with the token from the login
  response. Either one is accepted.
- **Location scope**: endpoints that read stock accept an optional `locationId`. Planners and
  Operations Heads may pass any location (or none = all locations). **Store Managers are always limited
  to their own location**: passing a different `locationId` returns `403`.
- **Region filter**: `GET /inventory`, `/inventory/export`, `/inventory/export.xlsx`,
  `/dashboard/kpis`, `/dashboard/trends`, `/transfers/suggestions`, `/purchase-orders/draft*` and
  `/analytics/aging` accept an optional `region` (`North` \| `South` \| `East` \| `West` \| `Central`):
  "locations in that region", applied on top of your scope. `locationId` + `region` = the intersection.
- **Roles that act**: "Planner/OpsHead" below means a Store Manager gets `403 FORBIDDEN`
  (approving transfers, import, notifications, activity log, resolving alerts).
- **Validation**: all query strings and bodies are validated with Zod. Invalid input → `400`.
- **Money** is in INR (₹) at cost unless stated. **Dates** are ISO 8601 strings (UTC).
- **Errors** always use one shape:

```json
{ "error": { "code": "FORBIDDEN", "message": "Managers can only view their own location" } }
```

| Status | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Bad query/body, malformed JSON, transfer above available stock, import with errors |
| 401 | `UNAUTHORIZED` | Missing, invalid or expired cookie/token; wrong email/password |
| 403 | `FORBIDDEN` | Role or location not allowed |
| 404 | `NOT_FOUND` | Unknown route, product or alert (or one outside your scope) |
| 409 | `CONFLICT` | Invalid alert status change (e.g. resolving twice) |
| 429 | `RATE_LIMITED` | Too many AI requests (see `Retry-After` header) |
| 500 | `INTERNAL_ERROR` | Unexpected server error (details are logged, not returned) |

## Endpoints at a glance

| Method | Path | Roles | Purpose |
|---|---|---|---|
| POST | [`/auth/login`](#post-authlogin) | public | Sign in: sets the session cookie, returns a token |
| POST | [`/auth/logout`](#post-authlogout) | public | Sign out: clears the session cookie |
| GET | [`/auth/me`](#get-authme) | all | Current user (restore a session) |
| GET | [`/status/freshness`](#get-statusfreshness) | all | When the stock data last changed |
| GET | [`/dashboard/kpis`](#get-dashboardkpis) | all (scoped) | KPI cards + top 5 at-risk items |
| GET | [`/dashboard/trends`](#get-dashboardtrends) | all (scoped) | Value trend (7–180 days), health by category, stock by location |
| GET | [`/analytics/aging`](#get-analyticsaging) | all (scoped) | Stock ageing: days of inventory, slow stock |
| GET | [`/analytics/regions`](#get-analyticsregions) | all (scoped) | Value and status counts per region |
| GET | [`/inventory`](#get-inventory) | all (scoped) | Filter, sort, paginate inventory |
| GET | [`/inventory/export`](#get-inventoryexport) | all (scoped) | CSV of the filtered view |
| GET | [`/inventory/export.xlsx`](#get-inventoryexportxlsx) | all (scoped) | Excel file of the filtered view |
| GET | [`/products/:id`](#get-productsid) | all (scoped) | Product, totals, stock per location |
| GET | [`/products/:id/movements`](#get-productsidmovements) | all (scoped) | Daily movements + recent movements |
| GET | [`/alerts`](#get-alerts) | all (scoped) | Alerts + summary counts |
| PATCH | [`/alerts/:id`](#patch-alertsid) | all; Resolve = Planner/OpsHead | Acknowledge or resolve |
| GET | [`/transfers/suggestions`](#get-transferssuggestions) | all (scoped) | Suggested moves from surplus to shortage |
| POST | [`/transfers`](#post-transfers) | Planner/OpsHead | Approve (carry out) a transfer |
| GET | [`/purchase-orders/draft`](#get-purchase-ordersdraft) | all (scoped) | Draft orders by supplier, minus transfers |
| GET | [`/purchase-orders/draft.xlsx`](#get-purchase-ordersdraftxlsx-and-draftcsv) | all (scoped) | Draft as Excel |
| GET | [`/purchase-orders/draft.csv`](#get-purchase-ordersdraftxlsx-and-draftcsv) | all (scoped) | Draft as CSV |
| GET | [`/import/template.csv`](#get-importtemplatecsv) | all | Stock-file template |
| POST | [`/import/stock`](#post-importstock) | Planner/OpsHead | Preview or apply a CSV/Excel stock file |
| GET | [`/notifications`](#get-notifications) | Planner/OpsHead | Sent, failed and outbox messages |
| GET | [`/notifications/settings`](#get-notificationssettings) | Planner/OpsHead | Which channels are set up |
| POST | [`/notifications/test`](#post-notificationstest) | Planner/OpsHead | Send a test message |
| GET | [`/audit`](#get-audit) | Planner/OpsHead | Activity log |
| GET | [`/locations`](#get-locations) | all (scoped) | Locations you may see |
| GET | [`/categories`](#get-categories) | all | Product categories |
| GET | [`/ai/status`](#get-aistatus) | all | Active AI provider |
| POST | [`/ai/summary`](#post-aisummary) | all (scoped) | Daily inventory summary |
| POST | [`/ai/ask`](#post-aiask) | all (scoped) | Answer a question about the inventory |
| GET | `/health` | public | Liveness check `{ "status": "ok", ... }` |

---

## Auth

### POST /auth/login

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "sandeep@demo.local", "password": "Sandeep@123" }
```

`200 OK`, with `Set-Cookie: ivd_token=…; Path=/api; Max-Age=28800; HttpOnly; SameSite=Strict`
(plus `Secure` when `NODE_ENV=production`). The sign-in is recorded in the activity log (`auth.login`).
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs…",
  "user": { "id": 1, "name": "Sandeep Reddy", "email": "sandeep@demo.local", "role": "Planner", "locationId": null }
}
```

Wrong email **or** password → `401` (the same message either way, so emails can't be discovered):
```json
{ "error": { "code": "UNAUTHORIZED", "message": "Invalid email or password" } }
```

The web app ignores `token` (it relies on the cookie and keeps only the user's name and role); API
clients send it as `Authorization: Bearer <token>`.

### POST /auth/logout

Public on purpose, so an expired session can still clear its cookie.

`200 OK` → `{ "ok": true }` (and the `ivd_token` cookie is cleared).

### GET /auth/me

`200 OK` → `{ "user": { "id": 1, "name": "Sandeep Reddy", "email": "sandeep@demo.local", "role": "Planner", "locationId": null } }`

No cookie or token → `401 { "error": { "code": "UNAUTHORIZED", "message": "Please log in to continue" } }`

---

## Status

### GET /status/freshness

When the stock data last changed (newest stock movement or stock-file import). The header shows it as
"Data updated N min ago", amber when stale.

`200 OK` (shape)
```json
{
  "lastMovementAt": "2026-12-15T…Z",
  "lastImportAt": null,
  "lastUpdatedAt": "2026-12-15T…Z",
  "minutesSinceUpdate": "…",
  "stale": false
}
```
`lastUpdatedAt` is the later of the two; `stale` is `true` when nothing changed for more than 24 hours.

---

## Dashboard

### GET /dashboard/kpis

Query: `locationId?` (number), `region?`.

```http
GET /api/dashboard/kpis
```

`200 OK`
```json
{
  "asOf": "2026-12-15T…Z",
  "periodDays": 30,
  "kpis": {
    "totalSkus":         { "value": 180,      "previous": 180,      "change": 0,       "changePercent": 0 },
    "totalStockValue":   { "value": 55437453, "previous": 52627776, "change": 2809677, "changePercent": 5.3 },
    "lowStockItems":     { "value": 229,      "previous": 537,      "change": -308,    "…": "…" },
    "outOfStockItems":   { "value": 117,      "previous": 14,       "change": 103,     "…": "…" },
    "overstockItems":    { "value": 249,      "previous": 142,      "change": 107,     "…": "…" },
    "inventoryTurnover": { "value": 17,       "previous": 25,       "…": "…",          "changePercent": -32 }
  },
  "topAtRisk": [
    {
      "productName": "Packaged Drinking Water 1L", "category": "Beverages & Snacks",
      "locationId": 4, "locationName": "Ahmedabad Naroda Warehouse", "locationType": "Warehouse",
      "quantityOnHand": 0, "available": 0, "reorderPoint": 390, "stockValue": 0, "status": "OutOfStock",
      "avgDailyOutbound": 35, "daysOfCover": 0, "suggestedReorderQty": 1560, "…": "…"
    },
    "… 4 more: Digestive Biscuits 250g (Mumbai Central Warehouse), Cola 750ml (Ahmedabad Naroda Warehouse), Packaged Drinking Water 1L (Bengaluru Indiranagar Store), Toor Dal 1kg (Ahmedabad Naroda Warehouse)"
  ]
}
```

- `previous` = the value 30 days ago; `changePercent` is `null` when `previous` is 0.
- `totalSkus` counts products with at least one unit on hand. `inventoryTurnover` is annualised:
  (cost of goods sold ÷ average stock value) × 365 / 30.
- Turnover and average daily sales are shown rounded here.
- `topAtRisk`: up to 5 items, out of stock first (fastest sellers first), then low stock by fewest days of cover.

### GET /dashboard/trends

Query: `locationId?`, `region?`, `days?` (7–180, default 90: length of the value trend; the Home page
offers 30 / 60 / 90).

`200 OK` (arrays shortened)
```json
{
  "stockValueTrend": [
    "…",
    { "date": "2026-12-15", "value": 55437453, "units": 249822 }
  ],
  "healthByCategory": [
    { "category": "Apparel",            "Healthy": 281, "Low": 32, "OutOfStock": 14, "Overstock": 41 },
    { "category": "Beverages & Snacks", "Healthy": 268, "Low": 41, "OutOfStock": 29, "Overstock": 38 }
  ],
  "stockByLocation": [
    { "locationId": 1, "locationName": "Mumbai Central Warehouse", "locationType": "Warehouse", "units": 39744, "value": 8136921 },
    { "locationId": 2, "locationName": "Delhi North Warehouse",    "locationType": "Warehouse", "units": 34278, "value": 7783961 }
  ]
}
```
`stockValueTrend` has `days` points (oldest first); the last point equals today's stock value. Over 90
days the demo trend rises smoothly from about ₹3.73 Cr to ₹5.54 Cr, peaking at ₹6.08 Cr in early December.
`stockByLocation` has one row per location you may see (18 for a Planner, 1 for a Manager).

---

## Analytics

### GET /analytics/aging

Query: `locationId?`, `region?`. Out-of-stock items are left out of the buckets.

`200 OK` (all locations; `slowMovers` shortened)
```json
{
  "dio": 20.4,
  "tiedUpValue": 7606172,
  "buckets": [
    { "key": "0-7",      "label": "0–7 days",        "items": 211,  "value": 1113818 },
    { "key": "8-30",     "label": "8–30 days",       "items": 1610, "value": 34388691 },
    { "key": "31-60",    "label": "31–60 days",      "items": 156,  "value": 6239535 },
    { "key": "61-90",    "label": "61–90 days",      "items": 86,   "value": 6089237 },
    { "key": "90+",      "label": "Over 90 days",    "items": 60,   "value": 6053072 },
    { "key": "no-sales", "label": "No sales (30 d)", "items": 24,   "value": 1553100 }
  ],
  "slowMovers": [
    { "productName": "Smartwatch", "category": "Electronics", "locationName": "Delhi North Warehouse", "value": 380800, "daysOfCover": 110, "…": "…" },
    { "productName": "Running Shoes", "locationName": "Mumbai Central Warehouse", "value": 339600, "daysOfCover": 108, "…": "…" },
    { "productName": "Desi Ghee 1L", "locationName": "Delhi North Warehouse", "value": 277680, "daysOfCover": 114, "…": "…" },
    "…"
  ]
}
```
- `dio` (days of inventory) = stock value ÷ average daily cost of goods sold over 30 days; `null` with no sales.
- `tiedUpValue` = value of items with more than 90 days of cover **or** no sales in 30 days (here
  ₹76,06,172, 13.7% of stock value).
- `slowMovers`: the top 10 of those items by value.

### GET /analytics/regions

Query: `locationId?`. One row per region you may see, largest value first.

`200 OK` (shortened)
```json
{
  "regions": [
    { "region": "West",    "locations": 4, "value": 17611821, "units": "…", "healthy": "…", "low": "…", "outOfStock": "…", "overstock": "…" },
    { "region": "North",   "locations": 4, "value": 17248722, "…": "…" },
    { "region": "South",   "locations": 5, "value": 14953610, "…": "…" },
    { "region": "East",    "locations": 3, "value": 3590297,  "…": "…" },
    { "region": "Central", "locations": 2, "value": 2033003,  "…": "…" }
  ]
}
```
Shares of stock value: West 31.8%, North 31.1%, South 27.0%, East 6.5%, Central 3.7%.

---

## Inventory

### GET /inventory

| Query | Type | Default | Notes |
|---|---|---|---|
| `search` | string ≤ 100 | | Product name or SKU, case-insensitive |
| `locationId` | number | all | Scoped (see conventions) |
| `region` | `North` \| `South` \| `East` \| `West` \| `Central` | all | Locations in that region |
| `category` | string | all | e.g. `Electronics` |
| `status` | `Healthy` \| `Low` \| `OutOfStock` \| `Overstock` | all | |
| `sort` | `productName` \| `sku` \| `category` \| `locationName` \| `quantityOnHand` \| `available` \| `stockValue` \| `daysOfCover` \| `status` \| `lastUpdated` | `productName` | |
| `order` | `asc` \| `desc` | `asc` | |
| `page` | number ≥ 1 | 1 | |
| `pageSize` | 1–100 | 20 | |

```http
GET /api/inventory?search=Sugar&locationId=7
```

`200 OK` (fields not shown are omitted)
```json
{
  "items": [
    {
      "productId": 67, "sku": "GRO-007", "productName": "Sugar 1kg",
      "category": "Grocery", "supplier": "FreshFields Foods",
      "locationId": 7, "locationName": "Chennai T. Nagar Store", "locationType": "Store",
      "quantityOnHand": 0, "available": 0, "reorderPoint": 139,
      "unitCost": 38, "stockValue": 0, "status": "OutOfStock",
      "avgDailyOutbound": 14.1, "daysOfCover": 0, "suggestedReorderQty": 495, "…": "…"
    }
  ],
  "page": 1, "pageSize": 20, "total": 1, "totalPages": 1
}
```

Derived fields: `available` = on hand − reserved · `daysOfCover` = available ÷ average daily sales
over 30 days (`null` = no recent sales) · `suggestedReorderQty` = refill to `maxStock` in packs of 5
when at/below `reorderPoint`, else 0.

Invalid value → `400`:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "status: Invalid option: expected one of \"Healthy\"|\"Low\"|\"OutOfStock\"|\"Overstock\"" } }
```

Manager asking for another location (`?locationId=1`) → `403`:
```json
{ "error": { "code": "FORBIDDEN", "message": "Managers can only view their own location" } }
```

### GET /inventory/export

Same filters as `/inventory`, including `region` (no paging). Returns **all** matching rows as CSV
(e.g. 377 rows for `category=Grocery`).

```http
GET /api/inventory/export?category=Grocery&status=OutOfStock
```

`200 OK`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="inventory-2026-12-15.csv"`
```csv
SKU,Product,Category,Location,Status,On Hand,Reserved,Available,Reorder Point,Max Stock,Unit Cost (INR),Stock Value (INR),Avg Daily Outbound,Days of Cover,Suggested Reorder Qty,Last Updated
GRO-007,Sugar 1kg,Grocery,Chennai T. Nagar Store,OutOfStock,0,…
…
```
The file starts with a UTF-8 byte-order mark so Excel shows ₹ and special characters correctly;
text starting with `= + - @` is prefixed with `'` (CSV-injection protection).

### GET /inventory/export.xlsx

Same filters and columns as the CSV export, as an Excel workbook (built with `exceljs`).
`200 OK`, `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`,
`Content-Disposition: attachment; filename="inventory-2026-12-15.xlsx"`. Each download is recorded in
the activity log (`export.inventory`, e.g. "Exported 377 inventory rows to Excel").

---

## Products

### GET /products/:id

Query: `locationId?`. `404` if the product doesn't exist **or** isn't stocked at your location (each
store carries its own range, so a Store Manager gets `404` for a product their store doesn't stock).
`locations` lists only the locations that stock the product.

```http
GET /api/products/67
```

`200 OK` (Sugar 1kg; `locations` shortened to 2 of 13)
```json
{
  "product": { "id": 67, "sku": "GRO-007", "name": "Sugar 1kg", "category": "Grocery", "supplier": "FreshFields Foods", "unitCost": 38, "…": "…" },
  "totals": {
    "quantityOnHand": 5477, "quantityReserved": 96, "available": 5381, "stockValue": 208126,
    "avgDailyOutbound": 297.1, "daysOfCover": 18.1, "suggestedReorderQty": 495
  },
  "locations": [
    {
      "locationId": 7, "locationName": "Chennai T. Nagar Store", "locationType": "Store",
      "quantityOnHand": 0, "available": 0, "reorderPoint": 139,
      "status": "OutOfStock", "avgDailyOutbound": 14.1, "daysOfCover": 0, "suggestedReorderQty": 495, "…": "…"
    },
    {
      "locationId": 16, "locationName": "Nagpur Sitabuldi Store", "locationType": "Store",
      "quantityOnHand": 464, "available": 447, "maxStock": 331,
      "status": "Overstock", "avgDailyOutbound": 10.4, "daysOfCover": 42.9, "suggestedReorderQty": 0, "…": "…"
    }
  ]
}
```

### GET /products/:id/movements

Query: `locationId?`, `days?` (7–90, default 90).

```http
GET /api/products/67/movements?days=7&locationId=7
```

`200 OK` (shape; values shortened)
```json
{
  "days": 7,
  "daily": [
    "…",
    { "date": "2026-12-15", "inbound": "…", "outbound": "…", "transferIn": "…", "transferOut": "…", "adjustment": "…", "stockLevel": "…" }
  ],
  "recent": [
    { "type": "Transfer", "quantity": 205, "reference": "TRF-…", "locationId": 7, "locationName": "Chennai T. Nagar Store", "…": "…" }
  ]
}
```
`daily` has one entry per day (oldest first); `stockLevel` is the closing stock that day.
`recent` lists up to 25 movements, newest first. `quantity` is signed (+ in, − out). The `recent`
row above is what you see after approving the suggested Sugar transfer (`POST /transfers`).

---

## Alerts

### GET /alerts

Query: `locationId?`, `status?` (`Open` \| `Acknowledged` \| `Resolved`), `severity?` (`High` \| `Medium` \| `Low`),
`type?` (`LowStock` \| `OutOfStock` \| `Overstock`).

```http
GET /api/alerts?status=Open&severity=High
```

`200 OK` (alerts shortened)
```json
{
  "summary": { "open": 422, "acknowledged": 173, "resolved": 30, "high": 206, "medium": 271, "low": 118 },
  "alerts": [
    {
      "id": 37, "type": "OutOfStock", "severity": "High", "status": "Open",
      "productId": 67, "sku": "GRO-007", "productName": "Sugar 1kg",
      "category": "Grocery", "locationId": 7, "locationName": "Chennai T. Nagar Store",
      "quantityOnHand": 0, "available": 0, "reorderPoint": 139, "…": "…"
    }
  ]
}
```
- `summary` ignores the status/severity/type filters (so filter chips can show totals); severity
  counts include Open + Acknowledged only.
- Sorted: Open → Acknowledged → Resolved, then High → Low, then newest. In the demo data 153 alerts
  are open and high severity (88 of them out of stock); 595 are active (Open + Acknowledged) of 625.

### PATCH /alerts/:id

```http
PATCH /api/alerts/37
Content-Type: application/json

{ "status": "Acknowledged" }
```

`200 OK` → the updated alert (same shape as in `GET /alerts`). The change is recorded in the activity
log (`alert.acknowledge` / `alert.resolve`, e.g. "Acknowledged: Sugar 1kg at Chennai T. Nagar Store
(Out of stock)").

| Rule | Error |
|---|---|
| Only `Acknowledged` or `Resolved` may be sent | `400 VALIDATION_ERROR` |
| Managers can't resolve | `403 { "code": "FORBIDDEN", "message": "Only Planners and Operations Heads can resolve alerts" }` |
| Managers can only touch alerts at their location | `404 NOT_FOUND` (other stores' alerts look like they don't exist) |
| Allowed changes: Open → Acknowledged → Resolved (Resolved is final) | `409 CONFLICT` |

How alerts are created (by the server, every 5 minutes):

| Type | Rule | Severity |
|---|---|---|
| `OutOfStock` | available = 0 | High |
| `LowStock` | available ≤ reorder point | High if ≤ half the reorder point, else Medium |
| `Overstock` | on hand > max stock | Medium if > 1.5 × max, else Low |

When a problem clears, its alert is resolved automatically. After someone resolves an alert, the
same problem on that item isn't re-raised for 24 hours (a worse problem still is). Alerts are also
re-synced at once after a transfer or an import. New alerts at or above `NOTIFY_MIN_SEVERITY`
trigger one notification digest (see [Notifications](#notifications)).

---

## Transfers

### GET /transfers/suggestions

Query: `locationId?`, `region?`, `limit?` (default 50). All roles; a Store Manager sees only
suggestions where their store is the source **or** the destination.

How a suggestion is made (see [DECISIONS.md D-16](DECISIONS.md#d-16-suggest-transfers-before-purchases)):
- **Receiver:** an item that is Out of stock or Low. It needs enough to reach its reorder point plus
  14 days of its average daily sales, capped at its max stock.
- **Donor:** another location with the same product whose available stock is above its own reorder
  point plus 14 days of its sales. Overstocked donors first, then the largest surplus.
- **Quantity:** the smaller of need and surplus, rounded down to a multiple of 5 (at least 5). One
  suggestion per receiver. Sorted: out of stock first, then by value.

```http
GET /api/transfers/suggestions?locationId=7
```

`200 OK` (shortened)
```json
{
  "items": [
    {
      "id": "67-16-7", "productId": 67, "sku": "GRO-007", "productName": "Sugar 1kg", "category": "Grocery",
      "fromLocationId": 16, "fromLocationName": "Nagpur Sitabuldi Store", "fromAvailable": 447, "fromStatus": "Overstock",
      "toLocationId": 7, "toLocationName": "Chennai T. Nagar Store", "toAvailable": 0, "toReorderPoint": 139, "toStatus": "OutOfStock",
      "quantity": 205, "unitCost": 38, "value": 7790,
      "reason": "Chennai T. Nagar Store is out of stock (14/day); Nagpur Sitabuldi Store holds 464, 133 above max"
    },
    "…"
  ],
  "summary": { "count": "…", "units": "…", "value": "…" }
}
```
For all locations the summary is 272 suggestions, 24,055 units, ₹45,64,800 at cost. The largest is
20 × 27" LED Monitor, Lucknow Amausi Warehouse → Mumbai Central Warehouse (₹2,30,000).

### POST /transfers

Planner/OpsHead (a Manager gets `403`). Body: `{ productId, fromLocationId, toLocationId, quantity }`
(the quantity may be edited before approving).

```http
POST /api/transfers
Content-Type: application/json

{ "productId": 67, "fromLocationId": 16, "toLocationId": 7, "quantity": 205 }
```

`201 Created`
```json
{ "reference": "TRF-…", "productId": 67, "fromLocationId": 16, "toLocationId": 7, "quantity": 205, "movedAt": "2026-12-15T…Z" }
```
In **one database transaction**: two `Transfer` movements sharing the `TRF-` reference (−205 at
Nagpur, +205 at Chennai), both stock levels updated, alerts re-synced for both items (Chennai's
out-of-stock alert closes), and an activity-log entry (`transfer.create`).

| Rule | Error |
|---|---|
| Quantity above the source's available stock | `400 VALIDATION_ERROR` |
| Same location for source and destination | `400 VALIDATION_ERROR` |
| Product not stocked at either location | `400 VALIDATION_ERROR` |
| Store Manager | `403 FORBIDDEN` |

---

## Purchase orders

### GET /purchase-orders/draft

Query: `locationId?`, `region?`, `category?`. All roles (a Manager sees their store only).
Lines are items at or below their reorder point with a suggested reorder above 0, **minus what the
transfer suggestions already cover** (a fully covered line is skipped). Suppliers are sorted by value.

`200 OK` (all locations, shortened)
```json
{
  "generatedAt": "2026-12-15T…Z",
  "totalUnits": 37530,
  "totalValue": 7311765,
  "lineCount": 325,
  "suppliers": [
    { "supplier": "Apex Tech Supply", "totalValue": 1394400, "…": "…", "lines": ["…"] },
    { "supplier": "Zenith Electronics Distributors", "totalValue": 1350400, "…": "…", "lines": ["…"] },
    {
      "supplier": "FreshFields Foods", "totalValue": 612595, "…": "…",
      "lines": [
        { "productId": 67, "sku": "GRO-007", "productName": "Sugar 1kg", "category": "Grocery",
          "locationId": 7, "locationName": "Chennai T. Nagar Store", "status": "OutOfStock",
          "available": 0, "reorderPoint": 139, "quantity": 290, "unitCost": 38, "lineValue": 11020 },
        "…"
      ]
    },
    "… 9 more suppliers (12 in all)"
  ]
}
```
Sugar at Chennai needs 495; the suggested transfer covers 205, so the draft orders only the remaining **290**.

### GET /purchase-orders/draft.xlsx and draft.csv

Same filters; one row per line with a `Supplier` column (Supplier, SKU, Product, Category, Location,
Status, Available, Reorder Point, Order Qty, Unit Cost (INR), …). File name
`purchase-order-draft-2026-12-15.xlsx` / `.csv`. Each download is recorded in the activity log
(`purchaseOrder.export`).

---

## Import

### GET /import/template.csv

Any role. A CSV template (`stock-import-template.csv`) with the header
`SKU,Location,OnHand,Reserved,ReorderPoint,MaxStock` and two example rows.

### POST /import/stock

Planner/OpsHead. Body: `{ "fileName": string, "contentBase64": string, "mode": "preview" | "apply" }`.
The file is CSV or Excel, at most **2 MB** (the JSON limit for this route is 3 MB, for the base64).

- Columns are matched ignoring case and spaces. `Location` may be the full name, the city or the code
  (e.g. `Delhi`). `OnHand` is required (whole number ≥ 0); `Reserved` optional (0 ≤ reserved ≤ on hand);
  `ReorderPoint` and `MaxStock` are optional, but required for a product not yet stocked there (`new`).
- **preview** checks every row and changes nothing.
- **apply** runs only when there are **0 errors** (otherwise `400 VALIDATION_ERROR`, with the preview
  in the body). All or nothing, in one transaction: one `Adjustment` movement per changed row
  (quantity = new − current, reference `IMP-000001`, `IMP-000002`, …), items created or updated,
  alerts re-synced, activity logged (`import.stock`).

`200 OK` (preview; shape, values shortened)
```json
{
  "mode": "preview",
  "fileName": "counts.csv",
  "reference": null,
  "summary": { "rows": 2, "valid": 1, "errors": 1, "unchanged": 0, "unitsChange": "…", "newItems": 0 },
  "rows": [
    { "line": 2, "sku": "GRO-001", "location": "Mumbai Central Warehouse", "productName": "Basmati Rice 5kg",
      "currentOnHand": "…", "newOnHand": 1200, "change": "…", "status": "update", "error": null },
    { "line": 3, "sku": "XYZ-999", "location": "Delhi", "productName": null,
      "currentOnHand": null, "newOnHand": null, "change": null, "status": "error", "error": "…" }
  ]
}
```
Row `status` is `update`, `new`, `unchanged` or `error` (with a message). After `apply`, `reference`
holds the `IMP-` number.

---

## Notifications

Planner/OpsHead only. Channels are set in `server/.env`: `SMTP_URL`, `ALERT_EMAIL_FROM`,
`ALERT_EMAIL_TO` (email via nodemailer), `ALERT_WEBHOOK_URL` (Slack/Teams-style webhook, JSON
`{ "text": … }`), `NOTIFY_MIN_SEVERITY` (default `High`). With no channel configured, messages are
kept in the in-app **outbox** (channel `Outbox`, status `Logged`). A failed send is saved as `Failed`
with the error text (secrets redacted) and never stops the alert job. Reseeding never sends.

### GET /notifications

Query: `page?`, `pageSize?` (default 20). Newest first.
```json
{
  "items": [
    { "id": 1, "channel": "Outbox", "recipient": "In-app outbox",
      "subject": "Test notification from the Inventory Visibility Dashboard",
      "body": "…", "status": "Logged", "error": null, "createdAt": "2026-12-15T…Z" }
  ],
  "total": 1, "page": 1, "pageSize": 20, "totalPages": 1
}
```
Alert digests have a subject like "3 new inventory alerts (2 High)".

### GET /notifications/settings

Which channels are set up. Secrets are never returned.
```json
{ "email": { "configured": false, "recipients": [] }, "webhook": { "configured": false }, "minSeverity": "High" }
```

### POST /notifications/test

Sends a test message on every configured channel (or to the outbox) and records it in the activity
log (`notification.send`). `200 OK` → `{ "sent": [ { "channel": "Outbox", "status": "Logged", "…": "…" } ] }`.

---

## Activity log

### GET /audit

Planner/OpsHead. Query: `action?`, `page?`, `pageSize?` (default 25). Newest first. The table is
append-only (see [DECISIONS.md D-18](DECISIONS.md#d-18-audit-trail-as-an-append-only-table)).

`action` is one of `auth.login`, `alert.acknowledge`, `alert.resolve`, `transfer.create`,
`purchaseOrder.export`, `import.stock`, `export.inventory`, `notification.send`.

```json
{
  "items": [
    { "id": "…", "at": "2026-12-15T…Z", "userName": "Sandeep Reddy", "role": "Planner",
      "action": "transfer.create", "entityType": "Transfer", "entityId": "TRF-…",
      "summary": "…", "details": { "…": "…" } }
  ],
  "total": "…", "page": 1, "pageSize": 25, "totalPages": "…"
}
```

---

## Reference data

### GET /locations

Returns the locations you may see (18 for Planners and Operations Heads: 5 warehouses and 13 stores;
Managers get one). Warehouses first.
```json
[
  { "id": 2, "name": "Delhi North Warehouse",    "type": "Warehouse", "city": "Delhi",  "region": "North" },
  { "id": 1, "name": "Mumbai Central Warehouse", "type": "Warehouse", "city": "Mumbai", "region": "West" },
  "…",
  { "id": 6, "name": "Bengaluru Indiranagar Store", "type": "Store", "city": "Bengaluru", "region": "South" },
  "…"
]
```

### GET /categories

```json
["Apparel", "Beverages & Snacks", "Electronics", "Grocery", "Home & Kitchen", "Personal Care"]
```

---

## AI Insights

All AI responses use the same shape and are limited to `AI_REQUESTS_PER_MINUTE` per user (`429` above it).
See [AI_FEATURE.md](AI_FEATURE.md) for how answers are grounded.

### GET /ai/status

```json
{ "provider": "mock", "model": null, "warning": null }
```
With Claude configured: `{ "provider": "llm", "model": "claude-opus-5-5", "warning": null }`.
With `AI_PROVIDER=llm` but no key: provider `mock` and a `warning` explaining why.

### POST /ai/summary

```http
POST /api/ai/summary
Content-Type: application/json

{}            // or { "locationId": 4 }
```

`200 OK` (`basedOn` shortened)
```json
{
  "answer": "Inventory summary for All locations on 2026-12-15:
- Stock value is ₹5.54 Cr (+5.3% vs 30 days ago) across 180 SKUs in stock.
- Out of stock: 117 (30 days ago: 14). Low stock: 229 (30 days ago: 537). Overstock: 249 (30 days ago: 142).
- Alerts: 422 open, 173 acknowledged, 206 of them high severity.
- Inventory turnover is about 17 times a year (previous period: about 25).
- Most urgent: Packaged Drinking Water 1L at Ahmedabad Naroda Warehouse (0 days of cover); …
- Biggest overstock: …
- Beverages & Snacks has the most items needing attention (108).
Suggested focus: reorder the out-of-stock and low items above first, then review overstocked items before placing new orders for them.",
  "provider": "mock",
  "model": null,
  "usedFallback": false,
  "notice": null,
  "basedOn": {
    "description": "Dashboard KPIs, alert counts, the top 5 at-risk items and the 5 largest overstocks",
    "scope": "All locations",
    "itemCount": 10,
    "totalMatching": 10,
    "metrics": [
      { "label": "Total stock value (at cost)", "value": "₹5.54 Cr" },
      { "label": "Stock value change vs 30 days ago", "value": "+5.3%" },
      { "label": "SKUs in stock", "value": "180" },
      "…"
    ],
    "items": [
      { "productName": "Packaged Drinking Water 1L", "category": "Beverages & Snacks", "locationName": "Ahmedabad Naroda Warehouse", "status": "OutOfStock", "onHand": 0, "available": 0, "reorderPoint": 390, "avgDailySales": 35, "daysOfCover": 0, "suggestedReorderQty": 1560, "stockValue": 0, "…": "…" },
      "…"
    ]
  },
  "generatedAt": "2026-12-15T…Z",
  "disclaimer": "AI-generated from your inventory data. Review the numbers before acting on them."
}
```

### POST /ai/ask

Body: `{ "question": string (3–500 chars), "locationId"?: number, "previousQuestion"?: string }`.
Send `previousQuestion` (the question asked just before) so follow-ups such as "what about Pune?" keep
the earlier question's type and filters.

```http
POST /api/ai/ask
Content-Type: application/json

{ "question": "Where do we have excess stock in electronics?" }
```

`200 OK` (answer and items shortened)
```json
{
  "answer": "44 items are overstocked, with ₹16,31,950 held above max stock. Largest excess first:\n- 27\" LED Monitor at Lucknow Amausi Warehouse: 45 on hand vs max 30 (15 units, ₹1,72,500 above max)\n- Smartwatch at Delhi North Warehouse: 136 on hand vs max 78 (58 units, ₹1,62,400 above max)\n- …\nConsider pausing reorders for these items or transferring surplus to locations that are running low.\nShowing the top 5 of 44. The full list is in the data used below.",
  "provider": "mock",
  "model": null,
  "usedFallback": false,
  "notice": null,
  "basedOn": {
    "description": "Overstocked items in Electronics (largest excess value first)",
    "scope": "All locations",
    "itemCount": 25,
    "totalMatching": 44,
    "metrics": [
      { "label": "Matching items", "value": "44" },
      { "label": "Value above max stock (at cost)", "value": "₹16,31,950" }
    ],
    "items": [
      "…",
      { "productName": "Smartwatch", "category": "Electronics", "locationName": "Delhi North Warehouse", "status": "Overstock", "onHand": 136, "maxStock": 78, "excessUnits": 58, "excessValue": 162400, "…": "…" },
      "…"
    ]
  },
  "generatedAt": "2026-12-15T…Z",
  "disclaimer": "AI-generated from your inventory data. Review the numbers before acting on them.",
  "intent": "overstock",
  "understoodAs": "Overstock · Electronics",
  "followUp": false,
  "suggestions": ["What about Apparel?", "Which items are slow-moving?", "What is our stock worth by category?"]
}
```

| Field | Meaning |
|---|---|
| `provider` / `model` | Who wrote the text: `mock` (offline) or `llm` + model id |
| `usedFallback` / `notice` | `true` + explanation when Claude failed and the offline writer answered instead |
| `basedOn` | Exactly the data the answer was written from (up to 25 items; `totalMatching` = all matches) |

Off-topic questions (e.g. "What is the capital of France?") get a polite decline and `basedOn.itemCount: 0`.
