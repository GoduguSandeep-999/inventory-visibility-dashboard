# Release notes

All notable changes to the Inventory Visibility Dashboard. Versions follow
[semantic versioning](https://semver.org): MAJOR for breaking API changes, MINOR for new features,
PATCH for fixes. Every release runs locally only (no production deployment yet).

Each release lists **what changed**, **upgrade steps** and **known issues**.

---

## 1.2.0 · 13 Dec 2026: Documentation set completed

### Added
- **OpenAPI 3.1 spec** ([docs/openapi.json](docs/openapi.json)) for all 17 endpoints, with request
  bodies, parameters, response schemas and the standard error shape. Import it into Postman,
  Swagger UI or Insomnia.
- **API contract test** (`server/tests/openapi.contract.test.ts`, 14 tests): fails if a route is
  added without being documented, or if a real response stops matching its schema.
- **Test report** with requirements traceability (RTM) and measured NFR results
  ([docs/TEST_REPORT.md](docs/TEST_REPORT.md)).
- **Decision log** ([docs/DECISIONS.md](docs/DECISIONS.md)): why we chose X over Y, 13 records.
- These release notes.

### Changed
- Version set to 1.2.0 in all `package.json` files.
- Test count is now 196 (150 server, 46 client).

### Upgrade steps
None. No code, schema or data changes; pull and run `npm test`.

### Known issues
Unchanged from 1.1.0 (see below).

---

## 1.1.0 · 11 Dec 2026: Bigger catalogue, smarter AI assistant, refreshed UI

### Added
- **Catalogue doubled:** 120 products in 6 categories (new *Beverages & Snacks*), 720 stock lines,
  69,504 simulated movements over 90 days.
- **AI assistant: new question types:** a single product by partial name ("how is sugar doing?"),
  best sellers, slow movers, open alerts, comparisons by location and by category, and "what can you do?".
- **Follow-up questions keep context:** "what about Pune?" reuses the previous question's type and
  filters. The client sends `previousQuestion` with `POST /ai/ask`.
- **Every AI answer now shows** how the question was understood (`understoodAs`), a *Follow-up*
  badge, and up to 3 suggested next questions that the data can always answer.
- **Chat UI:** starter cards, typing indicator, copy button, *New chat*.

### Changed
- UI polish: navy sidebar, colour-coded KPI cards, breadcrumb and date in the top bar, page footer,
  new sign-in background.
- `POST /ai/ask` and `/ai/summary` responses gained `intent`, `understoodAs`, `followUp` and
  `suggestions` (additive, so existing clients keep working).
- All documents and 13 slide decks refreshed for the new data; SDLC pack v1.1.

### Upgrade steps
1. `npm install`
2. **Reseed the database:** `npm run seed`. The catalogue changed, so product ids changed too
   (Sugar 1kg is now id 67). Bookmarked product links from 1.0 will open different products.

### Known issues
- BUG-11: phones on public or shared Wi-Fi can't reach the dev server (network isolation). Use a
  hotspot or home Wi-Fi.
- Alert history stores timestamps but not *who* acknowledged or resolved (NFR-09, Phase 2).
- FR-18 region filter and FR-19 custom date range are only partly built.

---

## 1.0.0 · 9 Dec 2026: First complete MVP

### Added
- Sign-in with three roles (Planner, Store Manager, Operations Head); role and location rules
  enforced by the server on every request.
- Dashboard: 6 KPI cards vs 30 days ago, 90-day value trend, health by category, stock by
  location, top 5 at-risk items.
- Inventory explorer: search, filter, sort, paginate, filters kept in the URL, CSV export
  (formula-injection safe).
- Product drill-down: stock per location, days of cover, suggested reorder, movement history.
- Alerts: low / out-of-stock / overstock raised automatically every 5 minutes; acknowledge and
  resolve with role rules; 24 h cooldown after a manual resolve.
- AI Insights: daily summary and Q&A grounded in the user's own data, offline writer by default,
  optional Claude provider with automatic fallback.
- Accessibility: WCAG 2.2 AA, checked by axe in the test suite.
- Documentation: README, architecture, API guide, AI feature guide, 9 deliverables, user stories,
  presentation decks and the SDLC deck pack.

### Changed (during 1.0 stabilisation)
- Demo accounts removed from the sign-in page (still documented in the README).
- Dev server reachable from other devices on the network (`host: true`).

### Fixed
- BUG-05 (P1): resolved alerts re-appeared within 5 minutes. Fixed with a 24 h cooldown.
- BUG-10 (P1): sign-in failed for emails with capital letters. Emails are now stored lowercase.
- BUG-01 to BUG-04, BUG-06 to BUG-09: see
  [deliverable 06 §4.2](docs/deliverables/06-qa-test-plan-and-reconciliation.md#42-bugs-found-during-development-and-testing).

### Upgrade steps
First install: see [README](README.md#getting-started).

---

### Template for the next release

```markdown
## X.Y.Z · DD Mon YYYY: One-line theme
### Added / Changed / Fixed / Removed
- What changed, in user terms (link the FR, story or bug id)
### Upgrade steps
- Commands, migrations, reseed needed? Config changes?
### Known issues
- Anything users should know before upgrading
```
