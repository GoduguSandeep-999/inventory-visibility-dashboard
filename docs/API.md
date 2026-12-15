# API reference

Base URL: `http://localhost:4000/api` (in development the web app calls `/api/...` and Vite proxies it).

All examples below are **real responses** from the seeded demo data, shortened where marked `…`.

**Machine-readable spec:** [openapi.json](openapi.json) (OpenAPI 3.1). Import it into Postman,
Insomnia or Swagger UI. `server/tests/openapi.contract.test.ts` checks that every route is documented
and that real responses match the schemas, so the spec can't silently drift from the code.

## Conventions

- **Auth**: every endpoint except `POST /auth/login` needs `Authorization: Bearer <token>`.
- **Location scope**: endpoints that read stock accept an optional `locationId`. Planners and
  Operations Heads may pass any location (or none = all locations). **Store Managers are always limited
  to their own location**: passing a different `locationId` returns `403`.
- **Validation**: all query strings and bodies are validated with Zod. Invalid input → `400`.
- **Money** is in INR (₹) at cost unless stated. **Dates** are ISO 8601 strings (UTC).
- **Errors** always use one shape:

```json
{ "error": { "code": "FORBIDDEN", "message": "Managers can only view their own location" } }
```

| Status | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Bad query/body, malformed JSON |
| 401 | `UNAUTHORIZED` | Missing, invalid or expired token; wrong email/password |
| 403 | `FORBIDDEN` | Role or location not allowed |
| 404 | `NOT_FOUND` | Unknown route, product or alert (or one outside your scope) |
| 409 | `CONFLICT` | Invalid alert status change (e.g. resolving twice) |
| 429 | `RATE_LIMITED` | Too many AI requests (see `Retry-After` header) |
| 500 | `INTERNAL_ERROR` | Unexpected server error (details are logged, not returned) |

## Endpoints at a glance

| Method | Path | Roles | Purpose |
|---|---|---|---|
| POST | [`/auth/login`](#post-authlogin) | public | Sign in, get a token |
| GET | [`/auth/me`](#get-authme) | all | Current user (restore a session) |
| GET | [`/dashboard/kpis`](#get-dashboardkpis) | all (scoped) | KPI cards + top 5 at-risk items |
| GET | [`/dashboard/trends`](#get-dashboardtrends) | all (scoped) | 90-day value trend, health by category, stock by location |
| GET | [`/inventory`](#get-inventory) | all (scoped) | Filter, sort, paginate inventory |
| GET | [`/inventory/export`](#get-inventoryexport) | all (scoped) | CSV of the filtered view |
| GET | [`/products/:id`](#get-productsid) | all (scoped) | Product, totals, stock per location |
| GET | [`/products/:id/movements`](#get-productsidmovements) | all (scoped) | Daily movements + recent movements |
| GET | [`/alerts`](#get-alerts) | all (scoped) | Alerts + summary counts |
| PATCH | [`/alerts/:id`](#patch-alertsid) | all; Resolve = Planner/OpsHead | Acknowledge or resolve |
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

`200 OK`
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

### GET /auth/me

`200 OK` → `{ "user": { "id": 1, "name": "Sandeep Reddy", "email": "sandeep@demo.local", "role": "Planner", "locationId": null } }`

No token → `401 { "error": { "code": "UNAUTHORIZED", "message": "Please log in to continue" } }`

---

## Dashboard

### GET /dashboard/kpis

Query: `locationId?` (number).

```http
GET /api/dashboard/kpis
```

`200 OK`
```json
{
  "asOf": "2026-12-05T06:21:23.322Z",
  "periodDays": 30,
  "kpis": {
    "totalSkus":         { "value": 180,      "previous": 180,      "change": 0,       "changePercent": 0 },
    "totalStockValue":   { "value": 52096326, "previous": 45341841, "change": 6754485, "changePercent": 14.9 },
    "lowStockItems":     { "value": 256,      "previous": 486,      "change": -230,    "changePercent": -47.3 },
    "outOfStockItems":   { "value": 120,      "previous": 15,       "change": 105,     "changePercent": 700 },
    "overstockItems":    { "value": 273,      "previous": 105,      "change": 168,     "changePercent": 160 },
    "inventoryTurnover": { "value": 20.5,     "previous": 26.0,     "change": -5.5,    "changePercent": -21.2 }
  },
  "topAtRisk": [
    {
      "id": 226, "productId": 38, "sku": "GRO-002", "productName": "Toor Dal 1kg", "category": "Grocery",
      "locationId": 7, "locationName": "Chennai T. Nagar Store", "locationType": "Store",
      "quantityOnHand": 0, "quantityReserved": 0, "available": 0, "reorderPoint": 114, "maxStock": 406,
      "unitCost": 110, "unitPrice": 165, "stockValue": 0, "status": "OutOfStock",
      "avgDailyOutbound": 13.63, "daysOfCover": 0, "suggestedReorderQty": 405, "…": "…"
    }
  ]
}
```

- `previous` = the value 30 days ago; `changePercent` is `null` when `previous` is 0.
- `totalSkus` counts products with at least one unit on hand. `inventoryTurnover` is annualised:
  (cost of goods sold ÷ average stock value) × 365 / 30.
- `topAtRisk`: up to 5 items, out of stock first (fastest sellers first), then low stock by fewest days of cover.

### GET /dashboard/trends

Query: `locationId?`.

`200 OK` (arrays shortened)
```json
{
  "stockValueTrend": [
    "…",
    { "date": "2026-12-15", "value": 52096326, "units": 243920 }
  ],
  "healthByCategory": [
    { "category": "Apparel",            "Healthy": 282, "Low": 45, "OutOfStock": 21, "Overstock": 38 },
    { "category": "Beverages & Snacks", "Healthy": 257, "Low": 40, "OutOfStock": 10, "Overstock": 49 }
  ],
  "stockByLocation": [
    { "locationId": 1, "locationName": "Mumbai Central Warehouse", "locationType": "Warehouse", "units": 41057, "value": 8772308 },
    { "locationId": 2, "locationName": "Delhi North Warehouse",    "locationType": "Warehouse", "units": 32068, "value": 6522879 }
  ]
}
```
`stockValueTrend` has 90 points (oldest first); the last point equals today's stock value.
`stockByLocation` has one row per location you may see (18 for a Planner, 1 for a Manager).

---

## Inventory

### GET /inventory

| Query | Type | Default | Notes |
|---|---|---|---|
| `search` | string ≤ 100 | | Product name or SKU, case-insensitive |
| `locationId` | number | all | Scoped (see conventions) |
| `category` | string | all | e.g. `Electronics` |
| `status` | `Healthy` \| `Low` \| `OutOfStock` \| `Overstock` | all | |
| `sort` | `productName` \| `sku` \| `category` \| `locationName` \| `quantityOnHand` \| `available` \| `stockValue` \| `daysOfCover` \| `status` \| `lastUpdated` | `productName` | |
| `order` | `asc` \| `desc` | `asc` | |
| `page` | number ≥ 1 | 1 | |
| `pageSize` | 1–100 | 20 | |

```http
GET /api/inventory?status=Low&sort=daysOfCover&pageSize=1
```

`200 OK`
```json
{
  "items": [
    {
      "id": 238, "productId": 40, "sku": "GRO-004", "productName": "Whole Wheat Atta 10kg",
      "category": "Grocery", "supplier": "Sunrise Staples",
      "locationId": 7, "locationName": "Chennai T. Nagar Store", "locationType": "Store",
      "quantityOnHand": 13, "quantityReserved": 0, "available": 13, "reorderPoint": 63, "maxStock": 225,
      "unitCost": 340, "unitPrice": 489, "stockValue": 4420, "status": "Low",
      "avgDailyOutbound": 10.3, "daysOfCover": 1.3, "suggestedReorderQty": 210,
      "lastUpdated": "2026-12-05T06:19:22.227Z"
    }
  ],
  "page": 1, "pageSize": 1, "total": 39, "totalPages": 39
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

Same filters as `/inventory` (no paging). Returns **all** matching rows as CSV.

```http
GET /api/inventory/export?category=Grocery&status=OutOfStock
```

`200 OK`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="inventory-2026-12-05.csv"`
```csv
SKU,Product,Category,Location,Status,On Hand,Reserved,Available,Reorder Point,Max Stock,Unit Cost (INR),Stock Value (INR),Avg Daily Outbound,Days of Cover,Suggested Reorder Qty,Last Updated
GRO-008,Almonds 500g,Grocery,Kolkata Park Street Store,OutOfStock,0,0,0,34,121,380,0,1.87,0,120,2026-11-14T14:05:00.000Z
GRO-001,Basmati Rice 5kg,Grocery,Kolkata Park Street Store,OutOfStock,0,0,0,79,281,420,0,11.77,0,280,2026-11-29T14:23:00.000Z
```
The file starts with a UTF-8 byte-order mark so Excel shows ₹ and special characters correctly;
text starting with `= + - @` is prefixed with `'` (CSV-injection protection).

---

## Products

### GET /products/:id

Query: `locationId?`. `404` if the product doesn't exist **or** isn't stocked at your location (each
store carries its own range, so a Store Manager gets `404` for a product their store doesn't stock).
`locations` lists only the locations that stock the product.

```http
GET /api/products/44
```

`200 OK` (`locations` shortened to 1 of 12)
```json
{
  "product": { "id": 44, "sku": "GRO-008", "name": "Almonds 500g", "category": "Grocery", "supplier": "Sunrise Staples", "unitCost": 380, "unitPrice": 599 },
  "totals": {
    "quantityOnHand": 429, "quantityReserved": 9, "available": 420, "stockValue": 163020,
    "avgDailyOutbound": 43.44, "daysOfCover": 9.7, "suggestedReorderQty": 705
  },
  "locations": [
    {
      "id": 261, "locationId": 6, "locationName": "Bengaluru Indiranagar Store", "locationType": "Store",
      "quantityOnHand": 66, "quantityReserved": 6, "available": 60, "reorderPoint": 51, "maxStock": 181,
      "status": "Healthy", "avgDailyOutbound": 7.5, "daysOfCover": 8, "suggestedReorderQty": 0, "…": "…"
    }
  ]
}
```

### GET /products/:id/movements

Query: `locationId?`, `days?` (7–90, default 90).

```http
GET /api/products/44/movements?days=7
```

`200 OK` (shortened)
```json
{
  "days": 7,
  "daily": [
    { "date": "2026-12-04", "inbound": 0, "outbound": 40, "transferIn": 0, "transferOut": 0, "adjustment": 0,   "stockLevel": 332 },
    { "date": "2026-12-05", "inbound": 0, "outbound": 44, "transferIn": 0, "transferOut": 0, "adjustment": 141, "stockLevel": 429 }
  ],
  "recent": [
    { "id": 25499, "type": "Outbound", "quantity": -7, "timestamp": "2026-12-05T06:19:22.227Z", "reference": "SO-20261205-PUN", "locationId": 8, "locationName": "Pune Koregaon Park Store" }
  ]
}
```
`daily` has one entry per day (oldest first); `stockLevel` is the closing stock that day.
`recent` lists up to 25 movements, newest first. `quantity` is signed (+ in, − out).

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
  "summary": { "open": 474, "acknowledged": 175, "resolved": 30, "high": 225, "medium": 286, "low": 138 },
  "alerts": [
    {
      "id": 37, "type": "LowStock", "severity": "High", "status": "Open",
      "createdAt": "2026-12-05T05:20:22.227Z", "updatedAt": "2026-12-05T06:20:53.483Z", "resolvedAt": null,
      "inventoryItemId": 121, "productId": 21, "sku": "HOM-009", "productName": "Dinner Set 18-Piece",
      "category": "Home & Kitchen", "locationId": 1, "locationName": "Mumbai Central Warehouse",
      "quantityOnHand": 7, "available": 7, "reorderPoint": 14, "maxStock": 56
    }
  ]
}
```
- `summary` ignores the status/severity/type filters (so filter chips can show totals); severity
  counts include Open + Acknowledged only.
- Sorted: Open → Acknowledged → Resolved, then High → Low, then newest.

### PATCH /alerts/:id

```http
PATCH /api/alerts/37
Content-Type: application/json

{ "status": "Acknowledged" }
```

`200 OK` → the updated alert (same shape as in `GET /alerts`).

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
same problem on that item isn't re-raised for 24 hours (a worse problem still is).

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
- Stock value is ₹5.21 Cr (+14.9% vs 30 days ago) across 180 SKUs in stock.
- Out of stock: 120 (30 days ago: 15). Low stock: 256 (30 days ago: 486). Overstock: 273 (30 days ago: 105).
- Alerts: 474 open, 175 acknowledged, 225 of them high severity.
- Inventory turnover is 20.5 times a year (previous period: 26.0).
- Most urgent: Sugar 1kg at Delhi North Warehouse (0 days of cover); …
- Biggest overstock: …
- Personal Care has the most items needing attention (119).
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
      { "label": "Total stock value (at cost)", "value": "₹5.21 Cr" },
      { "label": "Stock value change vs 30 days ago", "value": "+14.9%" },
      { "label": "SKUs in stock", "value": "180" },
      "…"
    ],
    "items": [
      { "productId": 38, "sku": "GRO-002", "productName": "Toor Dal 1kg", "category": "Grocery", "locationName": "Chennai T. Nagar Store", "status": "OutOfStock", "onHand": 0, "available": 0, "reorderPoint": 114, "maxStock": 406, "avgDailySales": 13.63, "daysOfCover": 0, "suggestedReorderQty": 405, "stockValue": 0 },
      "…"
    ]
  },
  "generatedAt": "2026-12-05T06:21:24.101Z",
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
  "answer": "41 items are overstocked, with ₹13,10,190 held above max stock. Largest excess first:\n- 27\" LED Monitor at Nagpur Sitabuldi Store: 21 on hand vs max 10 (11 units, ₹1,26,500 above max)\n- Mechanical Keyboard at Mumbai Central Warehouse: 172 on hand vs max 120 (52 units, ₹1,14,400 above max)\n- …\nConsider pausing reorders for these items or transferring surplus to locations that are running low.\nShowing the top 5 of 41. The full list is in the data used below.",
  "provider": "mock",
  "model": null,
  "usedFallback": false,
  "notice": null,
  "basedOn": {
    "description": "Overstocked items in Electronics (largest excess value first)",
    "scope": "All locations",
    "itemCount": 25,
    "totalMatching": 41,
    "metrics": [
      { "label": "Matching items", "value": "41" },
      { "label": "Value above max stock (at cost)", "value": "₹13,10,190" }
    ],
    "items": [
      "…",
      { "productId": 2, "sku": "ELE-002", "productName": "Mechanical Keyboard", "category": "Electronics", "locationName": "Mumbai Central Warehouse", "status": "Overstock", "onHand": 172, "maxStock": 120, "excessUnits": 52, "excessValue": 114400, "…": "…" },
      "…"
    ]
  },
  "generatedAt": "2026-12-11T15:20:41.877Z",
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
