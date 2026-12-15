# Software Requirements Specification (SRS) and KPI Dictionary

| | |
|---|---|
| **Document** | SRS / BRD and KPI Dictionary (Deliverable 2 of 9) |
| **System** | Inventory Visibility Dashboard |
| **Author** | [Intern Name] |
| **Version / Date** | 1.0 / [Date] |
| **Reviewers** | Product: [Name] · Finance: [Name] · Operations: [Name] |

Each requirement has a **status**: ✅ implemented · 🟡 partly implemented · ⏭ Phase 2 (agreed out of scope, see the Charter).

---

## 1. User personas

| Persona | Goals | Pain today | Key screens |
|---|---|---|---|
| **Inventory Planner** (e.g. Sandeep) | Keep every location in stock without over-ordering | Finds shortages too late; compiles reports by hand | Inventory explorer, Product detail, Alerts, AI Insights |
| **Store Manager** (e.g. Naruto, Bengaluru) | Know what their own store is about to run out of | Can't see own stock status at a glance | Dashboard (own store), Alerts (acknowledge) |
| **Operations Head** (e.g. Hinata) | See overall health, trends and cash tied up in stock | No single, trusted set of numbers | Dashboard, AI daily summary |

## 2. Role-Based Access Control (RBAC) matrix

| Capability | Inventory Planner | Store Manager | Operations Head |
|---|---|---|---|
| Sign in | ✅ | ✅ | ✅ |
| See locations | All | **Own location only** | All |
| Switch location filter | ✅ | ❌ (locked) | ✅ |
| Dashboard KPIs and charts | All / chosen location | Own location | All / chosen location |
| Inventory explorer, search, filters | ✅ | Own location | ✅ |
| CSV export | ✅ | Own location rows only | ✅ |
| Product detail | ✅ | Own location's stock only (404 for a product their store doesn't stock) | ✅ |
| View alerts | ✅ | Own location | ✅ |
| Acknowledge alert | ✅ | ✅ (own location) | ✅ |
| **Resolve alert** | ✅ | ❌ | ✅ |
| AI summary and questions | All / chosen location | Own location data only | All / chosen location |

Enforcement: every rule is checked **on the server** for every request (`resolveLocationScope`,
`canResolveAlerts`); the UI only hides what a role cannot do. A Manager requesting another location
receives `403 FORBIDDEN`.

## 3. Functional requirements

The same requirements written as user stories, with acceptance criteria and the tests that check
them: [02a-user-stories.md](02a-user-stories.md).

| ID | Requirement | Status | Notes |
|---|---|---|---|
| FR-01 | Users sign in with email and password; sessions expire (default 8 h) | ✅ | JWT; bcrypt-hashed passwords |
| FR-02 | **Multi-location stock tracking**: on hand, reserved, available per product per location | ✅ | 18 locations (5 warehouses, 13 stores) and 180 products: warehouses stock every product, each store its own range, giving 2,241 stock lines |
| FR-03 | Stock status per item: Healthy, Low, Out of stock, Overstock (rules in §6) | ✅ | Calculated, never stored |
| FR-04 | Dashboard with 6 KPI cards, each with change vs previous 30 days | ✅ | |
| FR-05 | Charts: 90-day stock value trend, health by category, stock by location | ✅ | |
| FR-06 | Top 5 at-risk items with quick actions | ✅ | Copy reorder line, open details |
| FR-07 | **SKU search** by name or SKU code | ✅ | Global search bar and inventory search |
| FR-08 | Filter by location, category, status; sort; paginate | ✅ | Filters kept in the URL |
| FR-09 | Product drill-down: stock per location, days of cover, suggested reorder quantity, movement history | ✅ | |
| FR-10 | **Low-stock / out-of-stock / overstock alerts** generated automatically | ✅ | Every 5 minutes and at start-up |
| FR-11 | Acknowledge and resolve alerts, with role rules (FR-RBAC) | ✅ | Resolve is final; 24 h cooldown before re-raising |
| FR-12 | **CSV export** of the current filtered view | ✅ | Formula-injection safe; opens in Excel |
| FR-13 | **PDF export** | ⏭ | Phase 2 |
| FR-14 | **Backorder tracking** | ⏭ | Needs order data the system does not hold |
| FR-15 | AI daily summary in plain English | ✅ | |
| FR-16 | AI Q&A ("Ask your inventory") answering only from system data, showing the data used | ✅ | |
| FR-17 | AI output carries a visible "review before acting" label | ✅ | |
| FR-18 | Region filter (Region → Warehouse → Category → SKU) | 🟡 | Region stored on locations; not yet a filter |
| FR-19 | Custom date-range filter | 🟡 | Fixed 30/60/90-day windows today |

## 4. Non-functional requirements

| ID | Category | Requirement | Status | Measured / how |
|---|---|---|---|---|
| NFR-01 | Data freshness | Pages show current data on load; dashboard has a manual Refresh; "updated X ago" shown | ✅ | Client cache 30 s; alerts re-evaluated every 5 min |
| NFR-02 | Data refresh SLA (source systems) | Source data synced at least every [15] min | ⏭ | No external source in this phase |
| NFR-03 | Performance: first load | Login screen loads quickly on a normal connection | ✅ | Main bundle 83 kB compressed (pages load on demand) |
| NFR-04 | Performance: API | Inventory list < 200 ms; dashboard KPIs < 1.5 s (local) | ✅ | Measured ~20 ms and ~0.7 s |
| NFR-05 | Security: authentication | Hashed passwords; signed, expiring tokens; generic login errors | ✅ | bcrypt; JWT HS256 |
| NFR-06 | Security: authorisation | Role and location checks on every request | ✅ | API tests cover forbidden cases |
| NFR-07 | Security: input | All input validated; consistent error format | ✅ | Zod; `{ error: { code, message } }` |
| NFR-08 | Security: AI cost/abuse | Per-user AI rate limit | ✅ | 20 requests / minute (configurable) |
| NFR-09 | **Audit logging** | Record who acknowledged/resolved which alert, and when | 🟡 | Timestamps stored on alerts; user id not yet recorded (Phase 2) |
| NFR-10 | Accessibility | WCAG 2.2 AA | ✅ | axe: 0 violations on every page; part of `npm test` |
| NFR-11 | Responsiveness | Usable on desktop, tablet and phone | ✅ | Checked at 1440, 1100, 768, 375 px |
| NFR-12 | Reliability: AI | App works with no AI key; LLM failure falls back to the offline assistant | ✅ | Tested |
| NFR-13 | Maintainability | Typed code, tests, documentation | ✅ | 203 automated tests; strict TypeScript |

## 5. KPI Dictionary

Data sources (database tables/fields) are described in the Data Dictionary (`03`).
"Period" = the last 30 days unless stated. **All thresholds are proposals for Finance/Operations to confirm.**

| KPI | Business formula | Data source fields | Refresh | Alert threshold (proposed) | Status |
|---|---|---|---|---|---|
| **Total Stock Value** | Σ (quantityOnHand × unitCost) | `InventoryItem.quantityOnHand`, `Product.unitCost` | On page load / Refresh | Review if change > ±20% vs last period | ✅ Dashboard |
| **SKUs in Stock** | Count of distinct products with quantityOnHand > 0 | `InventoryItem.productId`, `quantityOnHand` | On load | Review if any SKU drops to 0 at all locations | ✅ Dashboard |
| **Available Stock** | quantityOnHand − quantityReserved (never below 0) | `quantityOnHand`, `quantityReserved` | On load | — | ✅ All pages |
| **Low-stock Items** | Count of items where 0 < available ≤ reorderPoint | `reorderPoint` + available | On load; alerts every 5 min | Severity High if available ≤ ½ reorderPoint, else Medium | ✅ |
| **Out-of-stock Items** | Count of items where available = 0 | available | On load; alerts every 5 min | Always High severity | ✅ |
| **Overstock Items** | Count of items where quantityOnHand > maxStock | `quantityOnHand`, `maxStock` | On load; alerts every 5 min | Medium if > 1.5 × maxStock, else Low | ✅ |
| **Inventory Turnover** (annualised) | (Cost of goods sold in period ÷ average daily stock value in period) × 365 ÷ 30. COGS = Σ units sold × unitCost | `StockMovement` (type Outbound), `Product.unitCost`, daily stock value | On load | Investigate if < 8× / year | ✅ Dashboard (now 17.1×) |
| **Days Inventory Outstanding (DIO)** | 365 ÷ Inventory Turnover | Derived from Turnover | On load | Investigate if > 45 days | 🟡 Derivable (now ≈ 21 days); not shown as a card |
| **Days of Cover** (per item) | available ÷ average daily units sold (last 30 days); "no recent sales" if nothing sold | `StockMovement` (Outbound), available | On load | ≤ 7 days = at risk | ✅ Inventory, Product, AI |
| **Suggested Reorder Qty** (per item) | If available ≤ reorderPoint: (maxStock − available) rounded down to packs of 5 (minimum 5); else 0 | `reorderPoint`, `maxStock`, available | On load | — | ✅ Inventory, Product |
| **Stockout Rate** | Out-of-stock items ÷ all inventory items × 100 | Status counts | On load | Investigate if > 3% | 🟡 Derivable (now 120 ÷ 2,241 = 5.4%); not shown as a card |
| **Inventory Accuracy** | Items where system quantity = physically counted quantity ÷ items counted × 100 | Requires cycle-count records | — | Target ≥ 98% | ⏭ No physical-count data in this phase |
| **Slow-moving Stock Aging** | Days since the item's last Outbound movement, grouped 0–30 / 31–60 / 61–90 / 90+ days | `StockMovement.timestamp` (Outbound) | — | Review items with no sales > 60 days | ⏭ Data available; report not built |

**Worked example (Days of Cover):** Sugar 1kg (GRO-007), stocked at 14 of 18 locations, all locations
together: 5,524 available ÷ 311.24 units sold per day = **17.7 days**. Suggested reorder 2,700 units = the
sum of each location at or below its reorder point. The overall figure hides a problem: Sugar is **out of
stock at Delhi North Warehouse** (0 available, ~32.2 sold a day, suggested order 1,405) and at Surat Adajan
Store, low at Jaipur MI Road Store (131) and Pune Koregaon Park Store (58), while Mumbai Central Warehouse
is overstocked (2,168 available). That is why days of cover is also shown per location.

## 6. Business rules

1. **Status priority:** Out of stock → Low → Overstock → Healthy (the first rule that matches wins).
2. **Alerts:** at most one active alert per item. A problem that changes type (Low → Out of stock) closes the old alert and opens a new one; a cleared problem is resolved automatically.
3. **Cooldown:** after a person resolves an alert, the same problem on that item isn't raised again for 24 hours.
4. **Money** is in INR at cost price; values are shown in Indian format (₹1,23,456 / ₹5.21 Cr).

## 7. Sign-off

| Name | Area | Approved KPI formulas | Signature | Date |
|---|---|---|---|---|
| [Name] | Finance | ☐ | | |
| [Name] | Operations | ☐ | | |
| [Name] | Product / Manager | ☐ | | |
