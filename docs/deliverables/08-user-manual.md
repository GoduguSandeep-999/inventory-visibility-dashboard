# Inventory Visibility Dashboard: User Manual (SOP)

| | |
|---|---|
| **Document** | End-User Manual / Standard Operating Procedure (Deliverable 8 of 9) |
| **For** | Inventory planners, store managers, operations and finance staff |
| **Version / Date** | 1.5 / 18 Dec 2026 (app 1.5.0) |

This guide shows you how to sign in, find stock, read the numbers, see what needs doing today, act on
alerts, move stock between locations, prepare purchase orders, look after customers waiting for stock
(backorders), set stock levels from the demand forecast, print reports, import stock counts, check the data
sync from the ERP, set up alert messages, check the activity log and use the AI assistant. No technical
knowledge is needed.

---

## 1. Getting started

### 1.1 Open the dashboard and sign in
1. Open your web browser and go to **[dashboard address, e.g. http://inventory.company.local]**.
2. Enter your **work email** and **password**, then click **Sign in**.
   - Capital letters in the email don't matter. The password must match exactly.
   - To check what you typed, click the **eye icon** in the password box.
3. If you see **"Invalid email or password"**, check both and try again. If you've forgotten your password, contact **[support contact]**.

> [Insert Screenshot: the sign-in page, with the email box, password box and Sign in button highlighted. File: docs/screenshots/login.png]

Your session lasts **8 hours**. After that you'll be asked to sign in again. Your sign-in is kept in a
secure cookie, not in the page: always use **Sign out** (your name, top right) on a shared computer.

### 1.2 What you can see (your role)

| Your role | You can see | You can do |
|---|---|---|
| **Inventory Planner** | All warehouses and stores; region filter | Everything: resolve alerts, **approve transfers**, **fulfil backorders**, **apply suggested stock levels**, purchase orders, reports, **Admin** pages (Import stock, Notifications, Data sync, Activity log) |
| **Store Manager** (every warehouse and store has its own) | **Your own location only** | View, export (CSV / Excel), acknowledge alerts (not resolve); see transfer suggestions, backorders and the demand forecast for your store (not approve, fulfil or apply); purchase orders and reports for your store. No Admin pages, no region filter |
| **Operations Head** | All warehouses and stores; region filter | Same as the Inventory Planner |

### 1.3 Finding your way around

> [Insert Screenshot: Home with callouts: (1) logo, (2) menu groups on the left, (3) search box, (4) location and region selectors, (5) "Data updated" note, (6) your name/sign-out menu. File: docs/screenshots/dashboard.png]

| Area | What it's for |
|---|---|
| **Logo (top left)** | Click it from any page to go back to **Home**. |
| **Menu (left)** | Three groups. **Overview:** Home · Inventory · Alerts (red number = open alerts) · AI Insights. **Act:** Transfers · Purchase orders · Backorders · Reports. **Admin** (Planners and Operations Head only): Import stock · Notifications · Data sync · Activity log. Click **Collapse** to make it smaller. On a phone, tap **☰** to open it. |
| **Search box (top)** | Type a product name or SKU code and press Enter to jump to matching stock. |
| **Location selector (top)** | Choose **All locations** or one warehouse/store. **Every page then shows only that location.** Store managers see their store name with a 🔒 lock. |
| **Region selector (top)** | Choose **All regions** or North / South / East / West / Central to see only the locations in that region (Home, Inventory, Transfers, Purchase orders, Reports). Not shown to store managers. |
| **Data updated … ago** | When stock last changed (a sale, delivery, transfer or import). It turns **amber** if nothing has been updated for more than 24 hours. |
| **Your name (top right)** | Shows your role; **Sign out** is here. |
| **Amber banner at the top of the page** | "Data last synced … Numbers may be out of date." The stock figures come from the company ERP / warehouse system, and the last update from it is more than 30 minutes old (the time can be changed by IT). You can keep working, but **double-check urgent decisions**. Planners and the Operations Head can click **Check the data sync** (§3.14). You only see this banner when the data sync is switched on. |

## 2. Understanding stock status

Every item at every location has one status. You'll always see an **icon and a word**, not just a colour.

| Status | Means | What to do |
|---|---|---|
| ✅ **Healthy** (green) | Enough stock, not too much | Nothing |
| ⚠️ **Low stock** (amber) | Stock you can sell is at or below the **reorder point** | Plan a reorder |
| ⛔ **Out of stock** (red) | Nothing available to sell | Reorder or transfer **now** |
| 📚 **Overstock** (purple) | More on the shelf than the **maximum** we want to hold | Pause reorders; consider moving stock to a store that is low |

**Words you'll see:**
- **On hand:** units physically on the shelf.
- **Reserved:** units already promised to customer orders.
- **Available:** on hand minus reserved, meaning what you can actually sell.
- **Days of cover:** how many days the available stock will last at the recent selling rate. "No recent sales" means nothing sold in the last 30 days.
- **Suggested reorder:** how many units to order to refill to the maximum (shown only when an item is at or below its reorder point).

## 3. Daily tasks

### 3.1 Start your day (Home)
1. Click **Home** (or the logo). The top line greets you, shows which locations you are looking at and when the data was last updated.
2. Read the **7 cards** at the top:

| Card | Tells you | Good direction |
|---|---|---|
| SKUs in stock | How many different products you have at least one unit of | ↑ |
| Total stock value | Money tied up in stock (at cost) | Steady |
| Low-stock items | Items close to running out | ↓ |
| Out-of-stock items | Items you can't sell right now | ↓ |
| Overstock items | Items with too much stock | ↓ |
| Inventory turnover | How many times a year stock is sold through | ↑ |
| Stockout rate | The share of stock lines (a product at a location) that are out of stock, e.g. **5.3%** = 120 of 2,253 | ↓ |

   The line under each number compares it with **30 days ago**. Green means it moved the good way; red means the bad way. For the stockout rate the change is shown in percentage **points** ("pts").
3. Work through **Needs action today**, your to-do list for the day:
   - **Suggested transfers:** stock that another location can spare for a location that is short → **Review all transfers** (§3.7).
   - **Reorders to place:** what still needs buying after those transfers → **Open purchase-order draft** (§3.8).
   - **High-severity alerts:** the most urgent problems → **Go to alerts** (§3.4).
   - **Customers waiting:** customer orders waiting for stock (backorders) → **Backorders** (§3.13).
4. Look at **Top 5 at-risk items**: the products most likely to cost you sales.
   - **Copy reorder line** copies "SKU, product, location, quantity" so you can paste it into a purchase order or email.
   - **Details** opens the product.
5. Use the charts:
   - **Stock value trend:** switch between **30d / 60d / 90d**, or click **Custom** and pick a **From** and **To** date (up to 180 days back) to see any period; the dashed line is the average for the period. If the dates don't make sense (From after To, a date in the future, or too far back), a message under the dates explains why and the chart keeps the last valid period.
   - **Stock health by category:** click a colour (e.g. the red part of Grocery) to open exactly those items in Inventory.
   - **Stock by location:** shows the top 10; click **Show all 18** for every location. Click a bar to open that location's stock.
   - **Stock ageing:** how long stock will last at today's selling rate. **Days of inventory** is the average number of days the stock would last; **tied up in slow stock** is the money in items with more than 90 days of cover or no sales in 30 days. These are good candidates to stop reordering or move elsewhere.
   - **Regions:** value and share per region; click a region to look at only that region everywhere.
6. Click **Refresh** to load the latest numbers.

> [Insert Screenshot: Home with the "Needs action today" panel and the 30/60/90-day switch highlighted. File: docs/screenshots/dashboard.png]

### 3.2 Find and filter stock (Inventory)
1. Click **Inventory**.
2. Narrow the list using any combination of:
   - **Search:** product name or SKU (results update as you type)
   - **Location:** a warehouse or store
   - **Category:** e.g. Grocery
   - **Status:** e.g. Low stock
3. Click a **column heading** (e.g. *Days of cover*) to sort; click again to reverse.
4. Click **Clear** to remove filters.
5. **Tip:** copy the address bar to share exactly this filtered view with a colleague.

> [Insert Screenshot: the filter bar with Status = "Low stock" selected and the table sorted by Days of cover. File: docs/screenshots/inventory.png]

### 3.3 Look at one product (Product detail)
1. Click any **product name**.
2. The top cards show **Available**, **Days of cover**, **Suggested reorder** and **Stock value**. Click **"How are these numbers calculated?"** for the formulas.
3. **Stock by location** shows which locations are low and how much to order for each. Only locations that carry the product are listed: every warehouse stocks every product, but each store has its own range.
4. **Movement history** shows stock level and daily stock in/out. Switch between **30 / 60 / 90 days**, or click **Custom** to pick your own dates (up to 90 days back).
5. If customers are waiting for this product, an amber note says how many orders are waiting, with a link to **See backorders** (§3.13).
6. **Demand forecast** (§3.15) shows what is expected to sell in the next 28 days and suggested stock levels.

> [Insert Screenshot: product page with the "Stock by location" table and the two history charts. File: docs/screenshots/product.png]

### 3.4 Act on alerts (Alerts)
Alerts are created **automatically** (checked every 5 minutes) when an item becomes Low, Out of stock or Overstock.

1. Click **Alerts**. They are grouped **High → Medium → Low** severity.
2. For each alert, read the line under the product, e.g. *"7 available · reorder point 14"*.
3. Take action:
   - **Acknowledge:** "I've seen it and I'm handling it." (Everyone can do this.)
   - **Resolve → Confirm resolve:** "This is dealt with", e.g. the order is placed. (Planners and Operations Head only. **Resolving cannot be undone.**)
4. Use the **tabs** (Active, Open, Acknowledged, Resolved, All) and the **severity** buttons to filter.

Good to know:
- If the stock problem goes away (stock arrives), the alert **closes automatically**.
- After you resolve an alert, the same alert won't come back for **24 hours**, which gives your order time to arrive. A worse problem (e.g. low becoming out of stock) will still appear immediately.

> [Insert Screenshot: an alert row with the Acknowledge and Resolve buttons highlighted, and the confirm step. File: docs/screenshots/alerts.png]

### 3.5 Export a list (Excel or CSV)
1. On **Inventory**, set the filters you want (e.g. Category = Grocery, Status = Out of stock, Region = South).
2. Click **Export Excel** (a ready-formatted `.xlsx` file) or **Export CSV**.
3. The file (e.g. `inventory-YYYY-MM-DD.csv`) downloads. It contains **all** rows matching your filters, not just the page on screen.

Exports are recorded in the Activity log.

> [Insert Screenshot: the Export Excel and Export CSV buttons and the opened file in Excel]

### 3.6 Ask the AI assistant (AI Insights)
1. Click **AI Insights**.
2. **Daily inventory summary** (left): a plain-English briefing. Click **Refresh** for a new one.
3. **Ask your inventory** (right): click one of the example cards or type your own, for example:
   - "Which items will run out this week?"
   - "Where do we have excess stock in electronics?"
   - "How are almonds doing?" (one product at every location that stocks it)
   - "What are the best-selling items?" / "Which items are slow-moving?"
   - "Which location has the most problems?" / "What alerts are open?"
4. **Follow up** in plain words, e.g. "What about Pune?" or "only warehouses": the assistant keeps the
   earlier question and marks the answer **Follow-up**. Or click one of the **Suggested follow-ups**.
5. Above each answer, **Understood as** shows how your question was read. Under it, click
   **"Based on N items"** to see exactly which data the answer used, or **Copy** to copy the answer.
6. Click **New chat** to start over. Changing the location in the top bar also starts a new chat.

> ⚠️ **Always review AI answers before acting.** They only use data from this dashboard, but check the
> numbers in "Based on N items" before placing orders or moving stock.

> [Insert Screenshot: an AI answer with "Based on 25 items" expanded and the review label highlighted. File: docs/screenshots/ai-insights.png]

### 3.7 Move stock between locations (Transfers)
Before buying more, check whether another location has stock to spare.
1. Click **Transfers** (menu group *Act*). Each row is a suggestion: **product, from → to**, how many units, their value, and **why**, for example *"Lucknow Amausi Warehouse is out of stock (20/day); Mumbai Central Warehouse holds 2,314, 554 above max"*.
2. Narrow the list with **Category** or **Search**.
3. **Planners and Operations Head:** click **Approve transfer**, check or lower the **Quantity to move**, and confirm. A message shows the transfer reference (e.g. `TRF-…`). Stock at both locations, the alerts and Home update straight away, and the transfer is recorded in the Activity log.
4. **Store managers** see the suggestions that involve their store but cannot approve them; ask your planner.

**Example (Sugar 1kg):** Lucknow Amausi Warehouse is out of stock while Mumbai Central Warehouse holds 554
units above its maximum. Transfers suggests moving **535 units from Mumbai to Lucknow**. After you approve it,
the purchase-order draft only asks to buy the remaining **520** for Lucknow instead of 1,055.

> [Insert Screenshot: the Transfers table with a reason highlighted and the Approve transfer dialog. File: docs/screenshots/transfers.png]

### 3.8 Prepare purchase orders (Purchase orders)
1. Click **Purchase orders**. You'll see a draft order **per supplier** (largest first) for every item at or below its reorder point, **minus what suggested transfers already cover**.
2. Use **Category** (and the location / region selectors) to narrow it.
3. Click **Download Excel** or **Download CSV** to send it to purchasing, or **Print**. Nothing is ordered automatically: the draft is a starting point for your normal ordering process.

> [Insert Screenshot: the Purchase orders page with the download buttons highlighted. File: docs/screenshots/purchase-orders.png]

### 3.9 Print a stock report (Reports)
1. Choose the location or region you want in the top bar.
2. Click **Reports**. One page shows the key figures, top at-risk items, suggested transfers, the purchase-order draft and stock ageing.
3. Click **Print / Save as PDF**. In the print window choose your printer, or **Save as PDF** to e-mail it.

### 3.10 Import stock counts (Import stock, Planners and Operations Head)
Use this after a stock count, or to load figures from another system.
1. Click **Import stock** (menu group *Admin*) and **Download template**. Fill in one row per product and location: **SKU, Location, OnHand** (required), **Reserved**, **ReorderPoint**, **MaxStock** (needed only for a product the location doesn't stock yet). Save as `.csv` or `.xlsx` (max 2 MB).
2. Choose or drag the file onto the page. You get a **preview**; **nothing has changed yet**. Each row shows *update*, *new*, *unchanged* or *error* with the reason (e.g. an unknown SKU or location).
3. If there are errors, fix the file and upload it again (or **Start over**). The **Apply N changes** button only appears when there are **no errors**.
4. Click **Apply**. All rows are saved together (or none are), each change is recorded as a stock adjustment with an `IMP-` reference, and alerts update.

### 3.11 Alert messages by email or chat (Notifications, Planners and Operations Head)
New **high-severity** alerts (the level can be changed by IT) are sent as **one summary message** after each 5-minute check, by **email** and/or to a **Slack / Teams chat channel** if IT has set them up. If not, the messages are kept in the app's **Outbox**, so nothing is lost.
1. Click **Notifications** (menu group *Admin*). The cards show whether **Email** and **Chat webhook** are set up, who receives the emails and the **Minimum severity**.
2. Click **Send test notification** to check it works.
3. **History** lists every message: channel, recipient, subject and status (**Sent**, **Failed** or **Logged** in the outbox).
4. To change recipients or add a channel, ask IT (settings are in the server, see the runbook).

WhatsApp messages are not available; use email or a Slack / Teams channel.

### 3.12 See who did what (Activity log, Planners and Operations Head)
Click **Activity log** (menu group *Admin*). It lists, newest first, sign-ins, alerts acknowledged or resolved, transfers, imports, exports, notifications, data sync runs, fulfilled backorders and applied stock levels: **when, who, their role, what** (e.g. "Acknowledged: … (Out of stock)"). Use the **Action** filter to show one kind only.

### 3.13 Customers waiting for stock (Backorders)
A backorder is a customer order we couldn't fill because the item was out of stock at that location.
1. Click **Backorders** (menu group *Act*). The cards at the top show **Open backorders**, **Units customers are waiting for**, the **Sales value waiting** (at selling price) and how many were **fulfilled in the last 30 days**. With the demo data: 64 open orders, 1,009 units, ₹10.1 L.
2. The list shows **open orders first, oldest first**: order number, product, quantity, **Available now** at that location, when it was ordered and how long the customer has waited. Use **Show: Open / Fulfilled / All** to switch.
3. **Reorder these items first**: a customer is already waiting for them.
4. **You don't have to do anything when stock arrives.** As soon as there is enough stock, the order is fulfilled **automatically**, oldest first (checked every 5 minutes and after each data update from the ERP).
5. **Planners and Operations Head:** when **Available now** covers an order, you can click **Fulfil** to ship it straight away. The stock goes down by the ordered quantity and it is recorded in the Activity log. The button is greyed out ("Not enough stock yet") when there isn't enough.
6. **Store managers** see their own location's orders but cannot fulfil them; ask your planner.

### 3.14 Check the data from the ERP (Data sync, Planners and Operations Head)
When IT has switched it on, the dashboard collects stock movements (sales, deliveries, transfers, corrections) from the company ERP / warehouse system automatically, every **15 minutes**.
1. Click **Data sync** (menu group *Admin*). The cards show the **Source** (or "Switched off"), how often it runs, the **Last successful sync** (amber when it is too old) and after how many minutes the warning banner appears.
2. **Run history** lists each run, newest first: when it started, the result (**Succeeded**, **Running** or **Failed** with the reason), how many rows were **read**, **loaded**, **already loaded** (sent again, safely skipped) and **rejected**.
3. **Rejected rows** shows every row the dashboard refused, with the reason (for example "Unknown SKU …" or "Stock would go below zero …") and the row exactly as the ERP sent it. **Send these to the ERP team to fix at the source**; the corrected row is picked up by the next run. One bad row never stops the others from loading.
4. Click **Sync now** to collect the latest data straight away (the button is greyed out while the sync is switched off).
5. If runs keep **failing**, or the amber banner stays, contact **[support contact]**.

### 3.15 Set stock levels from the forecast (Product page, Demand forecast)
1. Open a product (§3.3) and scroll to **Demand forecast**. The chart shows how many units sold each day over the **last 28 days** (solid line) and how many are expected each day for the **next 28 days** (dashed line), including the usual weekly pattern (e.g. busier weekends).
2. **Suggested stock levels** lists every location that carries the product: the forecast for the next 28 days, and the current **Reorder point** and **Max stock** with the suggested value next to it when it differs.
   - **Reorder point** = what is expected to sell while a delivery is on its way (7 days for a warehouse, 3 for a store) plus a safety margin, so the item runs out before a delivery in only about 1 cycle in 20 (95% service level).
   - **Max stock** = reorder point + 14 days of expected sales, rounded up to packs of 5.
3. **Planners and Operations Head:** click **Apply** to use the suggestion for that location. A message shows the old and new values; alerts update and it is recorded in the Activity log. **Nothing changes until you click Apply.** Apply is greyed out when the levels already match, or when nothing sold recently (nothing to forecast from).
4. **Store managers** see the forecast for their own location but cannot apply it.

> ⚠️ **Check the suggestion before applying.** It uses fixed delivery times until real supplier lead times are recorded, and it can't know about promotions or new customers.

## 4. Using it on a phone or tablet
Everything works on small screens. Tap **☰** (top left) for the menu. Tables can be swiped sideways inside their box.

## 5. FAQ

**How up to date are the numbers?**
Numbers load fresh each time you open a page (Home and the top bar show "Data updated … ago", amber if
older than 24 hours; click **Refresh** for the latest). Alerts are re-checked every **5 minutes**. The AI daily summary is kept for 15 minutes unless
you click its Refresh. When the data sync from the ERP is switched on, source data is collected every **15 minutes**, and an amber banner on every page warns you if the last successful update is more than 30 minutes old.

**What is a backorder, and do I need to close it?**
A customer order waiting for stock. No: it is fulfilled automatically as soon as there is enough stock (§3.13).

**Why can't I see other stores?**
Store managers only see their own store. Ask **[support contact]** if your access is wrong.

**Why does a product say "not found"?**
Each store carries its own range. If you are a store manager and your store doesn't stock that
product, it shows as "not found", the same as a product outside your store.

**Why is there no Resolve button for me?**
Only Inventory Planners and the Operations Head can resolve alerts. You can **Acknowledge**.

**Why can't I approve a transfer, or see the Admin menu?**
Approving transfers, fulfilling backorders, applying suggested stock levels, importing stock, notifications,
the data sync and the activity log are for Inventory Planners and the Operations Head. Store managers see transfer suggestions for their own store; ask your planner to approve.

**Does approving a transfer move the goods?**
No. It records the move in the system (stock goes down at one location and up at the other). Arrange the
physical shipment as usual.

**What does "No recent sales" mean for days of cover?**
Nothing sold at that location in the last 30 days, so the stock would last indefinitely at the current rate.

**The AI says "offline assistant". Is that a problem?**
No. The offline assistant gives the same data-based answers in simpler wording. It's used when the AI service isn't configured or is temporarily unavailable.

**I think a number is wrong. What do I do?**
1. Click **Refresh** and check the location selector (are you looking at the right location?).
2. Note the **page, filters, product/SKU, location, the number you see and the number you expected**, plus a screenshot.
3. Send it to **[support contact / channel]**. The team checks it against the database using the reconciliation procedure.

**I was signed out.**
Sessions last 8 hours. Sign in again. After the update to version 1.4 everyone has to sign in once more.
