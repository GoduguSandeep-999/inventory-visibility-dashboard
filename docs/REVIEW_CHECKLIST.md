# Final review checklist

A requirement-by-requirement check of the project brief, with **how each item was verified**.
Last full verification: **5 December 2026**, on a fresh copy of the project (no `node_modules`,
no `.env`, no database). Data figures, test counts and the v1.4.0 features (§8) re-checked on **17 Dec 2026**;
test counts and the v1.5.0 (Phase 2) features (§9) checked on **18 Dec 2026**.

Legend: ✅ done and verified · ⚠️ done, with a noted limitation

## "Done means"

| Requirement | Status | How it was verified |
|---|---|---|
| `npm install` then `npm run dev` from the root starts both client and server | ✅ | Fresh copy: install (`server/.env` created automatically; since v1.4 `npm audit` reports one moderate advisory in `uuid` via `exceljs`, not reachable by this app), then `npm run dev` → API `:4000` and web `:5173` both respond, proxy works, login works |
| `npm run seed` loads demo data | ✅ | 18 locations, 180 products, 2,253 items, 2,14,034 movements, 680 active alerts, 20 users; since v1.5 also 64 open + 25 fulfilled backorders (deterministic; reseed takes about 1 minute). The PostgreSQL seed gives the same figures |
| `npm test` passes | ✅ | **368 tests** (262 server + 106 client), 0 failures; the 262 server tests also pass on PostgreSQL 16.6; typecheck clean; production build clean |
| All 7 feature areas work with seeded data for all 3 roles | ✅ | Browser checks as Planner and Manager on every page; OpsHead verified through login, inventory and AI on the fresh copy; role rules covered by API tests |
| UI polished and consistent on desktop and mobile | ✅ | Checked at 1280–1440, 1100, 768 (tablet) and 375 (phone): no sideways page scroll anywhere |
| Architecture explainable from the docs alone | ✅ | `docs/ARCHITECTURE.md` (diagrams, folders, request flow, decisions), `API.md`, `AI_FEATURE.md` |

## 1. Project context and roles

| Requirement | Status | Notes |
|---|---|---|
| Inventory Planner: monitor stock, plan reorders | ✅ | All locations; suggested reorder quantities; resolve alerts |
| Store Manager: own location only | ✅ | Enforced server-side (`resolveLocationScope`); `403` for other locations; UI switcher locked |
| Operations Head: KPIs and trends across locations | ✅ | Home page with 30-day comparisons, region summary and 30/60/90-day trend; resolve alerts |
| AI assistant feature (GenAI training project) | ✅ | AI Insights page; mock + Claude providers |

## 2. Tech stack

| Requirement | Status | Notes |
|---|---|---|
| React 18 + TypeScript + Vite, Tailwind, React Router, TanStack Query, Recharts, lucide-react | ✅ | React Router 7 (v6 had a security advisory; same API style) |
| Node.js 20 + Express + TypeScript, Zod | ✅ | Works on Node 20+; built and tested on the current LTS |
| SQLite + Prisma + seed script | ✅ | Prisma 5. Since v1.5 also PostgreSQL 16 for production through a generated schema (`npm run db:pg:schema`, `db:pg:check`) |
| JWT login with roles (Planner, Manager, OpsHead) | ✅ | bcrypt hashes; HS256; expiry; since v1.4 carried in an httpOnly `SameSite=Strict` cookie (Bearer header still accepted) |
| AI service behind an interface: MockAIProvider (offline) + LLMProvider (API key in .env) | ✅ | `AIProvider` interface; runs fully on mock with no key |
| Vitest (both) + Supertest | ✅ | Plus Testing Library and axe-core |
| Monorepo `/client` + `/server`, one root README | ✅ | npm workspaces |

## 3. Data model and seed

| Requirement | Status | Notes |
|---|---|---|
| Location, Product, InventoryItem, StockMovement, Alert, User with the listed fields | ✅ | Plus `Alert.updatedAt/resolvedAt`; enum-like fields stored as validated strings (SQLite has no enums). v1.4 adds `AuditLog` and `Notification` (8 tables); v1.5 adds `Backorder`, `SyncRun` and `SyncRejection` and an index on `StockMovement.reference` (**11 tables**) |
| 6 locations, 5 categories, ~60 products | ✅ | Exceeded: 18 locations (5 warehouses + 13 stores); 6 categories × 30 = 180 products, no name repeated; warehouses stock every product, each store its own range (79–150 products; 2,253 stock lines) |
| 90 days of stock movements | ✅ | Simulated trading: sales, reorders, transfers, adjustments |
| Realistic mix of healthy, low, out-of-stock, overstocked | ✅ | 1,573 / 279 / 120 / 281 |
| Demo logins in README: Planner, Ops Head and one Store Manager for each of the 18 locations (20 users) | ✅ | Seed refuses a location without exactly one manager; a test signs in as all 18 |

## 4. Features

| Requirement | Status | Notes |
|---|---|---|
| **Login**: branded, error messages, demo-credentials hint | ✅ | Show/hide password; demo logins are in the README, not on the page |
| **Dashboard** (the **Home** page since v1.4): 6 KPI cards with change vs last period | ✅ | Counts show absolute change, money shows %; greeting and data-freshness line above. v1.5: 7th card, Stockout rate (5.3%, change in points) |
| Charts: 90-day value trend, health by category (stacked), stock by location | ✅ | Palette checked with a colour-blindness validator; v1.4: 30/60/90-day switch, clickable category and location bars; v1.5: custom from–to dates |
| Top 5 at-risk items with quick actions | ✅ | "Copy reorder line", "Details" |
| **Inventory**: search, filter (location, category, status), sort, paginate | ✅ | Filters kept in the URL; v1.4 adds a region filter |
| Status badges Healthy / Low / Out of Stock / Overstock | ✅ | Icon + text, never colour alone |
| CSV export of the filtered view | ✅ | All pages of the filtered view; CSV-injection safe; v1.4 adds Excel (.xlsx) |
| **Product detail**: stock per location, 90-day movement chart, recent movements | ✅ | Two charts (no dual axis); 30/60/90-day toggle, custom dates since v1.5; v1.5 adds the demand forecast and suggested stock levels |
| Days of cover and suggested reorder quantity | ✅ | With an on-page "how is this calculated" explainer |
| **Alerts**: list by severity, Acknowledge / Resolve | ✅ | Resolve asks for confirmation |
| Alerts generated automatically from reorderPoint / maxStock rules | ✅ | On startup + every 5 minutes; auto-resolve; 24h cooldown after manual resolve |
| **AI**: daily summary in plain English | ✅ | |
| "Ask your inventory" chat with the example questions | ✅ | 5 example chips |
| AI answers only from our API's data; shows data used ("Based on 12 items…") | ✅ | Grounding by construction; tests check every named product is in `basedOn` |
| Visible label: review AI output before acting | ✅ | Page banner + label under every answer |
| **Roles**: Managers see only their location; only Planner/OpsHead resolve | ✅ | Server-enforced and tested; a product their store doesn't stock returns 404 |

## 5. API

| Requirement | Status | Notes |
|---|---|---|
| All listed endpoints under `/api` | ✅ | Plus `GET /auth/me`, `/categories`, `/ai/status`, `/health`; **40 endpoints** documented in `docs/openapi.json` (15 added in v1.4, 8 in v1.5), checked by the OpenAPI contract test |
| Zod validation on all input | ✅ | |
| Consistent error format `{ error: { code, message } }` and correct status codes | ✅ | 400/401/403/404/409/429/500 |
| Auth middleware + role checks on every route except login | ✅ | Applied by mount order: new routes are protected automatically (logout is also public; it only clears the cookie; `/health` is public for uptime monitors and returns no stock data) |

## 6. Design

| Requirement | Status | Notes |
|---|---|---|
| Enterprise SaaS style; collapsible sidebar; top bar with title, search, location switcher, user menu; 12-column grid | ✅ | |
| Colours: slate background, white cards, deep blue primary, status colours for meaning only | ✅ | |
| Inter; 24/18/14 px hierarchy; tabular figures | ✅ | |
| Cards (shadow, 12px radius), 8px spacing, skeletons, empty states, toasts | ✅ | |
| Responsive; sidebar becomes a drawer | ✅ | Drawer traps focus, closes on Escape |
| WCAG AA, keyboard navigation, ARIA labels, visible focus, status never colour-only | ✅ | axe: **0 violations** on every page and checked interaction state; axe also runs in `npm test` |
| Charts: labelled axes, tooltips, legends, ₹ / units formatting | ✅ | |
| Reusable components (KpiCard, StatusBadge, DataTable, ChartCard, PageHeader, EmptyState, …) | ✅ | Catalogue at `/styleguide` |

## 7. Code quality and docs

| Requirement | Status | Notes |
|---|---|---|
| Typed, no `any`, meaningful names | ✅ | `strict` TypeScript in both projects |
| Every file starts with a comment block | ✅ | |
| Inline comments on non-obvious logic | ✅ | Alert rules, days of cover, role filtering, AI prompt building, history "rewind" |
| Business logic in `/server/src/services` | ✅ | |
| README, ARCHITECTURE, API, AI_FEATURE docs | ✅ | With real API responses and screenshots; v1.5 adds `DEPLOYMENT.md` and decisions D-22 to D-24 |
| `.env.example` with every variable documented | ✅ | Incl. the v1.5 sync variables; production settings in `deploy/.env.production.example` |
| Tests for KPI calculations, alert rules, role filtering, main API routes | ✅ | Plus AI, CSV, UI and accessibility; v1.4 and v1.5 routes each have API tests |

## 8. Added in v1.4.0 (verified 17 Dec 2026)

| Feature | Status | How it was verified |
|---|---|---|
| **Home** replaces the dashboard; logo always returns to Home | ✅ | `DashboardPage` tests (9) and layout tests (9, incl. logo → Home); browser check for all 3 roles |
| "Needs action today": suggested transfers, reorders to place, high-severity alerts | ✅ | Seeded data: 308 suggested transfers, PO draft ₹99,15,005 (376 lines, 12 suppliers), 158 open high-severity alerts |
| **Transfers**: suggestions with a reason; approve with editable quantity (Planner / Ops Head) | ✅ | Transfers API tests (10): one transaction, TRF- reference, two movements, alerts re-synced, audit row, Manager 403 / own store only; client tests (8). Sugar 1kg: 535 units Mumbai Central Warehouse → Lucknow Amausi Warehouse suggested |
| **Purchase orders**: draft by supplier minus transfers; Excel / CSV; print | ✅ | PO API tests (5); Sugar 1kg draft orders only the remaining 520 for Lucknow (instead of 1,055); client tests (3) |
| **Reports**: one-page report, print / save as PDF | ✅ | Client tests (2); print preview checked in the browser |
| **Import stock**: CSV / Excel, preview, apply only with 0 errors (Planner / Ops Head) | ✅ | Import API tests (10): template, row errors, CSV and Excel, refuses to apply with errors (nothing saved), Adjustment movement + audit row, Manager 403; client tests (5) |
| **Notifications**: email / webhook / in-app outbox; test button; history | ✅ | Notifications API tests (5): outbox without configuration, one digest, a failing webhook recorded (not thrown), Manager 403; client tests (2) |
| **Activity log** (`AuditLog`) | ✅ | Audit API tests (4) and actions recorded by sign-in, alert, transfer, import, export and notification tests; client tests (3) |
| **Region filter** and **Excel export** | ✅ | Inventory, dashboard and analytics API tests; `inventoryParams` client tests |
| **Stock ageing** and **regions** analytics | ✅ | Analytics API tests (6); days of inventory 19.9 days, ₹73,26,131 in slow stock on seeded data |
| **Cookie sign-in** + `POST /auth/logout` | ✅ | Auth API tests (14): cookie flags, Bearer still accepted, logout clears the cookie; client auth tests (5) |
| Menu groups Overview / Act / Admin; Admin hidden from Store Managers | ✅ | Layout tests; browser check as Manager |
| Accessibility of the new pages | ✅ | Built from the same accessible components (labelled controls, status icon + text); each new page test also runs axe (0 violations), including the transfer approve dialog |
| Performance after the new features (NFR-04) | ✅ | Inventory list 85 ms, KPIs 0.22 s, trends 0.22 s, transfer suggestions 97 ms, PO draft 102 ms, ageing 134 ms (medians of 7) |

## 9. Added in v1.5.0, Phase 2 (verified 18 Dec 2026)

| Feature | Status | How it was verified |
|---|---|---|
| **ERP/WMS data sync** (off by default): validation, rejected rows, skip already-loaded, run log, retries | ⚠️ | Sync API tests (10): good rows loaded with stock and alerts, bad rows kept with reason and raw row, re-run loads nothing new, failed run keeps the cursor, HTTP retries 503 / 429 with back-off and `Retry-After`, gives up on 401, Manager 403. **Tested against a fake endpoint only, not the real ERP** (R-01) |
| **Admin → Data sync** page and **Sync now** | ✅ | Client tests (3); browser check with the simulated feed, incl. rejected rows |
| **Stale-data banner** on every page | ✅ | Client tests (3); API freshness test; browser check with a 2-minute threshold |
| **Backorders** (FR-14): page, automatic first-in-first-out fulfilment, Fulfil (Planner / Ops Head), Home tile, product-page count | ✅ | Backorder API tests (8); client tests (3); seeded data 64 open (1,009 units, ₹10.1 L) + 25 fulfilled; browser check as Planner and as Store Manager (Kakashi, Mumbai: 3 open orders, no Fulfil) |
| **Stockout rate** KPI (7th card) | ✅ | `phase2.api` tests: 120 ÷ 2,253 = 5.3%, matches the inventory API; Home test |
| **Custom date range** (FR-19) | ✅ | `phase2.api` tests (from / to, same values as the presets, 400 on a bad range); `PeriodPicker` tests (3); browser check |
| **Demand forecast** and **Apply** suggested levels (Planner / Ops Head, audited) | ✅ | Forecast tests (6): maths, packs of 5, no sales = no suggestion, Manager scope, Manager 403 on Apply, audit row; browser check of the chart and Apply |
| **PostgreSQL** | ✅ | All 262 server tests pass on PostgreSQL 16.6; the PostgreSQL seed gives identical figures (Healthy 1,573 / Low 279 / Out 120 / Over 281); production build served the app from PostgreSQL |
| **Docker** (`Dockerfile`, `docker-compose.yml`: db, app, Caddy HTTPS, nightly backups) | ✅ | Run on 18 Dec 2026 with Docker Desktop (Windows 11): fresh install (every container healthy in about 50 s, demo data with the usual figures, first backup 2.1 MB), HTTPS through Caddy with the redirect, sign-in, a backup restore (every row count identical) and an upgrade that kept the data. Fixes from the run: CHANGELOG, Unreleased |
| **`GET /api/health`** with database check, version, uptime | ✅ | `phase2.api` test (200, version, database `ok`); `ok` on PostgreSQL in the production build |
| Performance of the new reads (NFR-04) | ✅ | Product forecast 34 ms, backorders 4 ms, custom-range trend 0.21 s |
| Accessibility of the new pages | ✅ | axe: 0 violations on the Backorders and Data sync pages and the stale-data banner |

## Known limitations (by design for a training project)

- ⚠️ No hosting yet: the production setup (Docker Compose with Caddy HTTPS) is built (v1.5) and tested on a test machine, but there is no server or domain yet. The session cookie gets its `Secure` flag only in production, which needs HTTPS (seen working through Caddy on the test machine).
- ⚠️ The ERP/WMS sync is built (v1.5) but has only been tested against a simulated feed and a fake HTTP endpoint; it must be checked against the real ERP before go-live.
- ⚠️ Forecast lead times are fixed (7 days warehouse, 3 days store) until supplier lead times are recorded.
- ⚠️ SQLite in development; PostgreSQL 16 for production since v1.5 (tested with the full server suite).
- ⚠️ KPI formulas not yet signed off by Finance.
- ⚠️ AI rate limiter is in-memory (fine for one server; use Redis or similar for several).
- ⚠️ The AI's question interpreter uses keyword rules; unusual phrasing falls back to an overview. Follow-ups use only the previous question. See `AI_FEATURE.md` § Limitations.
- ⚠️ The real Claude integration is tested through the official SDK with a fake network; live Claude answers need an API key, which the project does not have yet.
- ⚠️ Alerts by email and chat webhook are built (v1.4) but need an SMTP account or webhook URL; without them messages stay in the in-app outbox. WhatsApp itself is not built.
- ⚠️ `npm audit`: moderate advisory in `uuid` via `exceljs`; the affected buffer argument is never used by this app.
- ⚠️ Inventory filtering happens in memory (fast for a few thousand rows: 2,253 lines in 85 ms; large datasets would need SQL-side filtering).
- ⚠️ On Windows, stop `npm run dev` before `npm install` or `npm run seed` (Prisma file lock).
