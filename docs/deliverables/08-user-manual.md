# Inventory Visibility Dashboard: User Manual (SOP)

| | |
|---|---|
| **Document** | End-User Manual / Standard Operating Procedure (Deliverable 8 of 9) |
| **For** | Inventory planners, store managers, operations and finance staff |
| **Version / Date** | 1.0 / [Date] |

This guide shows you how to sign in, find stock, read the numbers, act on alerts, export reports and
use the AI assistant. No technical knowledge is needed.

---

## 1. Getting started

### 1.1 Open the dashboard and sign in
1. Open your web browser and go to **[dashboard address, e.g. http://inventory.company.local]**.
2. Enter your **work email** and **password**, then click **Sign in**.
   - Capital letters in the email don't matter. The password must match exactly.
   - To check what you typed, click the **eye icon** in the password box.
3. If you see **"Invalid email or password"**, check both and try again. If you've forgotten your password, contact **[support contact]**.

> [Insert Screenshot: the sign-in page, with the email box, password box and Sign in button highlighted. File: docs/screenshots/login.png]

Your session lasts **8 hours**. After that you'll be asked to sign in again.

### 1.2 What you can see (your role)

| Your role | You can see | You can do |
|---|---|---|
| **Inventory Planner** | All warehouses and stores | Everything, including resolving alerts |
| **Store Manager** | **Your own store only** | View, export, acknowledge alerts (not resolve) |
| **Operations Head** | All warehouses and stores | Everything, including resolving alerts |

### 1.3 Finding your way around

> [Insert Screenshot: full dashboard with callouts: (1) menu on the left, (2) search box, (3) location selector, (4) your name/sign-out menu. File: docs/screenshots/dashboard.png]

| Area | What it's for |
|---|---|
| **Menu (left)** | Dashboard · Inventory · Alerts (red number = open alerts) · AI Insights. Click **Collapse** to make it smaller. On a phone, tap **☰** to open it. |
| **Search box (top)** | Type a product name or SKU code and press Enter to jump to matching stock. |
| **Location selector (top)** | Choose **All locations** or one warehouse/store. **Every page then shows only that location.** Store managers see their store name with a 🔒 lock. |
| **Your name (top right)** | Shows your role; **Sign out** is here. |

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

### 3.1 Check the overall picture (Dashboard)
1. Click **Dashboard**.
2. Read the **6 cards** at the top:

| Card | Tells you | Good direction |
|---|---|---|
| SKUs in stock | How many different products you have at least one unit of | ↑ |
| Total stock value | Money tied up in stock (at cost) | Steady |
| Low-stock items | Items close to running out | ↓ |
| Out-of-stock items | Items you can't sell right now | ↓ |
| Overstock items | Items with too much stock | ↓ |
| Inventory turnover | How many times a year stock is sold through | ↑ |

   The line under each number compares it with **30 days ago**. Green means it moved the good way; red means the bad way.
3. Look at **Top 5 at-risk items**: the products most likely to cost you sales.
   - **Copy reorder line** copies "SKU, product, location, quantity" so you can paste it into a purchase order or email.
   - **Details** opens the product.
4. Click **Refresh** to load the latest numbers. "Updated … ago" shows how fresh they are.

> [Insert Screenshot: the six KPI cards with one card's comparison line circled, and the Top 5 at-risk list with "Copy reorder line" highlighted]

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
4. **Movement history** shows stock level and daily stock in/out. Switch between **30 / 60 / 90 days**.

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

### 3.5 Export a report (CSV)
1. On **Inventory**, set the filters you want (e.g. Category = Grocery, Status = Out of stock).
2. Click **Export CSV**.
3. The file `inventory-YYYY-MM-DD.csv` downloads. It contains **all** rows matching your filters, not just the page on screen. Open it in Excel.

> [Insert Screenshot: the Export CSV button and the opened file in Excel]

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

## 4. Using it on a phone or tablet
Everything works on small screens. Tap **☰** (top left) for the menu. Tables can be swiped sideways inside their box.

## 5. FAQ

**How up to date are the numbers?**
Numbers load fresh each time you open a page (the dashboard shows "updated … ago"; click **Refresh** for
the latest). Alerts are re-checked every **5 minutes**. The AI daily summary is kept for 15 minutes unless
you click its Refresh. *[When connected to the ERP/WMS: source data is synced every [15] minutes.]*

**Why can't I see other stores?**
Store managers only see their own store. Ask **[support contact]** if your access is wrong.

**Why does a product say "not found"?**
Each store carries its own range. If you are a store manager and your store doesn't stock that
product, it shows as "not found", the same as a product outside your store.

**Why is there no Resolve button for me?**
Only Inventory Planners and the Operations Head can resolve alerts. You can **Acknowledge**.

**What does "No recent sales" mean for days of cover?**
Nothing sold at that location in the last 30 days, so the stock would last indefinitely at the current rate.

**The AI says "offline assistant". Is that a problem?**
No. The offline assistant gives the same data-based answers in simpler wording. It's used when the AI service isn't configured or is temporarily unavailable.

**I think a number is wrong. What do I do?**
1. Click **Refresh** and check the location selector (are you looking at the right location?).
2. Note the **page, filters, product/SKU, location, the number you see and the number you expected**, plus a screenshot.
3. Send it to **[support contact / channel]**. The team checks it against the database using the reconciliation procedure.

**I was signed out.**
Sessions last 8 hours. Sign in again.
