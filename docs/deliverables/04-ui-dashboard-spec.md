# UI Wireframe and Dashboard Layout Specification

| | |
|---|---|
| **Document** | UI Wireframes & Dashboard Layout Spec (Deliverable 4 of 9) |
| **Author / Date** | [Intern Name] / [Date] |
| **Status** | Built. The screenshots below are the implemented screens and serve as the wireframes |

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
┌───────────┬─────────────────────────────────────────────────────────────────────────┐
│  LOGO     │  Page title        [🔍 Search products or SKUs]  [📍 Location ▾]  [👤 ▾]  │  ← top bar
│───────────│─────────────────────────────────────────────────────────────────────────│
│ Dashboard │                                                                         │
│ Inventory │                      Page content (12-column grid)                      │
│ Alerts474 │                                                                         │
│ AI        │                                                                         │
│───────────│                                                                         │
│ Collapse  │                                                                         │
└───────────┴─────────────────────────────────────────────────────────────────────────┘
  sidebar (collapsible; becomes a slide-in drawer on phones)
```

| Filter level | Where | Behaviour | Status |
|---|---|---|---|
| **Region** | — | Stored on each location | ⏭ Phase 2 (add above Location) |
| **Location (warehouse / store)** | Top bar, applies to **every page** | "All locations" or one location; Store Managers are locked to their store (lock icon) | ✅ |
| **Category** | Inventory explorer | All / one of 6 categories | ✅ |
| **SKU** | Global search (top bar) and Inventory search | Name or SKU code, as you type | ✅ |
| **Status** | Inventory explorer, Alerts | Healthy / Low / Out of stock / Overstock | ✅ |
| **Date range** | Product page (30/60/90 days); dashboard fixed at 90 days / 30-day comparisons | Fixed windows | 🟡 Custom range is Phase 2 |

Filters on the Inventory and Alerts pages are stored in the **URL**, so a filtered view can be bookmarked or shared.

## 3. Screen-by-screen layout

### 3.1 Login
![Login](../screenshots/login.png)
- Left: brand panel (desktop only). Right: email, password (show/hide), Sign in, and a "Demo accounts" box that fills the form.
- Errors appear in a red alert box ("Invalid email or password"); empty fields show inline messages.

### 3.2 Executive Overview (Dashboard)
![Dashboard](../screenshots/dashboard.png)

| Row | Content | Grid (desktop) |
|---|---|---|
| 1 | 6 KPI cards: SKUs in stock · Total stock value · Low-stock · Out-of-stock · Overstock · Inventory turnover | 3 per row (6 on very wide screens) |
| 2 | Stock value trend (90 days) | 8 of 12 columns |
| 2 | Top 5 at-risk items (Copy reorder line, Details) | 4 of 12 |
| 3 | Stock health by category | 6 of 12 |
| 3 | Stock by location | 6 of 12 |

| Visual | Chart type | Why it fits the data |
|---|---|---|
| KPI cards | Big number + change vs last 30 days (arrow, sign, colour) | Answers "how are we doing and which way is it moving" in one glance. Counts show the absolute change (+12); money shows % |
| Stock value trend | Area/line chart, one series | Change over time is best read as a continuous line; the shaded area emphasises volume |
| Health by category | **Stacked** vertical bars (4 status colours) | Shows both the total per category and its mix of statuses; categories with the most problems stand out |
| Stock by location | **Horizontal** bars, coloured by warehouse/store; one bar per location (18 for a Planner, 1 for a Store Manager), largest first | Compares magnitudes across locations; horizontal so long names stay readable. The chart grows taller with the number of locations, every label is shown, and names longer than 20 characters are shortened with "…" (the tooltip shows the full name) |
| At-risk list | Ranked list (not a chart) | People need names and actions, not shapes |

### 3.3 Warehouse Detail View (Inventory explorer, filtered to a location)
![Inventory](../screenshots/inventory.png)
- Choose a warehouse in the top-bar Location switcher (or the Location filter). Every number on every page then reflects only that location.
- Filter bar: Search · Location · Category · Status · Clear. Result count and rows-per-page above the table.
- Table columns: Product (+ SKU) · Category · Location · On hand · Available · Reorder pt · Days of cover · Stock value · Status. Less important columns hide on smaller screens; the table scrolls inside its card on phones.
- **Export CSV** exports all rows of the current filter, not just the visible page.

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

### 3.7 Mobile
![Mobile dashboard](../screenshots/mobile-dashboard.png) ![Mobile menu](../screenshots/mobile-menu.png)
- Single column; sidebar becomes a drawer (focus-trapped, closes with Escape); no sideways page scrolling down to 375 px wide.

## 4. Interactive states

| State | Design | Where | Status |
|---|---|---|---|
| **Loading** | Grey skeleton blocks shaped like the final content (no layout jump); pulse disabled when "reduce motion" is on | Every card, chart, table, list; whole page while its code downloads | ✅ |
| **Empty** | Icon + title + helpful next step, e.g. "No items match your filters. Clear filters"; "All clear: no stock problems need attention" | Tables, charts, alerts, AI | ✅ |
| **Error** | "Something went wrong" + reason + **Try again** button; a crashing page shows "Reload page" instead of a blank screen | Every data area; page-level error boundary | ✅ |
| **Updating** | Previous data stays visible with "updating…" while new data loads | Inventory table, product charts | ✅ |
| **Freshness** | "Updated just now / 5 min ago" under the dashboard title | Dashboard | ✅ |
| **Stale-data warning banner** | Amber banner: "Data last synced at 09:15 (45 min ago). Numbers may be out of date." when the last source sync is > 30 min old | All pages | ⏭ Phase 2 (needs the ERP/WMS sync log, see `03` §3.2) |
| **Threshold badges** | Status badges (icon + label + colour); severity badges High / Medium / Low; KPI change coloured green/red by whether up is good or bad | Tables, alerts, KPI cards | ✅ |
| **Notifications** | Toasts bottom-right (success / error / info), announced to screen readers | Actions such as resolve, export, copy | ✅ |
| **Session expired** | Return to login with "Your session has expired" | Any page | ✅ |
