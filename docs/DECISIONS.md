# Decision log

Why we chose X over Y. Each record is short: the **context**, the **decision**, the
**alternatives** we rejected and the **consequences** we accept. Records are never deleted. When a
decision changes, add a new record that supersedes the old one, and mark the old one *Superseded*.

Shorter design notes live in [ARCHITECTURE.md §5](ARCHITECTURE.md#5-key-design-decisions); this log
is the fuller "why" behind them.

| # | Decision | Status | Date |
|---|---|---|---|
| [D-01](#d-01-one-repository-two-workspaces) | One repository, two npm workspaces | Accepted | 5 Dec 2026 |
| [D-02](#d-02-react--vite-single-page-app-not-nextjs) | React + Vite SPA, not Next.js | Accepted | 5 Dec 2026 |
| [D-03](#d-03-express-not-nestjs) | Express, not NestJS | Accepted | 5 Dec 2026 |
| [D-04](#d-04-sqlite-via-prisma-for-the-mvp-postgresql-later) | SQLite via Prisma now, PostgreSQL later | Accepted | 5 Dec 2026 |
| [D-05](#d-05-stock-status-is-calculated-never-stored) | Stock status calculated, never stored | Accepted | 5 Dec 2026 |
| [D-06](#d-06-seeded-90-day-simulation-not-random-snapshots) | Seeded 90-day simulation, not random snapshots | Accepted | 5 Dec 2026 |
| [D-07](#d-07-alerts-synced-by-a-job-with-a-24-h-cooldown) | Alerts synced by a job, with a 24 h cooldown | Accepted | 9 Dec 2026 |
| [D-08](#d-08-jwt-bearer-token-in-localstorage-for-the-mvp) | JWT bearer token in localStorage (MVP only) | Accepted, revisit | 5 Dec 2026 |
| [D-09](#d-09-role-and-location-scoping-in-one-server-function) | Role and location scoping in one server function | Accepted | 5 Dec 2026 |
| [D-10](#d-10-ai-is-grounded-by-construction-the-server-picks-the-facts) | AI grounded by construction: the server picks the facts | Accepted | 5 Dec 2026 |
| [D-11](#d-11-rule-based-question-interpreter-not-llm-tool-calling) | Rule-based question interpreter, not LLM tool calling | Accepted, revisit | 11 Dec 2026 |
| [D-12](#d-12-offline-writer-by-default-claude-optional-with-fallback) | Offline writer by default; Claude optional, with fallback | Accepted | 5 Dec 2026 |
| [D-13](#d-13-hand-written-openapi-checked-by-a-contract-test) | Hand-written OpenAPI, checked by a contract test | Accepted | 13 Dec 2026 |
| [D-14](#d-14-each-store-carries-its-own-range) | Each store carries its own range | Accepted | 15 Dec 2026 |
| [D-15](#d-15-covering-indexes-for-movement-totals) | Covering indexes for movement totals | Accepted | 15 Dec 2026 |

---

### D-01 One repository, two npm workspaces
- **Context:** one developer, one client, one API, changes often touch both sides.
- **Decision:** a single repo with `client/` and `server/` as npm workspaces; root scripts run both (`npm run dev`, `npm test`).
- **Rejected:** two repositories (version drift, two PRs per feature); Nx/Turborepo (tooling heavier than the project).
- **Consequences:** one `npm install`, one commit per feature. API types are mirrored by hand in `client/src/lib/types.ts`; the contract test (D-13) catches drift on the server side.

### D-02 React + Vite single-page app, not Next.js
- **Context:** an internal tool behind a login; no public pages, so no SEO need.
- **Decision:** React 18 + Vite + Tailwind, React Router, TanStack Query for server data, Recharts for charts.
- **Rejected:** Next.js (server rendering adds hosting complexity with no benefit behind a login); Redux (TanStack Query already handles caching, loading and refetching).
- **Consequences:** static build, any web server can host it. Pages are code-split, so the initial download is ~83 kB gzip.

### D-03 Express, not NestJS
- **Context:** 16 endpoints, small team, readability for reviewers.
- **Decision:** Express with thin routes (validate → scope → service → JSON) and all logic in `services/`.
- **Rejected:** NestJS (decorators and DI add concepts without reducing code at this size); Fastify (faster, but the speed isn't needed: the slowest endpoint is 0.53 s, mostly database work).
- **Consequences:** routes stay ~5 lines; services are tested without HTTP.

### D-04 SQLite via Prisma for the MVP, PostgreSQL later
- **Context:** must run on a laptop with no installs beyond Node; data is simulated.
- **Decision:** Prisma ORM on SQLite (a single file, created by `npm run seed`).
- **Rejected:** PostgreSQL now (needs Docker or an install for every reviewer); raw SQL (no migrations or type safety).
- **Consequences:** SQLite is single-writer, fine for one site and a demo. Moving to PostgreSQL is a `provider` change plus a migration; this is a Phase 2 production prerequisite.

### D-05 Stock status is calculated, never stored
- **Context:** status depends on on-hand, reserved, reorder point and max. A stored copy can go stale.
- **Decision:** `getStockStatus()` (pure function) computes status on every read; the seed, API, alerts and AI all use it.
- **Rejected:** a `status` column updated by triggers or jobs (two sources of truth).
- **Consequences:** every page agrees, which the reconciliation proves (29 / 29, 0 variance). Inventory filtering by status happens in memory (2,241 rows: ~100 ms). At tens of thousands of rows this moves to a SQL view.

### D-06 Seeded 90-day simulation, not random snapshots
- **Context:** charts, KPIs and days of cover must agree with each other for the demo to be credible.
- **Decision:** today's stock is the *result* of 90 days of simulated inbound, outbound, transfer and adjustment movements, generated from a fixed random seed.
- **Rejected:** random current quantities (trend lines and days of cover would contradict the stock); a static fixture file (hard to scale from 60 to 120, then 180 products).
- **Consequences:** demos are repeatable; the trend ends exactly at current value (tested). Figures still shift daily because "last 30 days" moves, so documents are re-checked before demos.

### D-07 Alerts synced by a job, with a 24 h cooldown
- **Context:** alerts must follow stock without someone pressing a button. During testing, a resolved alert came straight back 5 minutes later while the reorder was on its way (BUG-05).
- **Decision:** `runAlertSync` runs at start-up and every 5 minutes. `planAlertChanges` (pure) decides what to create, update or auto-resolve. A manually resolved problem isn't re-raised for 24 h, unless it gets worse.
- **Rejected:** creating alerts inside each stock write (no write path exists yet in an MVP fed by simulation); no cooldown (alert ping-pong).
- **Consequences:** alerts can lag stock by up to 5 minutes. The plan logic is unit-tested in isolation.

### D-08 JWT bearer token in localStorage for the MVP
- **Context:** stateless auth that is easy to test from tools like Postman.
- **Decision:** HS256 JWT (8 h), sent as `Authorization: Bearer`, stored in `localStorage`.
- **Rejected for now:** httpOnly cookies + CSRF protection (safer against XSS token theft, but more moving parts); server sessions (state to store).
- **Consequences:** an XSS bug could read the token. This is mitigated by React escaping, plain-text AI output and helmet headers. **Revisit before production:** move to httpOnly cookies.

### D-09 Role and location scoping in one server function
- **Context:** a Store Manager must never see another store, even by editing the URL.
- **Decision:** every stock endpoint calls `resolveLocationScope(user, requestedLocationId)` before querying. Auth is applied by mount order in `routes/index.ts`, so a new route can't forget it.
- **Rejected:** hiding data in the UI only; per-route checks written each time.
- **Consequences:** one place to audit. Out-of-scope alerts return 404, not 403, so they look like they don't exist. Tested in 4 test files.

### D-10 AI is grounded by construction: the server picks the facts
- **Context:** an LLM that queries data freely can invent numbers or leak other stores' data.
- **Decision:** the server interprets the question, fetches at most 25 rows from the user's permitted locations, and passes only those facts to the writer. Every answer shows the data it was based on and a "review before acting" label.
- **Rejected:** giving the model database or SQL access; RAG over documents (the answers are numbers, not text).
- **Consequences:** the AI can't see data the user can't see. Questions outside the supported intents get a polite "here's what I can answer" instead of a guess.

### D-11 Rule-based question interpreter, not LLM tool calling
- **Context:** questions must work offline, be testable and cost nothing per call.
- **Decision:** `questionInterpreter.ts` maps a question to an intent, category, location, product and time window using keyword rules, synonyms and follow-up merging (`previousQuestion`). `understoodAs` shows the user how the question was read.
- **Rejected for now:** letting Claude choose tools or filters (flexible, but needs a key, adds latency and is harder to test deterministically).
- **Consequences:** fast (~30 ms) and fully unit-tested, but unusual phrasings can be misread. **Revisit:** an LLM interpreter that returns the same structured `Interpretation`, validated by Zod, keeping D-10's grounding.

### D-12 Offline writer by default; Claude optional, with fallback
- **Context:** reviewers may not have an API key; demos must never fail on a network call.
- **Decision:** `AI_PROVIDER=mock` writes answers from templates over the same facts. `AI_PROVIDER=llm` with a key uses Claude (`claude-opus-5-5` by default) through the Anthropic SDK. Any LLM error or refusal falls back to the offline writer, and the UI says so.
- **Rejected:** LLM-only (demo depends on the network and a key); no AI (an internship requirement).
- **Consequences:** every AI test runs without network or cost. Claude's path is tested with a fake API.

### D-13 Hand-written OpenAPI, checked by a contract test
- **Context:** the API needed a machine-readable spec, but routes are validated with Zod and no generator was in place.
- **Decision:** `docs/openapi.json` (OpenAPI 3.1) written by hand. `openapi.contract.test.ts` fails if a mounted route is undocumented, or if real responses (including errors) don't match the schemas.
- **Rejected:** generating the spec from Zod (`zod-to-openapi`: new dependency, and response shapes are TypeScript types, not Zod); no spec (only the Markdown guide).
- **Consequences:** a route change needs a spec edit, and the test enforces it. JSON instead of YAML keeps the test free of a YAML parser.

### D-14 Each store carries its own range
- **Context:** real stores don't stock everything, and the user asked for 18 locations with no repeated product names.
- **Decision:** the 5 warehouses stock all 180 products; each of the 13 stores stocks a share of the catalogue set by `rangeShare` in `server/prisma/seed-data.ts`, and every product is in at least 3 stores (`MIN_STORES_PER_PRODUCT`). The seed fails on a duplicate product name.
- **Rejected:** every product everywhere (18 × 180 = 3,240 identical-looking rows, and 18 repeats of every name in the inventory list).
- **Consequences:** 2,241 stock lines. Product detail lists only the locations that stock the product, and a Store Manager gets 404 for a product their store doesn't stock (D-09).

### D-15 Covering indexes for movement totals
- **Context:** at ~211k stock movements, KPIs took 2.6 s and the inventory list 335 ms, over the NFR-04 targets.
- **Decision:** two covering indexes on `StockMovement`, (timestamp, type, productId, locationId, quantity) and (type, timestamp, productId, locationId, quantity), in migration `20261215090000_movement_covering_indexes`. The daily value trend is summed in SQL instead of loading every movement.
- **Rejected:** caching (stale numbers on a dashboard meant to be current); a summary table (another thing to keep in sync).
- **Consequences:** inventory list 97 ms, KPIs 0.53 s, trends 0.32 s. Inserts are slower, so the seed inserts all movements in one transaction (reseeding takes about 1 minute).

---

### Template

```markdown
### D-NN Title (the decision, not the problem)
- **Context:** what forces the decision (constraints, evidence)
- **Decision:** what we do
- **Rejected:** alternatives and why not
- **Consequences:** what we accept; when to revisit
```
