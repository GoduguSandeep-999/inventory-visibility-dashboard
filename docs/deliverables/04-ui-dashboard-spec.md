# UI Wireframe and Dashboard Layout Specification

| | |
|---|---|
| **Document** | UI Wireframes & Dashboard Layout Spec (Deliverable 4 of 9) |
| **Author / Date** | [Intern Name] / [Date] |
| **Status** | Built. The screenshots below are the implemented screens and serve as the wireframes |
| **Version** | v1.5, 18 Dec 2026 (app 1.5.0: Backorders, Data sync, stale-data banner, Stockout rate card, custom date range, demand forecast. v1.4 added the Home page, menu groups, Transfers, Purchase orders, Reports, Import stock, Notifications, Activity log, region filter) |

---

## 1. Design principles and tokens

| Principle | How it is applied |
|---|---|
| Calm, data-first | Neutral slate page (`#F8FAFC`), white cards, one brand colour (deep blue `#1E3A8A`) |
| Colour carries meaning only | Green = healthy, amber = low, red = out of stock, purple = overstock; **always with an icon and a text label** |
| Clear hierarchy | Inter font; page title 24 px, section 18 px, body 14 px; numbers use tabular figures |
| Consistent spacing | 8 px spacing scale; cards with 12 px radius and a subtle shadow |
| Accessible | WCAG 2.2 AA: keyboard navigation, visible focus ring, labels on every control (axe: 0 violations) |

## 2. Navigation and global filter hierarchy

```
┌─────────────────┬──────────────────────────────────────────────────────────────────────────────┐
│ LOGO (→ Home)   │ Page title  [Data updated…] [🔍 Search] [📍 Location ▾] [🌐 Region ▾] [👤 ▾] │ ← top bar
│─────────────────│──────────────────────────────────────────────────────────────────────────────│
│ OVERVIEW        │                                                                              │
│  Home           │                                                                              │
│  Inventory      │                                                                              │
│  Alerts     468 │                         Page content (12-column grid)                        │
│  AI Insights    │                                                                              │
│ ACT             │                                                                              │
│  Transfers      │                                                                              │
│  Purchase orders│                                                                              │
│  Backorders     │                                                                              │
│  Reports        │                                                                              │
│ ADMIN*          │                                                                              │
│  Import stock   │                                                                              │
│  Notifications  │                                                                              │
│  Data sync      │                                                                              │
│  Activity log   │                                                                              │
│─────────────────│                                                                              │
│ Collapse        │                                                                              │
└─────────────────┴──────────────────────────────────────────────────────────────────────────────┘
  sidebar (collapsible; becomes a slide-in drawer on phones)   * Admin: Planner and Ops Head only
```

**Menu groups (v1.4).** The menu is defined once (`client/src/components/layout/navigation.ts`) and used by
the sidebar, the mobile drawer and the top-bar section title. Each role sees only what it may use; the API
enforces the same rule.

| Group | Items (route) | Visible to |
|---|---|---|
| **Overview** | Home (`/`) · Inventory (`/inventory`, includes product pages) · Alerts (`/alerts`, badge = open alerts in scope) · AI Insights (`/ai`) | Everyone |
| **Act** | Transfers (`/transfers`) · Purchase orders (`/purchase-orders`) · Backorders (`/backorders`, v1.5) · Reports (`/reports`) | Everyone (Store Managers see their own store; only Planner / Ops Head can approve transfers or fulfil backorders) |
| **Admin** | Import stock (`/import`) · Notifications (`/notifications`) · Data sync (`/sync`, v1.5) · Activity log (`/activity`) | Planner and Operations Head only |

**The logo always links to Home** ("Inventory Visibility, go to home"), on desktop and in the mobile top bar.
The former "Dashboard" menu item is now **Home**.

| Filter level | Where | Behaviour | Status |
|---|---|---|---|
| **Region** | Top bar (and in the mobile drawer), applies to Home, Inventory, KPIs, trends, transfers, purchase orders and analytics | "All regions" or North / South / East / West / Central; combined with Location it means "that location, if it is in the region". Hidden for Store Managers | ✅ v1.4 |
| **Location (warehouse / store)** | Top bar, applies to **every page** | "All locations" or one location; Store Managers are locked to their store (lock icon) | ✅ |
| **Category** | Inventory explorer | All / one of 6 categories | ✅ |
| **SKU** | Global search (top bar) and Inventory search | Name or SKU code, as you type | ✅ |
| **Status** | Inventory explorer, Alerts | Healthy / Low / Out of stock / Overstock | ✅ |
| **Date range** | Product page charts and Home value trend; KPI comparisons fixed at 30 days | Presets 30 / 60 / 90 days or **Custom** (From and To dates): up to 180 days back on Home, 90 on the product page. An invalid range is explained under the dates and not applied | ✅ v1.5 |

Filters on the Inventory and Alerts pages are stored in the **URL**, so a filtered view can be bookmarked or shared.
Clicking a chart on Home opens Inventory with the matching filters already set (category + status, or location).

## 3. Screen-by-screen layout

### 3.1 Login
![Login](../screenshots/login.png)
- Left: brand panel (desktop only). Right: email, password (show/hide), Sign in, and a "Demo accounts" box that fills the form.
- Errors appear in a red alert box ("Invalid email or password"); empty fields show inline messages.

### 3.2 Home (Executive Overview, replaces "Dashboard" in v1.4)
![Home](../screenshots/dashboard.png)

Home answers three questions in order: *how are we doing*, *what needs doing today*, *where is the problem*.

| Row | Content | Grid (desktop) |
|---|---|---|
| 1 | Header: date, greeting ("Good morning, Sandeep"), current scope (location / region), **data freshness** ("Data updated N min ago", amber when older than 24 h), **Refresh** | full width |
| 2 | 7 KPI cards: SKUs in stock · Total stock value · Low-stock · Out-of-stock · Overstock · Inventory turnover · **Stockout rate** (v1.5) | 3 per row (more on very wide screens) |
| 3 | **Needs action today**: *Suggested transfers* (→ Review all transfers), *Reorders to place* (→ Open purchase-order draft), *High-severity alerts* (→ Go to alerts) and, since v1.5, *Customers waiting* (open backorders, → Backorders), each with a count, its top lines and an empty state ("Nothing to move today", "Nothing to reorder today", "No urgent alerts", "No customer is waiting") | full width |
| 4 | Stock value trend with a **30 / 60 / 90-day or Custom** period picker (custom since v1.5) and an average line | 8 of 12 columns |
| 4 | Top 5 at-risk items (Copy reorder line, Details) | 4 of 12 |
| 5 | Stock health by category (click a colour → Inventory filtered by category + status) | 6 of 12 |
| 5 | Stock by location: top 10, **"Show all 18"** toggle, click a bar → Inventory for that location | 6 of 12 |
| 6 | **Stock ageing**: stock value by days of cover, days of inventory (DIO), cash tied up in slow stock | 7 of 12 |
| 6 | **Regions** summary: value, share and locations per region; click a region to filter the app | 5 of 12 |

With the demo data (Planner, all locations, 17 Dec 2026) Home shows ₹5.30 Cr of stock (the card reads
"₹5.3 Cr"), 308 suggested transfers, a ₹99,15,005 purchase-order draft over 12 suppliers, 158 open
high-severity alerts, days of inventory 19.9 and ₹73,26,131 (13.8 %) tied up in slow stock. The top
at-risk item is Potato Chips 100g at Delhi North Warehouse. Since v1.5 (18 Dec 2026): Stockout rate 5.3%
(120 of 2,253 stock lines) and 64 customers waiting (open backorders).

| Visual | Chart type | Why it fits the data |
|---|---|---|
| KPI cards | Big number + change vs last 30 days (arrow, sign, colour) | Answers "how are we doing and which way is it moving" in one glance. Counts show the absolute change (+12); money shows %; the Stockout rate shows the change in percentage points |
| Needs action today | Count tiles (four since v1.5) with short lists and one button each | Turns the numbers into the day's to-do list; each tile links to the page where the action happens |
| Stock value trend | Area/line chart, one series, dashed average line; 30/60/90-day or custom period | Change over time is best read as a continuous line; the average line shows whether today is high or low |
| Health by category | **100 % stacked** horizontal bars (4 status colours), clickable segments | Compares the *mix* of statuses across categories of similar size; a click goes straight to those items |
| Stock by location | **Horizontal** bars, coloured by warehouse/store, largest first; top 10 with "Show all 18" (1 bar for a Store Manager); clickable | Compares magnitudes across locations; horizontal so long names stay readable. Names longer than 20 characters are shortened with "…" (the tooltip shows the full name) |
| Stock ageing | Vertical bars of value per days-of-cover bucket (0–7, 8–30, 31–60, 61–90, over 90 days, no sales in 30 days) plus two figures (DIO, tied-up value) | Shows where cash is sitting idle; out-of-stock items are excluded |
| Regions | Ranked list with value bars and share | Five rows; a list reads faster than a chart and each row is a filter button |
| At-risk list | Ranked list (not a chart) | People need names and actions, not shapes |

### 3.3 Warehouse Detail View (Inventory explorer, filtered to a location)
![Inventory](../screenshots/inventory.png)
- Choose a warehouse in the top-bar Location switcher (or the Location filter). Every number on every page then reflects only that location.
- Filter bar: Search · Location · Category · Status · Clear (Region comes from the top bar). Result count and rows-per-page above the table.
- Table columns: Product (+ SKU) · Category · Location · On hand · Available · Reorder pt · Days of cover · Stock value · Status. Less important columns hide on smaller screens; the table scrolls inside its card on phones.
- **Export CSV** and **Export Excel** (v1.4) export all rows of the current filter, not just the visible page.

### 3.4 SKU Drill-Down (Product detail)
![Product](../screenshots/product.png)
- Header: product name, SKU, category, supplier, cost/price, "Back to inventory".
- 4 KPI cards: Available to sell · Days of cover · Suggested reorder · Stock value, plus a "How are these calculated?" explainer.
- Table: stock at each location that carries the product, with status badges (a store only appears if it stocks the product; a Store Manager opening a product their store doesn't stock sees "not found").
- *(v1.5)* An amber note when customer orders are waiting for this product ("N customer orders are waiting", → See backorders).
- **Two charts with a shared date axis** (period picker: 30/60/90 days or Custom, up to 90 days back): *Closing stock level* (line) and *Daily stock in and out* (paired bars). They are kept separate on purpose: one chart with two y-axes is easy to misread.
- **Demand forecast** (v1.5): the method in one line, then *Units sold and forecast*: units sold per day for the last 28 days (solid line) and the forecast for the next 28 days (dashed), with a marker at today and the total expected. One chart is right here: both series are units per day on one scale.
- **Suggested stock levels** (v1.5): table per location: next 28 days' forecast, reorder point and max stock (current, and the suggestion next to it when different). **Apply** (Planner / Ops Head) saves the suggestion and a toast shows before → after; it is disabled when there are no sales to forecast from or the levels already match. Store Managers see their location without Apply.
- Table: 25 most recent movements (date, type with icon, location, signed quantity, reference).

### 3.5 Alerts Center
![Alerts](../screenshots/alerts.png)
- Summary cards: Open · Acknowledged · High / Medium / Low severity.
- Status tabs (Active · Open · Acknowledged · Resolved · All) and severity chips, each with counts; alert-type dropdown.
- List **grouped by severity** (High first). Each row: type icon, product (link), severity and status badges, the numbers behind it ("7 available · reorder point 14"), age.
- Actions: **Acknowledge** (all roles); **Resolve** (Planner/OpsHead only, with a confirmation step). Managers see an explanation instead of the Resolve button.

### 3.6 AI Insights
![AI Insights](../screenshots/ai-insights.png)
- Permanent amber banner: "AI-generated content … review the numbers before acting."
- Left: Daily inventory summary (Refresh). Right: "Ask your inventory" chat with 5 example questions.
- Under every answer: "Based on N items" (expands to the exact data used, with product links), which assistant wrote it, and "AI-generated: review before acting".

### 3.7 Transfers (v1.4)
![Transfers](../screenshots/transfers.png)
- Summary strip: Suggested transfers · Units to move · Value at cost. Filters: Category, Search (product or SKU).
- Table: product, **from → to** (available and status at each end), quantity, value, and the **reason** in plain English, e.g. *"Lucknow Amausi Warehouse is out of stock (20/day); Mumbai Central Warehouse holds 2,314, 554 above max"*.
- **Approve transfer** (Planner / Ops Head) opens a confirm dialog where the quantity can be lowered; on success a toast shows the TRF- reference and every stock figure refreshes. Store Managers see the suggestions that involve their store, without the button.
- Empty state: "No transfers needed".

### 3.8 Purchase orders (v1.4)
![Purchase orders](../screenshots/purchase-orders.png)
- Header actions: **Download Excel** · **Download CSV** · **Print**. Totals strip: Suppliers · Order lines · Units to order · Value at cost. Category filter.
- One card per supplier (largest value first) with its lines: product, location, status, available, reorder point, quantity, value. Quantities already covered by a suggested transfer are left out.
- Empty state: "Nothing to order".

### 3.9 Reports (v1.4)
- A one-page **Stock report** for the current scope: key figures (SKUs tracked, stock value, low, out, overstock, turnover), top at-risk items, suggested transfers, purchase-order draft by supplier, stock ageing and slow movers.
- **Print / Save as PDF** uses print styles: menu, top bar and buttons are hidden, cards don't split across pages.

### 3.10 Import stock (v1.4, Planner / Ops Head)
- **Download template** (columns SKU, Location, OnHand, Reserved, ReorderPoint, MaxStock). Pick or drop a `.csv` or `.xlsx` file (up to 2 MB).
- **Preview** summary (Rows · Changes · New items · Unchanged · Errors) and a row table with a status for each row (update / new / unchanged / error with the reason) and a "Show rows" switch.
- **Apply N changes** appears only when there are 0 errors; **Start over** clears the file. Store Managers see a "not available for your role" message.

### 3.11 Notifications (v1.4, Planner / Ops Head)
- Channel status cards: **Email** (configured, recipients), **Chat webhook (Slack / Teams)**, **Minimum severity**. When nothing is configured: "messages are kept in the in-app Outbox".
- **Send test notification** button; a collapsible "How to set up email and chat messages" panel listing the settings.
- **History** list (channel, recipient, subject, status Sent / Failed / Logged, time), paginated. Empty state: "No notifications yet".

### 3.12 Activity log (v1.4, Planner / Ops Head)
- "Who did what, and when": time, person, role, action and a one-line summary (e.g. "Acknowledged: … (Out of stock)"). **Action** filter (All actions, sign-ins, alert actions, transfers, imports, exports, notifications); paginated.

### 3.13 Backorders (v1.5, Act)
- Summary strip: Open backorders · Units customers are waiting for · Sales value waiting (at selling price) · Fulfilled in the last 30 days. Follows the top-bar location and region.
- **Show** switch: Open (default) · Fulfilled · All. Table: order (customer reference), product, quantity, **Available now** at that location, ordered date and how long it has waited, status. Open orders first, oldest first.
- **Fulfil** (Planner / Ops Head) is active only when available stock covers the order ("Not enough stock yet" otherwise); a toast confirms it. Store Managers see their location's orders without the button.
- Note: orders are also fulfilled automatically, oldest first, once new stock covers them. Empty state: "No customer is waiting".
- Demo data (Planner, all locations): 64 open orders, 1,009 units, ₹10.1 L waiting; 25 fulfilled.

### 3.14 Data sync (v1.5, Admin, Planner / Ops Head)
- Header action **Sync now** (disabled while the sync is switched off, with the reason as a tooltip).
- Status tiles: **Source** (Switched off / Simulated ERP feed / ERP over HTTPS, with the schedule) · **Last successful sync** (amber when stale) · **Stale-data warning after** N minutes.
- **Run history**, newest first: run, started, result (Succeeded / Running / Failed with the error), Read, Loaded, Already loaded, Rejected, Took. Empty state: "No sync has run yet".
- **Rejected rows**: the reason and, expandable, the row exactly as the source sent it, paginated. Empty state: "No rejected rows".
- Store Managers: not in the menu; by URL, "not available for your role".

### 3.15 Mobile
![Mobile dashboard](../screenshots/mobile-dashboard.png) ![Mobile menu](../screenshots/mobile-menu.png)
- Single column; sidebar becomes a drawer (focus-trapped, closes with Escape); no sideways page scrolling down to 375 px wide.

## 4. Interactive states

| State | Design | Where | Status |
|---|---|---|---|
| **Loading** | Grey skeleton blocks shaped like the final content (no layout jump); pulse disabled when "reduce motion" is on | Every card, chart, table, list; whole page while its code downloads | ✅ |
| **Empty** | Icon + title + helpful next step, e.g. "No items match your filters. Clear filters"; "All clear: no stock problems need attention" | Tables, charts, alerts, AI | ✅ |
| **Error** | "Something went wrong" + reason + **Try again** button; a crashing page shows "Reload page" instead of a blank screen | Every data area; page-level error boundary | ✅ |
| **Updating** | Previous data stays visible with "updating…" while new data loads | Inventory table, product charts | ✅ |
| **Freshness** | "Data updated N min ago" (time of the last stock movement or import) on Home and in the top bar; turns **amber with a warning icon when older than 24 h** | Home, top bar | ✅ v1.4 |
| **Stale-data warning banner** | Amber banner at the top of the page: "Data last synced *date, time* (45 min ago). Numbers may be out of date." (or "The data sync hasn't completed yet") when the sync is on and its last success is older than `SYNC_STALE_AFTER_MINUTES` (default 30). Planners and the Ops Head also get a **Check the data sync** link; hidden while the sync is off or up to date | All pages | ✅ v1.5 (checked in the browser with a 2-minute threshold) |
| **Threshold badges** | Status badges (icon + label + colour); severity badges High / Medium / Low; KPI change coloured green/red by whether up is good or bad | Tables, alerts, KPI cards | ✅ |
| **Toasts** | Toasts bottom-right (success / error / info), announced to screen readers | Actions such as resolve, export, copy, approve transfer, apply import, fulfil backorder, apply forecast, sync now | ✅ |
| **Confirm step** | Dialog before an action that changes stock or closes an alert (Approve transfer with editable quantity; Resolve) | Transfers, Alerts | ✅ |
| **Role-limited page** | Admin items hidden from Store Managers; opening one by URL shows "not available for your role" (the API also returns 403) | Import, Notifications, Data sync, Activity log | ✅ v1.4 (Data sync v1.5) |
| **Invalid date range** | Message under the From / To dates ("The start date must be on or before the end date.", "The end date can't be in the future.", "The start date can be at most N days back"); the chart keeps the last valid period | Home value trend, product charts | ✅ v1.5 |
| **Session expired** | Return to login with "Your session has expired" | Any page | ✅ |
