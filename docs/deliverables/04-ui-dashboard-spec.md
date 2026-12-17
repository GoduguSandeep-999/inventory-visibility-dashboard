# UI Wireframe and Dashboard Layout Specification

| | |
|---|---|
| **Document** | UI Wireframes & Dashboard Layout Spec (Deliverable 4 of 9) |
| **Author / Date** | [Intern Name] / [Date] |
| **Status** | Built. The screenshots below are the implemented screens and serve as the wireframes |
| **Version** | v1.4, 17 Dec 2026 (app 1.4.0: Home page, menu groups, Transfers, Purchase orders, Reports, Import stock, Notifications, Activity log, region filter) |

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
│  Reports        │                                                                              │
│ ADMIN*          │                                                                              │
│  Import stock   │                                                                              │
│  Notifications  │                                                                              │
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
| **Act** | Transfers (`/transfers`) · Purchase orders (`/purchase-orders`) · Reports (`/reports`) | Everyone (Store Managers see their own store; only Planner / Ops Head can approve transfers) |
| **Admin** | Import stock (`/import`) · Notifications (`/notifications`) · Activity log (`/activity`) | Planner and Operations Head only |

**The logo always links to Home** ("Inventory Visibility, go to home"), on desktop and in the mobile top bar.
The former "Dashboard" menu item is now **Home**.

| Filter level | Where | Behaviour | Status |
|---|---|---|---|
| **Region** | Top bar (and in the mobile drawer), applies to Home, Inventory, KPIs, trends, transfers, purchase orders and analytics | "All regions" or North / South / East / West / Central; combined with Location it means "that location, if it is in the region". Hidden for Store Managers | ✅ v1.4 |
| **Location (warehouse / store)** | Top bar, applies to **every page** | "All locations" or one location; Store Managers are locked to their store (lock icon) | ✅ |
| **Category** | Inventory explorer | All / one of 6 categories | ✅ |
| **SKU** | Global search (top bar) and Inventory search | Name or SKU code, as you type | ✅ |
| **Status** | Inventory explorer, Alerts | Healthy / Low / Out of stock / Overstock | ✅ |
| **Date range** | Product page and Home value trend (30 / 60 / 90 days); KPI comparisons fixed at 30 days | Fixed windows | 🟡 Custom range is Phase 2 |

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
| 2 | 6 KPI cards: SKUs in stock · Total stock value · Low-stock · Out-of-stock · Overstock · Inventory turnover | 3 per row (6 on very wide screens) |
| 3 | **Needs action today**: three tiles: *Suggested transfers* (→ Review all transfers), *Reorders to place* (→ Open purchase-order draft), *High-severity alerts* (→ Go to alerts), each with a count, its top lines and an empty state ("Nothing to move today", "Nothing to reorder today", "No urgent alerts") | full width |
| 4 | Stock value trend with a **30 / 60 / 90-day** switch and an average line | 8 of 12 columns |
| 4 | Top 5 at-risk items (Copy reorder line, Details) | 4 of 12 |
| 5 | Stock health by category (click a colour → Inventory filtered by category + status) | 6 of 12 |
| 5 | Stock by location: top 10, **"Show all 18"** toggle, click a bar → Inventory for that location | 6 of 12 |
| 6 | **Stock ageing**: stock value by days of cover, days of inventory (DIO), cash tied up in slow stock | 7 of 12 |
| 6 | **Regions** summary: value, share and locations per region; click a region to filter the app | 5 of 12 |

With the demo data (Planner, all locations, 17 Dec 2026) Home shows ₹5.30 Cr of stock (the card reads
"₹5.3 Cr"), 308 suggested transfers, a ₹99,15,005 purchase-order draft over 12 suppliers, 158 open
high-severity alerts, days of inventory 19.9 and ₹73,26,131 (13.8 %) tied up in slow stock. The top
at-risk item is Potato Chips 100g at Delhi North Warehouse.

| Visual | Chart type | Why it fits the data |
|---|---|---|
| KPI cards | Big number + change vs last 30 days (arrow, sign, colour) | Answers "how are we doing and which way is it moving" in one glance. Counts show the absolute change (+12); money shows % |
| Needs action today | Three count tiles with short lists and one button each | Turns the numbers into the day's to-do list; each tile links to the page where the action happens |
| Stock value trend | Area/line chart, one series, dashed average line; 30/60/90-day switch | Change over time is best read as a continuous line; the average line shows whether today is high or low |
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
- **Two charts with a shared date axis** (30/60/90-day toggle): *Closing stock level* (line) and *Daily stock in and out* (paired bars). They are kept separate on purpose: one chart with two y-axes is easy to misread.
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

### 3.13 Mobile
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
| **Stale-data warning banner** | Amber banner: "Data last synced at 09:15 (45 min ago). Numbers may be out of date." when the last source sync is > 30 min old | All pages | ⏭ Phase 2 (needs the ERP/WMS sync log, see `03` §3.2); v1.4 shows the amber freshness pill instead |
| **Threshold badges** | Status badges (icon + label + colour); severity badges High / Medium / Low; KPI change coloured green/red by whether up is good or bad | Tables, alerts, KPI cards | ✅ |
| **Toasts** | Toasts bottom-right (success / error / info), announced to screen readers | Actions such as resolve, export, copy, approve transfer, apply import | ✅ |
| **Confirm step** | Dialog before an action that changes stock or closes an alert (Approve transfer with editable quantity; Resolve) | Transfers, Alerts | ✅ |
| **Role-limited page** | Admin items hidden from Store Managers; opening one by URL shows "not available for your role" (the API also returns 403) | Import, Notifications, Activity log | ✅ v1.4 |
| **Session expired** | Return to login with "Your session has expired" | Any page | ✅ |
