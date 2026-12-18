# Software Requirements Specification (SRS) and KPI Dictionary

| | |
|---|---|
| **Document** | SRS / BRD and KPI Dictionary (Deliverable 2 of 9) |
| **System** | Inventory Visibility Dashboard |
| **Author** | [Intern Name] |
| **Version / Date** | 1.4 / 17 Dec 2026 (requirements added in v1.4 are marked *v1.4*) |
| **Reviewers** | Product: [Name] · Finance: [Name] · Operations: [Name] |

Each requirement has a **status**: ✅ implemented · 🟡 partly implemented · ⏭ Phase 2 (agreed out of scope, see the Charter).

---

## 1. User personas

| Persona | Goals | Pain today | Key screens |
|---|---|---|---|
| **Inventory Planner** (e.g. Sandeep) | Keep every location in stock without over-ordering | Finds shortages too late; compiles reports by hand | Home ("Needs action today"), Inventory explorer, Product detail, Transfers, Purchase orders, Import stock, Alerts, AI Insights |
| **Store Manager**: one per location, 18 in all (e.g. Naruto, Bengaluru; Kakashi, Mumbai Central Warehouse) | Know what their own store is about to run out of | Can't see own stock status at a glance | Home (own store), Alerts (acknowledge), Transfers (suggestions for own store) |
| **Operations Head** (e.g. Hinata) | See overall health, trends and cash tied up in stock | No single, trusted set of numbers | Home (KPIs, stock ageing, regions), Reports, Activity log, AI daily summary |

## 2. Role-Based Access Control (RBAC) matrix

| Capability | Inventory Planner | Store Manager | Operations Head |
|---|---|---|---|
| Sign in | ✅ | ✅ | ✅ |
| See locations | All | **Own location only** | All |
| Switch location filter | ✅ | ❌ (locked) | ✅ |
| Region filter (*v1.4*) | ✅ | ❌ (hidden) | ✅ |
| Home KPIs and charts | All / chosen location or region | Own location | All / chosen location or region |
| Inventory explorer, search, filters | ✅ | Own location | ✅ |
| CSV / Excel export | ✅ | Own location rows only | ✅ |
| Product detail | ✅ | Own location's stock only (404 for a product their store doesn't stock) | ✅ |
| View alerts | ✅ | Own location | ✅ |
| Acknowledge alert | ✅ | ✅ (own location) | ✅ |
| **Resolve alert** | ✅ | ❌ | ✅ |
| AI summary and questions | All / chosen location | Own location data only | All / chosen location |
| See transfer suggestions (*v1.4*) | ✅ | Only moves to or from own store | ✅ |
| **Approve a transfer** (*v1.4*) | ✅ | ❌ | ✅ |
| Purchase-order draft, Reports (*v1.4*) | ✅ | Own location | ✅ |
| **Import stock** (*v1.4*) | ✅ | ❌ (not in menu) | ✅ |
| **Notifications, Activity log** (*v1.4*) | ✅ | ❌ (not in menu) | ✅ |

Enforcement: every rule is checked **on the server** for every request (`resolveLocationScope`,
`canResolveAlerts`, and since v1.4 the "may act" check for transfers, import, notifications and the
activity log); the UI only hides what a role cannot do. A Manager requesting another location, or
calling an action reserved for Planner / Ops Head, receives `403 FORBIDDEN`. The menu is grouped
Overview / Act / Admin, and Store Managers don't see the Admin group or the region filter.

## 3. Functional requirements

The same requirements written as user stories, with acceptance criteria and the tests that check
them: [02a-user-stories.md](02a-user-stories.md).

| ID | Requirement | Status | Notes |
|---|---|---|---|
| FR-01 | Users sign in with email and password; sessions expire (default 8 h); users can sign out | ✅ | JWT in an httpOnly, SameSite=Strict cookie (`ivd_token`) since v1.4; bcrypt-hashed passwords; `POST /api/auth/logout` |
| FR-02 | **Multi-location stock tracking**: on hand, reserved, available per product per location | ✅ | 18 locations (5 warehouses, 13 stores) and 180 products: warehouses stock every product, each store its own range, giving 2,253 stock lines |
| FR-03 | Stock status per item: Healthy, Low, Out of stock, Overstock (rules in §6) | ✅ | Calculated, never stored |
| FR-04 | Home page with 6 KPI cards, each with change vs previous 30 days | ✅ | The Dashboard became the Home page in v1.4 |
| FR-05 | Charts: stock value trend, health by category, stock by location | ✅ | v1.4: 30 / 60 / 90-day switch with an average line; clicking a category segment or location bar opens those items |
| FR-06 | Top 5 at-risk items with quick actions | ✅ | Copy reorder line, open details |
| FR-07 | **SKU search** by name or SKU code | ✅ | Global search bar and inventory search |
| FR-08 | Filter by location, category, status; sort; paginate | ✅ | Filters kept in the URL |
| FR-09 | Product drill-down: stock per location, days of cover, suggested reorder quantity, movement history | ✅ | |
| FR-10 | **Low-stock / out-of-stock / overstock alerts** generated automatically | ✅ | Every 5 minutes and at start-up |
| FR-11 | Acknowledge and resolve alerts, with role rules (FR-RBAC) | ✅ | Resolve is final; 24 h cooldown before re-raising |
| FR-12 | **CSV and Excel export** of the current filtered view | ✅ | Formula-injection safe; Excel (.xlsx) added in v1.4 |
| FR-13 | **PDF export** | ✅ | v1.4: Reports page, Print / Save as PDF from the browser (see FR-23) |
| FR-14 | **Backorder tracking** | ⏭ | Needs order data the system does not hold |
| FR-15 | AI daily summary in plain English | ✅ | |
| FR-16 | AI Q&A ("Ask your inventory") answering only from system data, showing the data used | ✅ | |
| FR-17 | AI output carries a visible "review before acting" label | ✅ | |
| FR-18 | Region filter (Region → Warehouse → Category → SKU) | ✅ | v1.4: North / South / East / West / Central on Home, Inventory, KPIs, trends, transfers, purchase orders and analytics; combines with the location filter |
| FR-19 | Custom date-range filter | 🟡 | Fixed 30/60/90-day windows (value trend `days` 7–180 in the API) |

**Added in v1.4 (15 Dec 2026): from seeing problems to acting on them**

| ID | Requirement | Status | Notes |
|---|---|---|---|
| FR-20 | **Home page** at `/`: greeting and data freshness ("Data updated N min ago", amber when older than 24 h), KPI cards, "Needs action today" panel (suggested transfers, reorders to place, high-severity alerts), charts, stock ageing, regions summary; the logo always returns to Home | ✅ | Replaces the Dashboard |
| FR-21 | **Transfer suggestions**: propose moves from a location with surplus to one that is out of stock or low, with a plain-English reason; Planner / Ops Head approve with an editable quantity | ✅ | One suggestion per receiver; donors with overstock first; quantity tops the receiver up to its reorder point plus 14 days of sales, in multiples of 5. Approval writes two Transfer movements (TRF- reference), updates stock and alerts, records the activity, in one transaction |
| FR-22 | **Purchase-order drafts** grouped by supplier for items at or below reorder point, minus what suggested transfers already cover; download Excel / CSV; print | ✅ | Draft only: nothing is sent to suppliers |
| FR-23 | **Reports**: one-page stock report for the current scope; Print / Save as PDF | ✅ | |
| FR-24 | **Import stock** from CSV or Excel (max 2 MB, template provided): preview every row (update / new / unchanged / error with message); apply only with 0 errors | ✅ | Planner, Ops Head. All-or-nothing; each change is an Adjustment movement (IMP- reference); alerts re-synced |
| FR-25 | **Notifications**: new alerts at or above the minimum severity (default High) sent as one digest by email (SMTP) or chat webhook, else kept in an in-app outbox; page shows channel status, a test button and history | ✅ | Email and webhook optional; a failed send never stops the alert job. WhatsApp itself not built |
| FR-26 | **Activity log**: record and list who did what and when (sign-ins, alert acknowledge/resolve, transfers, imports, exports, notifications) | ✅ | `AuditLog` table; Planner, Ops Head |
| FR-27 | **Stock ageing**: value by days-of-cover bucket, days of inventory (DIO) and value tied up in slow stock, with the top slow movers | ✅ | KPI definitions in §5 |
| FR-28 | **Regions summary**: value, share and stock health per region; click to filter the app | ✅ | |

## 4. Non-functional requirements

| ID | Category | Requirement | Status | Measured / how |
|---|---|---|---|---|
| NFR-01 | Data freshness | Pages show current data on load; Home has a manual Refresh; "Data updated N min ago" shown (amber when older than 24 h) | ✅ | Client cache 30 s; alerts re-evaluated every 5 min; `GET /api/status/freshness` (last movement or import) |
| NFR-02 | Data refresh SLA (source systems) | Source data synced at least every [15] min | ⏭ | No external source in this phase |
| NFR-03 | Performance: first load | Login screen loads quickly on a normal connection | ✅ | Main bundle 86 kB compressed (pages load on demand) |
| NFR-04 | Performance: API | Inventory list < 200 ms; dashboard KPIs < 1.5 s (local) | ✅ | Measured 17 Dec 2026 on v1.4 data (median of 7): inventory list 85 ms, KPIs 0.22 s |
| NFR-05 | Security: authentication | Hashed passwords; signed, expiring tokens; generic login errors; token not readable by page scripts | ✅ | bcrypt; JWT HS256; v1.4: httpOnly, SameSite=Strict cookie (8 h), token no longer stored in the browser; Bearer header still accepted for API clients |
| NFR-06 | Security: authorisation | Role and location checks on every request | ✅ | API tests cover forbidden cases |
| NFR-07 | Security: input | All input validated; consistent error format | ✅ | Zod; `{ error: { code, message } }` |
| NFR-08 | Security: AI cost/abuse | Per-user AI rate limit | ✅ | 20 requests / minute (configurable) |
| NFR-09 | **Audit logging** | Record who acknowledged/resolved which alert, and when | ✅ | v1.4: append-only `AuditLog` table (user, role, action, summary, time) for sign-ins, alert actions, transfers, imports, exports and notifications; Activity log page |
| NFR-10 | Accessibility | WCAG 2.2 AA | ✅ | axe: 0 violations on every page; part of `npm test` |
| NFR-11 | Responsiveness | Usable on desktop, tablet and phone | ✅ | Checked at 1440, 1100, 768, 375 px |
| NFR-12 | Reliability: AI | App works with no AI key; LLM failure falls back to the offline assistant | ✅ | Tested |
| NFR-13 | Maintainability | Typed code, tests, documentation | ✅ | 316 automated tests (222 server, 94 client); strict TypeScript |

## 5. KPI Dictionary

Data sources (database tables/fields) are described in the Data Dictionary (`03`).
"Period" = the last 30 days unless stated. **All thresholds are proposals for Finance/Operations to confirm.**

| KPI | Business formula | Data source fields | Refresh | Alert threshold (proposed) | Status |
|---|---|---|---|---|---|
| **Total Stock Value** | Σ (quantityOnHand × unitCost) | `InventoryItem.quantityOnHand`, `Product.unitCost` | On page load / Refresh | Review if change > ±20% vs last period | ✅ Home |
| **SKUs in Stock** | Count of distinct products with quantityOnHand > 0 | `InventoryItem.productId`, `quantityOnHand` | On load | Review if any SKU drops to 0 at all locations | ✅ Home |
| **Available Stock** | quantityOnHand − quantityReserved (never below 0) | `quantityOnHand`, `quantityReserved` | On load | — | ✅ All pages |
| **Low-stock Items** | Count of items where 0 < available ≤ reorderPoint | `reorderPoint` + available | On load; alerts every 5 min | Severity High if available ≤ ½ reorderPoint, else Medium | ✅ |
| **Out-of-stock Items** | Count of items where available = 0 | available | On load; alerts every 5 min | Always High severity | ✅ |
| **Overstock Items** | Count of items where quantityOnHand > maxStock | `quantityOnHand`, `maxStock` | On load; alerts every 5 min | Medium if > 1.5 × maxStock, else Low | ✅ |
| **Inventory Turnover** (annualised) | (Cost of goods sold in period ÷ average daily stock value in period) × 365 ÷ 30. COGS = Σ units sold × unitCost | `StockMovement` (type Outbound), `Product.unitCost`, daily stock value | On load | Investigate if < 8× / year | ✅ Home (now 17.1× / year) |
| **Days of Inventory (DIO)** (*v1.4*) | Total stock value ÷ average daily cost of goods sold over the last 30 days (COGS = Σ units sold × unitCost). Tells how many days the current stock would last at the recent selling rate | `InventoryItem.quantityOnHand`, `Product.unitCost`, `StockMovement` (Outbound, 30 days) | On load | Investigate if > 45 days | ✅ Home → Stock ageing (now 19.9 days) |
| **Days of Cover** (per item) | available ÷ average daily units sold (last 30 days); "no recent sales" if nothing sold | `StockMovement` (Outbound), available | On load | ≤ 7 days = at risk | ✅ Inventory, Product, AI |
| **Suggested Reorder Qty** (per item) | If available ≤ reorderPoint: (maxStock − available) rounded down to packs of 5 (minimum 5); else 0 | `reorderPoint`, `maxStock`, available | On load | — | ✅ Inventory, Product |
| **Stockout Rate** | Out-of-stock items ÷ all inventory items × 100 | Status counts | On load | Investigate if > 3% | 🟡 Derivable (now 120 ÷ 2,253 = 5.3%); not shown as a card |
| **Inventory Accuracy** | Items where system quantity = physically counted quantity ÷ items counted × 100 | Requires cycle-count records | — | Target ≥ 98% | ⏭ No physical-count data in this phase |
| **Stock ageing (by days of cover)** (*v1.4*) | Stock value of in-stock items grouped by days of cover: 0–7, 8–30, 31–60, 61–90, over 90 days, and "no sales in 30 days" (out-of-stock items excluded) | Days of cover, `quantityOnHand`, `unitCost` | On load | Review items over 90 days | ✅ Home → Stock ageing |
| **Value tied up in slow stock** (*v1.4*) | Σ (quantityOnHand × unitCost) for items with more than 90 days of cover **or** no sales in the last 30 days; also shown as % of total stock value | Days of cover, `StockMovement` (Outbound, 30 days), `quantityOnHand`, `unitCost` | On load | Review the top slow movers | ✅ Home → Stock ageing (now ₹73,26,131, 13.8% of stock value) |

**Worked example (Days of Cover):** Sugar 1kg (GRO-007), stocked at 14 of 18 locations (5 warehouses,
9 stores), all locations together: 5,990 available ÷ 313.0 units sold per day = **19.1 days**. Suggested
reorder 2,620 units = the sum of each location at or below its reorder point. The overall figure hides a
problem: Sugar is **out of stock at Lucknow Amausi Warehouse** (0 available, ~19.6 sold a day, reorder point
264, suggested order 1,055), while **Mumbai Central Warehouse is overstocked** (2,314 on hand vs max 1,760,
554 above max, ~32.7 sold a day, 70.5 days of cover). That is why days of cover is also shown per
location. Since v1.4 the Transfers page suggests moving **535 units from Mumbai Central Warehouse to Lucknow
Amausi Warehouse**, and the purchase-order draft then orders only the remaining **520** for Lucknow instead
of 1,055.

## 6. Business rules

1. **Status priority:** Out of stock → Low → Overstock → Healthy (the first rule that matches wins).
2. **Alerts:** at most one active alert per item. A problem that changes type (Low → Out of stock) closes the old alert and opens a new one; a cleared problem is resolved automatically.
3. **Cooldown:** after a person resolves an alert, the same problem on that item isn't raised again for 24 hours.
4. **Money** is in INR at cost price; values are shown in Indian format (₹1,23,456 / ₹5.30 Cr).
5. **Transfers before purchases** (*v1.4*): a receiver is an item that is out of stock or low; it needs enough to reach its reorder point plus 14 days of its average daily sales, capped at max stock. A donor is another location stocking the product with available stock above its own reorder point plus 14 days of sales; overstocked donors first, then the largest surplus. Quantities are multiples of 5 (minimum 5); one suggestion per receiver. A transfer can never exceed the donor's available stock.
6. **Purchase-order draft** (*v1.4*): suggested reorder quantity per item minus what a suggested transfer already covers; a fully covered item is left out.
7. **Import** (*v1.4*): on hand is required (whole number ≥ 0); reserved is optional (0 to on hand); reorder point and max stock are required for a product not yet stocked at that location. Any error blocks the whole file.

## 7. Sign-off

| Name | Area | Approved KPI formulas | Signature | Date |
|---|---|---|---|---|
| [Name] | Finance | ☐ | | |
| [Name] | Operations | ☐ | | |
| [Name] | Product / Manager | ☐ | | |
