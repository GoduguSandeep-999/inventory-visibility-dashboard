# API reference

Base URL: `http://localhost:4000/api` (in development the web app calls `/api/...` and Vite proxies it).

Examples use the v1.5.0 demo data (seeded 18 Dec 2026, the same figures as 17 Dec). They are shortened where
marked `…`; ids, timestamps and fields not shown are omitted. 40 endpoints are documented.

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
| 409 | `CONFLICT` | Invalid alert status change (e.g. resolving twice); backorder already fulfilled or not enough stock; sync switched off or already running; no sales to forecast from |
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
| GET | [`/products/:id/movements`](#get-productsidmovements) | all (scoped) | Daily movements + recent movements (preset or custom dates) |
| GET | [`/products/:id/forecast`](#get-productsidforecast) | all (scoped) | 28-day demand forecast + suggested levels per location |
| POST | [`/inventory/:id/apply-forecast`](#post-inventoryidapply-forecast) | Planner/OpsHead | Write the suggested reorder point and max stock |
| GET | [`/backorders`](#get-backorders) | all (scoped) | Customer orders waiting for stock + summary |
| POST | [`/backorders/:id/fulfil`](#post-backordersidfulfil) | Planner/OpsHead | Ship a backorder now |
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
| GET | [`/sync/status`](#get-syncstatus) | Planner/OpsHead | Is the ERP/WMS sync on, last success |
| GET | [`/sync/runs`](#get-syncruns) | Planner/OpsHead | Sync run history |
| GET | [`/sync/rejections`](#get-syncrejections) | Planner/OpsHead | Rows the sync refused, with the reason |
| POST | [`/sync/run`](#post-syncrun) | Planner/OpsHead | Run one sync now |
| GET | [`/locations`](#get-locations) | all (scoped) | Locations you may see |
| GET | [`/categories`](#get-categories) | all | Product categories |
| GET | [`/ai/status`](#get-aistatus) | all | Active AI provider |
| POST | [`/ai/summary`](#post-aisummary) | all (scoped) | Daily inventory summary |
| POST | [`/ai/ask`](#post-aiask) | all (scoped) | Answer a question about the inventory |
| GET | [`/health`](#get-health) | public | Health check: database, version, uptime (200 or 503) |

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
  "lastMovementAt": "2026-12-17T…Z",
  "lastImportAt": null,
  "lastUpdatedAt": "2026-12-17T…Z",
  "minutesSinceUpdate": "…",
  "stale": false
}
```
`lastUpdatedAt` is the later of the two; `stale` is `true` when nothing changed for more than 24 hours.

Since v1.5.0 the response also says how fresh the **ERP/WMS sync** is:

```json
{ "syncEnabled": true, "lastSyncAt": "2026-12-18T03:15:49Z", "minutesSinceSync": 3,
  "syncStaleAfterMinutes": 30, "syncStale": false }
```
`syncStale` is `true` when the sync is on and its last success is older than `SYNC_STALE_AFTER_MINUTES`
(or it has never succeeded); every page then shows an amber banner. With the sync off (the default)
`syncEnabled` is `false` and `syncStale` is always `false`.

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
  "asOf": "2026-12-17T…Z",
  "periodDays": 30,
  "kpis": {
    "totalSkus":         { "value": 180,      "previous": 180,      "change": 0,       "changePercent": 0 },
    "totalStockValue":   { "value": 52956461, "previous": 48234312, "change": 4722149, "changePercent": 9.8 },
    "lowStockItems":     { "value": 279,      "previous": 501,      "change": -222,    "…": "…" },
    "outOfStockItems":   { "value": 120,      "previous": 13,       "change": 107,     "…": "…" },
    "overstockItems":    { "value": 281,      "previous": 141,      "change": 140,     "…": "…" },
    "inventoryTurnover": { "value": 17.1,     "previous": 25.1,     "…": "…",          "changePercent": -31.9 },
    "stockoutRate":      { "value": 5.3,      "previous": 0.4,      "change": 4.9,     "…": "…" }
  },
  "topAtRisk": [
    {
      "productName": "Potato Chips 100g", "category": "Beverages & Snacks",
      "locationId": 2, "locationName": "Delhi North Warehouse", "locationType": "Warehouse",
      "available": 0, "reorderPoint": 400, "status": "OutOfStock",
      "avgDailyOutbound": 42, "daysOfCover": 0, "suggestedReorderQty": 1600, "…": "…"
    },
    "… 4 more: Mango Juice 1L (Hyderabad Gachibowli Warehouse), Banana Chips 200g (Mumbai Central Warehouse), Sugar 1kg (Lucknow Amausi Warehouse), Sunflower Oil 1L (Surat Adajan Store)"
  ]
}
```

- `previous` = the value 30 days ago; `changePercent` is `null` when `previous` is 0.
- `totalSkus` counts products with at least one unit on hand. `inventoryTurnover` is annualised:
  (cost of goods sold ÷ average stock value) × 365 / 30.
- `stockoutRate` (v1.5.0) = out-of-stock positions ÷ stocked positions (product × location), in %, 1 decimal:
  120 of 2,253 = 5.3%. The Home card shows the change in percentage points.
- Turnover and average daily sales are shown rounded here.
- `topAtRisk`: up to 5 items, out of stock first (fastest sellers first), then low stock by fewest days of cover.

### GET /dashboard/trends

Query: `locationId?`, `region?`, `days?` (7–180, default 90: length of the value trend; the Home page
offers 30 / 60 / 90), or a custom range `from` + `to` (v1.5.0, `YYYY-MM-DD`, both needed, `from` ≤ `to`,
not in the future, at most 180 days back; otherwise `400`). The response has a `range`
`{ "from", "to", "days", "custom" }` saying which dates were used.

`200 OK` (arrays shortened)
```json
{
  "stockValueTrend": [
    "…",
    { "date": "2026-12-17", "value": 52956461, "units": 246807 }
  ],
  "healthByCategory": [
    { "category": "Apparel",            "Healthy": 270, "Low": 43, "OutOfStock": 23, "Overstock": 35 },
    { "category": "Beverages & Snacks", "Healthy": 260, "Low": 52, "OutOfStock": 22, "Overstock": 54 }
  ],
  "stockByLocation": [
    { "locationId": 1, "locationName": "Mumbai Central Warehouse",       "locationType": "Warehouse", "units": 41651, "value": 8228735 },
    { "locationId": 3, "locationName": "Hyderabad Gachibowli Warehouse", "locationType": "Warehouse", "units": 29298, "value": 7256529 }
  ]
}
```
`stockValueTrend` has `days` points (oldest first); the last point equals today's stock value. Over 90
days the demo trend goes from about ₹3.87 Cr (19 Sep) to ₹5.30 Cr (17 Dec), with a low of ₹3.79 Cr
(24 Oct) and a peak of ₹5.99 Cr (4 Dec).
`stockByLocation` has one row per location you may see (18 for a Planner, 1 for a Manager).

---

## Analytics

### GET /analytics/aging

Query: `locationId?`, `region?`. Out-of-stock items are left out of the buckets.

`200 OK` (all locations; `slowMovers` shortened)
```json
{
  "dio": 19.9,
  "tiedUpValue": 7326131,
  "buckets": [
    { "key": "0-7",      "label": "0–7 days",        "items": 250,  "value": 1431659 },
    { "key": "8-30",     "label": "8–30 days",       "items": 1530, "value": 30917090 },
    { "key": "31-60",    "label": "31–60 days",      "items": 183,  "value": 6550609 },
    { "key": "61-90",    "label": "61–90 days",      "items": 89,   "value": 6730972 },
    { "key": "90+",      "label": "Over 90 days",    "items": 61,   "value": 6382331 },
    { "key": "no-sales", "label": "No sales (30 d)", "items": 20,   "value": 943800 }
  ],
  "slowMovers": [
    { "productName": "Bluetooth Earbuds", "category": "Electronics", "locationName": "Mumbai Central Warehouse", "value": 564200, "daysOfCover": 100.5, "…": "…" },
    { "productName": "Tablet 10-inch", "locationName": "Mumbai Central Warehouse", "value": 456000, "daysOfCover": 97.9, "…": "…" },
    { "productName": "Tablet 10-inch", "locationName": "Delhi North Warehouse", "value": 437000, "daysOfCover": 102.3, "…": "…" },
    "…"
  ]
}
```
- `dio` (days of inventory) = stock value ÷ average daily cost of goods sold over 30 days; `null` with no sales.
- `tiedUpValue` = value of items with more than 90 days of cover **or** no sales in 30 days (here
  ₹73,26,131, 13.8% of stock value).
- `slowMovers`: the top 10 of those items by value.

### GET /analytics/regions

Query: `locationId?`. One row per region you may see, largest value first.

`200 OK` (shortened)
```json
{
  "regions": [
    { "region": "West",    "locations": 4, "value": 17333562, "units": "…", "healthy": "…", "low": "…", "outOfStock": "…", "overstock": "…" },
    { "region": "South",   "locations": 5, "value": 15168302, "…": "…" },
    { "region": "North",   "locations": 4, "value": 15034897, "…": "…" },
    { "region": "East",    "locations": 3, "value": 3383697,  "…": "…" },
    { "region": "Central", "locations": 2, "value": 2036003,  "…": "…" }
  ]
}
```
Shares of stock value: West 32.7%, South 28.6%, North 28.4%, East 6.4%, Central 3.8%.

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
GET /api/inventory?search=Sugar&locationId=5
```

`200 OK` (fields not shown are omitted)
```json
{
  "items": [
    {
      "productId": 67, "sku": "GRO-007", "productName": "Sugar 1kg",
      "category": "Grocery", "supplier": "FreshFields Foods",
      "locationId": 5, "locationName": "Lucknow Amausi Warehouse", "locationType": "Warehouse",
      "available": 0, "reorderPoint": 264,
      "unitCost": 38, "status": "OutOfStock",
      "avgDailyOutbound": 19.6, "daysOfCover": 0, "suggestedReorderQty": 1055, "…": "…"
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
(e.g. 386 rows for `category=Grocery`).

```http
GET /api/inventory/export?category=Grocery&status=OutOfStock
```

`200 OK`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="inventory-2026-12-17.csv"`
```csv
SKU,Product,Category,Location,Status,On Hand,Reserved,Available,Reorder Point,Max Stock,Unit Cost (INR),Stock Value (INR),Avg Daily Outbound,Days of Cover,Suggested Reorder Qty,Last Updated
GRO-007,Sugar 1kg,Grocery,Lucknow Amausi Warehouse,OutOfStock,…
…
```
The file starts with a UTF-8 byte-order mark so Excel shows ₹ and special characters correctly;
text starting with `= + - @` is prefixed with `'` (CSV-injection protection).

### GET /inventory/export.xlsx

Same filters and columns as the CSV export, as an Excel workbook (built with `exceljs`).
`200 OK`, `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`,
`Content-Disposition: attachment; filename="inventory-2026-12-17.xlsx"`. Each download is recorded in
the activity log (`export.inventory`, e.g. "Exported 386 inventory rows to Excel").

### POST /inventory/:id/apply-forecast

v1.5.0, Planner/OpsHead. `:id` is the stock line (`inventoryItemId` from `/products/:id/forecast`). Writes
the suggested reorder point and max stock, re-checks that line's alerts, and writes an audit row
(`inventory.applyForecast`). No body.

`200 OK`
```json
{ "inventoryItemId": 819, "before": { "reorderPoint": 440, "maxStock": 1760 }, "after": { "reorderPoint": 275, "maxStock": 725 } }
```
`404` if unknown or outside your scope; `409` if the line sold nothing in the last 28 days (nothing to
forecast from).

---

## Products

### GET /products/:id

Query: `locationId?`. `404` if the product doesn't exist **or** isn't stocked at your location (each
store carries its own range, so a Store Manager gets `404` for a product their store doesn't stock).
`locations` lists only the locations that stock the product.

```http
GET /api/products/67
```

`200 OK` (Sugar 1kg; `locations` shortened to 2 of 14)
```json
{
  "product": { "id": 67, "sku": "GRO-007", "name": "Sugar 1kg", "category": "Grocery", "supplier": "FreshFields Foods", "unitCost": 38, "…": "…" },
  "totals": {
    "quantityOnHand": 6075, "quantityReserved": 85, "available": 5990, "stockValue": 230850,
    "avgDailyOutbound": 313.0, "daysOfCover": 19.1, "suggestedReorderQty": 2620
  },
  "locations": [
    {
      "locationId": 5, "locationName": "Lucknow Amausi Warehouse", "locationType": "Warehouse",
      "available": 0, "reorderPoint": 264,
      "status": "OutOfStock", "avgDailyOutbound": 19.6, "daysOfCover": 0, "suggestedReorderQty": 1055, "…": "…"
    },
    {
      "locationId": 1, "locationName": "Mumbai Central Warehouse", "locationType": "Warehouse",
      "quantityOnHand": 2314, "maxStock": 1760,
      "status": "Overstock", "avgDailyOutbound": 32.7, "daysOfCover": 70.5, "suggestedReorderQty": 0, "…": "…"
    }
  ]
}
```

### GET /products/:id/movements

Query: `locationId?`, `days?` (7–90, default 90), or `from` + `to` (v1.5.0, the same rules as
`/dashboard/trends` but at most 90 days back, the movement history kept per product).

```http
GET /api/products/67/movements?days=7&locationId=5
```

`200 OK` (shape; values shortened)
```json
{
  "days": 7,
  "daily": [
    "…",
    { "date": "2026-12-17", "inbound": "…", "outbound": "…", "transferIn": "…", "transferOut": "…", "adjustment": "…", "stockLevel": "…" }
  ],
  "recent": [
    { "type": "Transfer", "quantity": 535, "reference": "TRF-…", "locationId": 5, "locationName": "Lucknow Amausi Warehouse", "…": "…" }
  ]
}
```
`daily` has one entry per day (oldest first); `stockLevel` is the closing stock that day.
`recent` lists up to 25 movements, newest first. `quantity` is signed (+ in, − out). The `recent`
row above is what you see after approving the suggested Sugar transfer (`POST /transfers`).

### GET /products/:id/forecast

v1.5.0. Query: `locationId?`. Demand forecast for the next 28 days and suggested stock levels per location
([D-23](DECISIONS.md#d-23-forecast-with-a-weekday-seasonal-moving-average)).

```http
GET /api/products/67/forecast
```

`200 OK` (Sugar 1kg, shortened)
```json
{
  "productId": 67,
  "method": "Weekday-seasonal moving average: last 28 days’ average sales × weekday pattern (90 days). …",
  "horizonDays": 28,
  "totalForecastUnits": 8756,
  "series": [
    { "date": "2026-11-20", "actual": 296, "forecast": null },
    "…",
    { "date": "2026-12-18", "actual": null, "forecast": 301.8 },
    "…"
  ],
  "locations": [
    {
      "inventoryItemId": 819, "locationName": "Mumbai Central Warehouse", "locationType": "Warehouse",
      "avgDailyDemand": 32.11, "forecastUnits": 899, "leadTimeDays": 7,
      "current":   { "reorderPoint": 440, "maxStock": 1760 },
      "suggested": { "reorderPoint": 275, "maxStock": 725, "leadTimeDemand": 224.7, "safetyStock": 49.4 }
    },
    "…"
  ]
}
```
`series` = 28 days of actual sales then 28 days of forecast. `suggested` is `null` for a location with no
sales in the last 28 days. Reorder point = lead-time demand + 1.65 σ √lead time (95% service level); max
stock = reorder point + 14 days of demand, rounded up to packs of 5. Nothing changes until Apply.

---

## Backorders

Customer orders waiting because the item was out of stock (v1.5.0, FR-14). Orders are fulfilled
automatically, oldest first per item, as soon as available stock covers them: every 5 minutes with the
alert check, and after every data sync. A newer order never jumps an older one for the same item.

### GET /backorders

Query: `locationId?`, `region?`, `status?` (`Open` \| `Fulfilled`; none = both), `productId?`,
`page?` (default 1), `pageSize?` (1–100, default 20). Store Managers see their own location only.

`200 OK` (shortened)
```json
{
  "page": 1, "pageSize": 20, "total": 64, "totalPages": 4,
  "summary": { "open": 64, "openUnits": 1009, "openValue": 1005113, "fulfilledLast30Days": 21 },
  "backorders": [
    {
      "id": 22, "customerRef": "CO-20261209-0022", "status": "Open", "quantity": 20,
      "createdAt": "2026-12-09T05:42:00Z", "fulfilledAt": null, "ageDays": 8,
      "available": 0, "canFulfil": false,
      "product":  { "id": 59, "sku": "APP-019", "name": "Track Pants", "unitPrice": 849, "…": "…" },
      "location": { "id": 2, "name": "Delhi North Warehouse", "type": "Warehouse" }
    }
  ]
}
```
Open orders come first, oldest first. `summary` follows the location and product filters (not the status
one); `openValue` is at selling price. `available` is the item's available stock (on hand − reserved) at
that location now, and `canFulfil` is `true` when it covers the order (only for open orders).

### POST /backorders/:id/fulfil

Planner/OpsHead. Ships the order now: an `Outbound` movement with reference `BO-<id>` (6 digits),
stock down by the quantity, status `Fulfilled`, an audit row (`backorder.fulfil`).
`404` if unknown or outside your scope; `409` if already fulfilled or if available stock is short
("Not enough stock: 14 available, the order needs 25").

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
  "summary": { "open": 468, "acknowledged": 212, "resolved": 30, "high": 226, "medium": 312, "low": 142 },
  "alerts": [
    {
      "id": 37, "type": "OutOfStock", "severity": "High", "status": "Open",
      "productId": 67, "sku": "GRO-007", "productName": "Sugar 1kg",
      "category": "Grocery", "locationId": 5, "locationName": "Lucknow Amausi Warehouse",
      "available": 0, "reorderPoint": 264, "…": "…"
    }
  ]
}
```
- `summary` ignores the status/severity/type filters (so filter chips can show totals); severity
  counts include Open + Acknowledged only.
- Sorted: Open → Acknowledged → Resolved, then High → Low, then newest. In the demo data 158 alerts
  are open and high severity (83 of them out of stock); 680 are active (Open + Acknowledged) of 710.

### PATCH /alerts/:id

```http
PATCH /api/alerts/37
Content-Type: application/json

{ "status": "Acknowledged" }
```

`200 OK` → the updated alert (same shape as in `GET /alerts`). The change is recorded in the activity
log (`alert.acknowledge` / `alert.resolve`, e.g. "Acknowledged: Sugar 1kg at Lucknow Amausi Warehouse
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
GET /api/transfers/suggestions?locationId=5
```

`200 OK` (shortened)
```json
{
  "items": [
    {
      "id": "67-1-5", "productId": 67, "sku": "GRO-007", "productName": "Sugar 1kg", "category": "Grocery",
      "fromLocationId": 1, "fromLocationName": "Mumbai Central Warehouse", "fromStatus": "Overstock",
      "toLocationId": 5, "toLocationName": "Lucknow Amausi Warehouse", "toAvailable": 0, "toReorderPoint": 264, "toStatus": "OutOfStock",
      "quantity": 535, "unitCost": 38, "value": 20330,
      "reason": "Lucknow Amausi Warehouse is out of stock (20/day); Mumbai Central Warehouse holds 2,314, 554 above max"
    },
    "…"
  ],
  "summary": { "count": "…", "units": "…", "value": "…" }
}
```
For all locations the summary is 308 suggestions, 25,840 units, ₹48,61,230 at cost. The largest is
70 × Bluetooth Earbuds, Mumbai Central Warehouse → Bengaluru Indiranagar Store (₹91,000).

### POST /transfers

Planner/OpsHead (a Manager gets `403`). Body: `{ productId, fromLocationId, toLocationId, quantity }`
(the quantity may be edited before approving).

```http
POST /api/transfers
Content-Type: application/json

{ "productId": 67, "fromLocationId": 1, "toLocationId": 5, "quantity": 535 }
```

`201 Created`
```json
{ "reference": "TRF-…", "productId": 67, "fromLocationId": 1, "toLocationId": 5, "quantity": 535, "movedAt": "2026-12-17T…Z" }
```
In **one database transaction**: two `Transfer` movements sharing the `TRF-` reference (−535 at
Mumbai, +535 at Lucknow), both stock levels updated, alerts re-synced for both items (Lucknow's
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
  "generatedAt": "2026-12-17T…Z",
  "totalUnits": 44485,
  "totalValue": 9915005,
  "lineCount": 376,
  "suppliers": [
    { "supplier": "Threadline Apparel", "totalValue": 1502700, "…": "…", "lines": ["…"] },
    { "supplier": "Sunrise Staples", "totalValue": 1420200, "…": "…", "lines": ["…"] },
    { "supplier": "Zenith Electronics Distributors", "totalValue": 1365250, "…": "…", "lines": ["…"] },
    {
      "supplier": "FreshFields Foods", "totalValue": "…", "…": "…",
      "lines": [
        { "productId": 67, "sku": "GRO-007", "productName": "Sugar 1kg", "category": "Grocery",
          "locationId": 5, "locationName": "Lucknow Amausi Warehouse", "status": "OutOfStock",
          "available": 0, "reorderPoint": 264, "quantity": 520, "unitCost": 38, "lineValue": 19760 },
        "…"
      ]
    },
    "… 8 more suppliers (12 in all)"
  ]
}
```
Sugar at Lucknow needs 1,055; the suggested transfer covers 535, so the draft orders only the remaining **520**.

### GET /purchase-orders/draft.xlsx and draft.csv

Same filters; one row per line with a `Supplier` column (Supplier, SKU, Product, Category, Location,
Status, Available, Reorder Point, Order Qty, Unit Cost (INR), …). File name
`purchase-order-draft-2026-12-17.xlsx` / `.csv`. Each download is recorded in the activity log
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
      "body": "…", "status": "Logged", "error": null, "createdAt": "2026-12-17T…Z" }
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
`purchaseOrder.export`, `import.stock`, `export.inventory`, `notification.send`, and since v1.5.0
`sync.run`, `backorder.fulfil`, `inventory.applyForecast`.

```json
{
  "items": [
    { "id": "…", "at": "2026-12-17T…Z", "userName": "Sandeep Reddy", "role": "Planner",
      "action": "transfer.create", "entityType": "Transfer", "entityId": "TRF-…",
      "summary": "…", "details": { "…": "…" } }
  ],
  "total": "…", "page": 1, "pageSize": 25, "totalPages": "…"
}
```

---

## Data sync

v1.5.0, all Planner/OpsHead ([D-22](DECISIONS.md#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels)).
The sync loads **stock movements** from the ERP/WMS every `SYNC_INTERVAL_MINUTES` (default 15). It is
**off** unless `SYNC_SOURCE` is `simulated` (demo feed) or `http` (`ERP_URL`). See the runbook for the
row format.

### GET /sync/status

```json
{ "enabled": true, "source": "simulated", "intervalMinutes": 15, "staleAfterMinutes": 30,
  "running": false, "lastSuccessAt": "2026-12-18T03:15:49Z" }
```

### GET /sync/runs

Query: `page?`, `pageSize?` (1–100, default 20). Newest first.

```json
{
  "page": 1, "pageSize": 20, "total": 4, "totalPages": 1,
  "runs": [
    { "id": 4, "source": "simulated", "status": "Succeeded", "startedAt": "…", "finishedAt": "…",
      "rowsRead": 12, "rowsApplied": 10, "rowsSkipped": 0, "rowsRejected": 2, "error": null }
  ]
}
```
`status` is `Running`, `Succeeded` or `Failed` (`error` says why, e.g. "ERP answered 503").
`rowsSkipped` = rows whose reference was already loaded (a re-run never loads a movement twice).

### GET /sync/rejections

Query: `runId?`, `page?`, `pageSize?` (default 20). Newest first.

```json
{
  "page": 1, "pageSize": 20, "total": 2, "totalPages": 1,
  "rejections": [
    { "id": 2, "runId": 4, "reference": "ERP-202612180845-902",
      "reason": "Stock would go below zero (91 on hand, change -141)",
      "row": "{\"reference\":\"ERP-202612180845-902\",\"sku\":\"…\",\"quantity\":-141,…}", "createdAt": "…" }
  ]
}
```
`row` is the row exactly as the source sent it (JSON text), so it can be fixed at the source.

### POST /sync/run

Runs one sync now and returns the run (as in `/sync/runs`) plus `backordersFulfilled`. Writes an audit
row (`sync.run`). `409` when the sync is switched off or a run is already in progress.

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
  "answer": "Inventory summary for All locations on 2026-12-17:
- Stock value is ₹5.3 Cr (+9.8% vs 30 days ago) across 180 SKUs in stock.
- Out of stock: 120 (30 days ago: 13). Low stock: 279 (30 days ago: 501). Overstock: 281 (30 days ago: 141).
- Alerts: 468 open, 212 acknowledged, 226 of them high severity.
- Inventory turnover is about 17 times a year (previous period: about 25).
- Most urgent: Potato Chips 100g at Delhi North Warehouse (0 days of cover); …
- Biggest overstock: …
- Beverages & Snacks has the most items needing attention (128).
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
      { "label": "Total stock value (at cost)", "value": "₹5.3 Cr" },
      { "label": "Stock value change vs 30 days ago", "value": "+9.8%" },
      { "label": "SKUs in stock", "value": "180" },
      "…"
    ],
    "items": [
      { "productName": "Potato Chips 100g", "category": "Beverages & Snacks", "locationName": "Delhi North Warehouse", "status": "OutOfStock", "available": 0, "reorderPoint": 400, "avgDailySales": 42, "daysOfCover": 0, "suggestedReorderQty": 1600, "…": "…" },
      "…"
    ]
  },
  "generatedAt": "2026-12-17T…Z",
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
  "answer": "56 items are overstocked, with ₹26,94,520 held above max stock. Largest excess first:\n- Bluetooth Earbuds at Mumbai Central Warehouse: 434 on hand vs max 280 (154 units, ₹2,00,200 above max)\n- Tablet 10-inch at Delhi North Warehouse: 46 on hand vs max 27 (19 units, ₹1,80,500 above max)\n- …\nConsider pausing reorders for these items or transferring surplus to locations that are running low.\nShowing the top 5 of 56. The full list is in the data used below.",
  "provider": "mock",
  "model": null,
  "usedFallback": false,
  "notice": null,
  "basedOn": {
    "description": "Overstocked items in Electronics (largest excess value first)",
    "scope": "All locations",
    "itemCount": 25,
    "totalMatching": 56,
    "metrics": [
      { "label": "Matching items", "value": "56" },
      { "label": "Value above max stock (at cost)", "value": "₹26,94,520" }
    ],
    "items": [
      "…",
      { "productName": "Tablet 10-inch", "category": "Electronics", "locationName": "Delhi North Warehouse", "status": "Overstock", "onHand": 46, "maxStock": 27, "excessUnits": 19, "excessValue": 180500, "…": "…" },
      "…"
    ]
  },
  "generatedAt": "2026-12-17T…Z",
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

---

## Health

### GET /health

Public (no session). Used by the Docker health check and uptime monitors. Checks the database with
`SELECT 1`.

`200 OK`
```json
{ "status": "ok", "version": "1.5.0", "database": "ok", "databaseLatencyMs": 2, "uptimeSeconds": 5321,
  "aiProvider": "mock", "syncSource": "off", "time": "2026-12-18T03:20:00Z" }
```
`503 Service Unavailable` with `"status": "degraded"` and `"database": "unreachable"` when the database
does not answer.
