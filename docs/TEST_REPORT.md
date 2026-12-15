# Test Report: Requirements Traceability (RTM) and NFR Results

**Product:** Inventory Visibility Dashboard · **Version tested:** 1.3.0 (see [CHANGELOG](../CHANGELOG.md))
**Run date:** 15 Dec 2026 · **Environment:** Windows 11, Node.js, SQLite seeded demo data (180 products, 18 locations: 5 warehouses stock every product, each of 13 stores its own range = 2,241 stock lines)

This report answers two questions: *is every requirement tested?* (the RTM) and *does the system
meet its non-functional targets?* (NFR results). Test cases, the SQL reconciliation and the bug
log are in [deliverable 06](deliverables/06-qa-test-plan-and-reconciliation.md); the requirements
are in the [SRS](deliverables/02-srs-and-kpi-dictionary.md).

## 1. Summary

| Measure | Result |
|---|---|
| Automated tests | **203 / 203 passed** (157 server, 46 client), `npm test` |
| Functional requirements | 15 of 19 built and tested · 2 partly built · 2 Phase 2 |
| Requirements with no test | **0** of the built ones |
| NFRs | 11 met · 1 partly met (NFR-09 audit user) · 1 not applicable yet (NFR-02) |
| API contract | Every mounted route is in [openapi.json](openapi.json) and real responses match it (`openapi.contract.test.ts`) |
| Data reconciliation | 29 / 29 checks (11 headline + 18 locations), 0 variance, run on 15 Dec 2026 (deliverable 06 §3.3) |
| Accessibility | axe-core: 0 violations on every page (WCAG 2.2 AA) |
| Open defects | 1 (BUG-11, environment: public Wi-Fi blocks phone access; not a code defect) |

### Tests per file

| Server file | Tests | Client file | Tests |
|---|---:|---|---:|
| `ai.test.ts` (interpreter, rules, writers, Claude provider) | 29 | `components.test.tsx` | 8 |
| `stockRules.test.ts` | 20 | `alerts.test.tsx` | 7 |
| `calculations.test.ts` (KPIs, reorder, scoping, CSV) | 20 | `a11y.test.tsx` (axe, error boundary) | 7 |
| `ai.api.test.ts` | 17 | `ai.test.tsx` (AI page) | 7 |
| `openapi.contract.test.ts` | 14 | `format.test.ts` | 5 |
| `inventory.api.test.ts` | 13 | `inventoryParams.test.ts` | 5 |
| `auth.api.test.ts` | 10 | `LoginPage.test.tsx` | 5 |
| `alerts.api.test.ts` | 10 | `DashboardPage.test.tsx` | 2 |
| `dashboard.api.test.ts` | 7 | | |
| `products.api.test.ts` | 7 | | |
| `seedData.test.ts` (seed catalogue) | 6 | | |
| `app.test.ts` | 4 | | |
| **Server total** | **157** | **Client total** | **46** |

## 2. Requirements Traceability Matrix (RTM)

Each row links a requirement to its user story ([02a](deliverables/02a-user-stories.md)), the
code that implements it and the tests that prove it. "Manual" means a step in the UAT script or the
reconciliation, not an automated test.

| Req | Requirement | Story | Implemented in | Verified by | Result |
|---|---|---|---|---|---|
| FR-01 | Email/password sign-in, sessions expire | US-01 | `authService.ts`, `middleware/auth.ts` | `auth.api`: token + user, any letter case, generic 401, same message for unknown email, 400 on bad input, no/foreign/expired token rejected; `LoginPage.test` | ✅ Pass |
| RBAC | Role matrix: Planner, Manager, OpsHead | US-02, US-11, US-12 | `accessScope.ts`, `routes/index.ts` | `calculations`: role scoping (4); `inventory.api`: Manager sees only their store's range (154 items), 403 for another location; `products.api`: Manager gets 404 for a product their store doesn't stock; `alerts.api`: Manager can't resolve (403), 404 for other stores; `ai.api`: Manager scoped even if another city is named | ✅ Pass |
| FR-02 | Stock per product per location (on hand, reserved, available) | US-09 | `inventoryService.ts`, `stockRules.ts` | `stockRules`: available = on hand − reserved, never < 0; `inventory.api`: Planner sees 2,241 items, warehouses stock every product; `seedData`: 5 warehouses and 13 stores, unique product names, every store a partial range, 180 products (30 per category); reconciliation checks 1–6 | ✅ Pass |
| FR-03 | Status: Healthy / Low / Out / Overstock | US-09 | `stockRules.getStockStatus` | `stockRules`: 5 boundary tests (reorder point inclusive, max exclusive, reservations count); `components`: badge always has a text label | ✅ Pass |
| FR-04 | 6 KPI cards with change vs 30 days | US-03 | `dashboardService.ts`, `kpiCalculations.ts` | `calculations`: kpiChange, turnover, null % when previous = 0; `dashboard.api`: every KPI present, counts match inventory API; `DashboardPage.test`; reconciliation checks 7–10 | ✅ Pass |
| FR-05 | Trend, category health, location charts | US-04 | `dashboardService.getTrends` | `dashboard.api`: 90 daily points ending at current value; 2,241 items across 6 categories; 18 locations for Planner, 1 for Manager | ✅ Pass |
| FR-06 | Top 5 at-risk items | US-05 | `rankAtRisk` | `calculations`: out of stock first, then by days of cover, limit; `dashboard.api`: ≤ 5 items, out of stock first; `DashboardPage.test`: links to product | ✅ Pass |
| FR-07 | Search by name or SKU | US-06 | `queryInventory` | `inventory.api`: case-insensitive name/SKU search | ✅ Pass |
| FR-08 | Filter, sort, paginate | US-07 | `routes/inventory.ts`, `inventoryParams.ts` | `inventory.api`: status, category, location filters, numeric sort, paging, 400 on bad values; `inventoryParams.test` (URL state); `components`: DataTable sort + paging | ✅ Pass |
| FR-09 | Product drill-down, days of cover, reorder qty, movements | US-08 | `productService.ts` | `products.api`: every location that carries the product, Manager scope, Manager 404 for a product their store doesn't stock, 404/400, 90 points ending at current stock, newest-first movements, shorter window; `calculations`: days of cover, reorder in packs of 5 | ✅ Pass |
| FR-10 | Automatic alerts | US-10 | `alertService.ts` (`runAlertSync`, scheduled in `index.ts`) | `stockRules`: severity rules, `planAlertChanges` (create, no duplicate, auto-resolve, type change, severity change, de-duplicate); reconciliation check 12 | ✅ Pass |
| FR-11 | Acknowledge / resolve with role rules | US-11, US-12 | `alertService.updateAlertStatus` | `alerts.api`: Manager acknowledges own, can't resolve, Planner/OpsHead resolve, second resolve = 409, cooldown stops re-creation; `alerts.test` (UI confirm step, Resolve hidden for Managers) | ✅ Pass |
| FR-12 | CSV export of filtered view | US-13 | `routes/inventory.ts`, `utils/csv.ts` | `calculations`: quoting, formula neutralising; `inventory.api`: filtered CSV, Manager's location only | ✅ Pass |
| FR-13 | PDF export | US-18 | – | – | ⏭ Phase 2 |
| FR-14 | Backorder tracking | US-19 | – | – | ⏭ Phase 2 (no order data) |
| FR-15 | AI daily summary | US-14 | `aiService.ts`, `insightContext.ts` | `ai.api`: summary with grounding data + disclaimer, Manager scoped; `ai`: mock writer summary; `ai.test.tsx`: summary shows its data | ✅ Pass |
| FR-16 | AI Q&A from system data only | US-15, US-16 | `questionInterpreter.ts`, `insightContext.ts`, `suggestions.ts`, providers | `ai`: 9 interpreter tests (intents, time windows, products, synonyms, follow-ups), row selection per intent, suggestions; `ai.api`: run-out-soon, category filter, off-topic declined, product lookup, follow-up context, LLM fallback; `ai.test.tsx` | ✅ Pass |
| FR-17 | "Review before acting" label | US-14, US-15 | `AI_DISCLAIMER`, `AiInsightsPage.tsx` | `ai.api`: disclaimer present; `ai.test.tsx`: notice always shown | ✅ Pass |
| FR-18 | Region filter | US-20 | Region stored on `Location` | Manual: region shown in location list | 🟡 Partial |
| FR-19 | Custom date range | US-20 | Fixed 30/60/90-day windows | `products.api`: shorter window works | 🟡 Partial |
| API | Documented contract (OpenAPI) | – | `docs/openapi.json` | `openapi.contract.test.ts`: all routes documented, 14 response shapes validated incl. errors | ✅ Pass |

**Coverage result:** every built requirement (FR-01 to FR-12, FR-15 to FR-17, RBAC) has at least
one automated test. No built requirement relies on manual testing alone.

## 3. Non-functional requirement (NFR) results

Performance was measured on 15 Dec 2026 on the seeded database (2,241 stock lines, 2,11,399 movements),
calling the API in-process 10 times per endpoint after one warm-up call.

| NFR | Target | Measured / evidence | Result |
|---|---|---|---|
| NFR-01 Data freshness | Current data on load; manual refresh; "updated X ago" | Client cache 30 s; alerts re-evaluated every 5 min and at start-up | ✅ Met |
| NFR-02 Source refresh SLA | Synced every [15] min | No external source in this phase | ⏭ N/A |
| NFR-03 First load | Login loads quickly | Initial bundle **~83 kB gzip**; pages load on demand | ✅ Met |
| NFR-04 API performance | Inventory < 200 ms; KPIs < 1.5 s | Inventory page **97 ms** median; KPIs **0.53 s**; trends 0.32 s; alerts 40 ms; product 10 ms; CSV 100 ms; AI answer (offline) 31 ms (measured 13 Dec on the earlier data). Two covering indexes on stock movements keep these within target ([D-15](DECISIONS.md#d-15-covering-indexes-for-movement-totals)) | ✅ Met |
| NFR-05 Authentication | Hashed passwords; signed, expiring tokens; generic errors | bcrypt; JWT HS256; `auth.api` tests (expired/foreign token, same message) | ✅ Met |
| NFR-06 Authorisation | Role + location checks on every request | Server-side scoping; RBAC tests in 4 files | ✅ Met |
| NFR-07 Input validation | All input validated; one error shape | Zod on every route; `Error` schema checked by contract test | ✅ Met |
| NFR-08 AI abuse/cost | Per-user AI rate limit | 20 requests/min, `429` + `Retry-After` | ✅ Met |
| NFR-09 Audit logging | Who changed which alert, when | Timestamps stored; **user id not yet recorded** | 🟡 Partly met (Phase 2) |
| NFR-10 Accessibility | WCAG 2.2 AA | axe: 0 violations (login, alerts, AI, tables); runs in `npm test` | ✅ Met |
| NFR-11 Responsiveness | Desktop, tablet, phone | Checked at 1440, 1100, 768 and 375 px | ✅ Met |
| NFR-12 AI reliability | Works with no key; falls back if LLM fails | `ai.api` fallback test; `createProvider` tests | ✅ Met |
| NFR-13 Maintainability | Typed, tested, documented | Strict TypeScript; 203 tests; OpenAPI + this report | ✅ Met |

## 4. Defects

10 of 11 logged defects are fixed (2 were P1: alerts re-appearing within 5 minutes, and sign-in failing
for capitalised emails). The open item, BUG-11, is an environment limit, not a code defect. Full log:
[deliverable 06 §4](deliverables/06-qa-test-plan-and-reconciliation.md#4-bug-report-tracker).

## 5. How to reproduce

```powershell
npm test                                  # all 203 tests (server + client)
npm run test -w server -- openapi         # only the API contract test
```

Reconciliation SQL: deliverable 06 §3.1. Re-run it after reseeding, because figures change daily.

## 6. Sign-off

| Name | Role | Decision | Date |
|---|---|---|---|
| [Name] | QA / reviewer | ☐ Accept ☐ Accept with conditions ☐ Reject | |
| [Name] | Product owner | ☐ Accept ☐ Accept with conditions ☐ Reject | |
