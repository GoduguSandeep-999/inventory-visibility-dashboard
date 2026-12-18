// SDLC phase 2: Requirements. Sources: deliverables 02 (SRS + KPI dictionary) and 02a (user stories).
const { createDeck, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 2, docId: 'IVD-SDLC-02', docTitle: 'Software Requirements Specification' });
  const { content, text } = d;

  await d.titleSlide({
    title: 'Software Requirements Specification',
    subtitle: 'Users, functional and non-functional requirements, KPI definitions and user stories with acceptance criteria',
    notes: 'The requirements phase turns the approved charter into testable requirements. Every requirement here traces to a user story and to automated tests.',
  });

  await d.docControl({
    purpose: 'Define what the system must do (functional), how well it must do it (non-functional), how each KPI is calculated, and the acceptance criteria used to accept each feature.',
    audience: 'Product owner, planners, store managers, finance, QA, developer',
    sources: ['02 SRS and KPI Dictionary', '02a User Stories and Acceptance Criteria'],
    related: ['IVD-SDLC-01 Project Charter', 'IVD-SDLC-03 System Design', 'IVD-SDLC-05 Test Summary Report'],
  });

  d.section('Users');
  let s = content('User personas and what each role needs', null, 'Three personas, each mapped to a role in the system.');
  await d.cards(s, [
    { icon: 'FaClipboardList', head: 'Inventory Planner', color: '3E7CD8', body: ['Goal: keep every location in stock without over-ordering', 'Pain: finds shortages too late; builds reports by hand', 'Sees all locations; can resolve alerts'] },
    { icon: 'FaStore', head: 'Store Manager', color: '2E9E6B', body: ['Goal: know what their own store is about to run out of', 'Pain: cannot see own stock status at a glance', 'Sees own store only; can acknowledge alerts'] },
    { icon: 'FaUserTie', head: 'Operations Head', color: '7B5CC4', body: ['Goal: overall health, trends and cash tied up in stock', 'Pain: no single, trusted set of numbers', 'Sees all locations; can resolve alerts'] },
  ], { cols: 3, h: 3.0, bodySize: 13 });
  d.table(s, ['Capability', 'Planner', 'Store Manager', 'Operations Head'], [
    ['See locations', 'All', 'Own location only', 'All'],
    ['Dashboard, inventory, product, export, AI', 'All / chosen location', 'Own location', 'All / chosen location'],
    ['Acknowledge alert', 'Yes', 'Yes (own location)', 'Yes'],
    ['Resolve alert', 'Yes', 'No', 'Yes'],
    ['Approve transfers; import; Admin pages (v1.4)', 'Yes', 'No (sees own-store suggestions)', 'Yes'],
  ], { y: 4.8, colW: [4.13, 2.6, 2.8, 2.6], rowH: 0.35, fontSize: 12 });

  d.section('Functional requirements');
  s = content('Functional requirements (FR-01 to FR-28)', null, 'All 28 built. FR-20 to FR-28 were added in v1.4; FR-13 (PDF) and FR-18 (region filter) were completed in v1.4, and FR-14 (backorders) and FR-19 (custom date range) in v1.5 (Phase 2), which also added the stockout-rate KPI card.');
  d.table(s, ['ID', 'Requirement', 'Status', 'ID', 'Requirement', 'Status'], [
    ['FR-01', 'Sign in; sessions expire (8 h)', 'Built', 'FR-15', 'AI daily summary', 'Built'],
    ['FR-02', 'Multi-location stock: on hand, reserved, available', 'Built', 'FR-16', 'AI questions answered from system data', 'Built'],
    ['FR-03', 'Status: Healthy, Low, Out of stock, Overstock', 'Built', 'FR-17', '"Review before acting" label on AI output', 'Built'],
    ['FR-04', '7 KPI cards with change vs 30 days (v1.5)', 'Built', 'FR-18', 'Region filter (North / South / East / West / Central)', 'Built v1.4'],
    ['FR-05', 'Trend, category and location charts', 'Built', 'FR-19', 'Custom date range: presets or any from–to dates', 'Built v1.5'],
    ['FR-06', 'Top 5 at-risk items with actions', 'Built', 'FR-20', 'Home page with "Needs action today" (added v1.4)', 'Built v1.4'],
    ['FR-07', 'SKU search by name or code', 'Built', 'FR-21', 'Suggested transfers; approve updates stock (added v1.4)', 'Built v1.4'],
    ['FR-08', 'Filter, sort, paginate', 'Built', 'FR-22', 'Purchase-order draft by supplier, Excel / CSV (added v1.4)', 'Built v1.4'],
    ['FR-09', 'Product drill-down, days of cover, reorder qty', 'Built', 'FR-23', 'Reports: Print / Save as PDF (added v1.4)', 'Built v1.4'],
    ['FR-10', 'Automatic stock alerts (every 5 min)', 'Built', 'FR-24', 'Import stock from CSV / Excel with preview (added v1.4)', 'Built v1.4'],
    ['FR-11', 'Acknowledge / resolve with role rules', 'Built', 'FR-25', 'Alert notifications: email, webhook or outbox (added v1.4)', 'Built v1.4'],
    ['FR-12', 'CSV and Excel export of the filtered view', 'Built', 'FR-26', 'Activity log of user actions (added v1.4)', 'Built v1.4'],
    ['FR-13', 'PDF export (Reports page: Print / Save as PDF)', 'Built v1.4', 'FR-27', 'Stock ageing: DIO, value in slow stock (added v1.4)', 'Built v1.4'],
    ['FR-14', 'Backorder tracking (Act → Backorders)', 'Built v1.5', 'FR-28', 'Regions summary, click to filter (added v1.4)', 'Built v1.4'],
  ], { colW: [0.72, 3.88, 1.05, 0.72, 4.66, 1.1], rowH: 0.35, fontSize: 10.5, statusCols: [2, 5] });

  s = content('Non-functional requirements', null, 'Each NFR states how it is measured. All 13 are met: NFR-02, the source data sync, was met in v1.5; it is tested against a simulated feed and a fake HTTP endpoint, and still has to be checked against the real ERP.');
  d.table(s, ['ID', 'Category', 'Requirement', 'Measured by', 'Status'], [
    ['NFR-01', 'Data freshness', 'Current data on load; Refresh; "updated X ago"', 'Cache 30 s; alerts every 5 min', 'Built'],
    ['NFR-02', 'Data freshness: source', 'ERP / WMS data synced every 15 min', 'Sync job (v1.5); stale banner after 30 min', 'Built v1.5'],
    ['NFR-03', 'Performance: load', 'Login screen loads quickly', 'Main bundle 86 kB compressed', 'Built'],
    ['NFR-04', 'Performance: API', 'Inventory < 200 ms; KPIs < 1.5 s', 'Measured ~85 ms and ~0.22 s', 'Built'],
    ['NFR-05', 'Security: login', 'Hashed passwords; expiring tokens; generic errors', 'bcrypt; JWT HS256 in httpOnly cookie', 'Built'],
    ['NFR-06', 'Security: access', 'Role and location checks on every request', 'API tests for forbidden cases', 'Built'],
    ['NFR-07', 'Security: input', 'All input validated; one error format', 'Zod; { error: { code, message } }', 'Built'],
    ['NFR-08', 'AI cost / abuse', 'Per-user AI rate limit', '20 requests per minute', 'Built'],
    ['NFR-09', 'Audit logging', 'Who did what, and when', 'Activity log (AuditLog table), v1.4', 'Built'],
    ['NFR-10', 'Accessibility', 'WCAG 2.2 AA', 'axe: 0 violations, in npm test', 'Built'],
    ['NFR-11', 'Responsiveness', 'Desktop, tablet and phone', '1440, 1100, 768, 375 px', 'Built'],
    ['NFR-12', 'Reliability: AI', 'Works with no key; falls back if LLM fails', 'Tested', 'Built'],
    ['NFR-13', 'Maintainability', 'Typed code, tests, documentation', '368 tests; strict TypeScript', 'Built'],
  ], { colW: [0.95, 1.95, 4.2, 3.73, 1.3], rowH: 0.37, fontSize: 11.5, statusCols: [4] });

  d.section('KPI dictionary');
  s = content('KPI dictionary: one formula for every number', null, 'Thresholds are proposals for Finance and Operations to confirm.');
  d.table(s, ['KPI', 'Business formula', 'Proposed alert threshold'], [
    ['Total stock value', 'Sum of quantity on hand x unit cost', 'Review if change > 20% vs last period'],
    ['Available stock', 'On hand - reserved (never below 0)', '-'],
    ['Low-stock items', '0 < available <= reorder point', 'High if available <= half the reorder point'],
    ['Out-of-stock items', 'Available = 0', 'Always High'],
    ['Overstock items', 'On hand > max stock', 'Medium if > 1.5 x max, else Low'],
    ['Inventory turnover', 'COGS in 30 days / average daily stock value x 365 / 30', 'Investigate if < 8 times a year (now 17)'],
    ['Days of cover', 'Available / average daily units sold (30 days)', '7 days or less = at risk'],
    ['Suggested reorder', 'If low: max - available, in packs of 5 (min 5)', '-'],
    ['Stockout rate (7th KPI card, v1.5)', 'Out-of-stock positions / stocked positions x 100', 'Investigate if > 3% (now 120 / 2,253 = 5.3%)'],
    ['Days of inventory (DIO), added v1.4', 'Stock value / (COGS in 30 days / 30)', 'Review if rising (now 19.9 days)'],
    ['Value tied up in slow stock, added v1.4', 'Stock value of items with > 90 days of cover or no sales in 30 days', 'Review monthly (now ₹73,26,131, 13.8%)'],
  ], { colW: [2.9, 5.1, 4.13], rowH: 0.43, fontSize: 11.5 });

  s = content('Stock status rules (checked in this order)', null, 'Status is calculated, never stored, so it cannot go out of date. The same rule feeds every page, the alerts and the AI.');
  const rules = [
    ['Out of stock', 'Available = 0', 'Reorder or transfer now', 'C0453B', 'FaTimesCircle'],
    ['Low stock', 'Available <= reorder point', 'Plan a reorder', 'C9801F', 'FaExclamationTriangle'],
    ['Overstock', 'On hand > max stock', 'Pause reorders; move stock', '7B5CC4', 'FaLayerGroup'],
    ['Healthy', 'Everything else', 'No action', '2E9E6B', 'FaCheckCircle'],
  ];
  await d.cards(s, rules.map(([head, rule, act, color, icon]) => ({ head, color, icon, body: [`Rule: ${rule}`, `Action: ${act}`] })),
    { cols: 4, h: 2.4, bodySize: 13.5 });
  d.callout(s, 'Boundaries are tested: available = reorder point is Low; on hand = max is Healthy; max + 1 is Overstock; reserved >= on hand is Out of stock.', { y: 4.3, h: 0.8, size: 13.5 });
  d.callout(s, 'Example: available 7, reorder point 14, max 120 gives "Low stock (High severity)" and a suggested reorder of 110 units.', { y: 5.3, h: 0.8, size: 13.5, color: H.dk2 });

  d.section('User stories');
  s = content('User stories: 20 stories in 7 epics', null, 'Each story has a priority, a linked FR, Given / When / Then acceptance criteria and the tests that prove it.');
  d.stats(s, [
    { value: '20', label: 'user stories with acceptance criteria' },
    { value: '20', label: 'built and tested (the last two, US-19 and US-20, in v1.5)', color: '2E9E6B' },
    { value: '0', label: 'open: backorders and the custom date range were built in v1.5', color: 'C9801F' },
    { value: '106', label: 'test references, all verified to exist', color: H.dk2 },
  ], { h: 1.4 });
  d.table(s, ['Epic', 'Stories', 'Examples'], [
    ['A  Access and security', 'US-01, US-02', 'Sign in securely; see only the data my role allows'],
    ['B  Dashboard', 'US-03 to US-05', 'Stock health at a glance; 90-day trends; top 5 at risk'],
    ['C  Inventory and products', 'US-06 to US-09, US-13', 'Find a product; filter and sort; days of cover; export to Excel'],
    ['D  Alerts', 'US-10 to US-12', 'Automatic alerts; acknowledge; resolve without it bouncing back'],
    ['E  AI Insights', 'US-14 to US-16', 'Daily summary; ask in plain English; answer even if the AI fails'],
    ['F  Quality for every user', 'US-17', 'Use with a keyboard or screen reader'],
    ['G  Phase 2 candidates', 'US-18 to US-20', 'PDF export and region (v1.4); backorders and custom date range (v1.5)'],
    ['v1.4 additions', 'FR-20 to FR-28', 'Home, transfers, PO drafts, reports, import, notifications, activity log, ageing, regions'],
  ], { y: 3.25, colW: [3.0, 2.6, 6.53], rowH: 0.4, fontSize: 12 });

  s = content('Example story with acceptance criteria', null, 'Acceptance criteria are written so a reviewer can check them by hand, and each one is also covered by a named automated test.');
  d.card(s, 0.6, 1.6, 12.13, 1.05, { name: 'Story card', fill: 'F6F8FD' });
  text(s, [
    { text: 'US-12  Resolve an alert, without it bouncing back   ', options: { bold: true, color: H.dk2, fontSize: 15 } },
    { text: 'Must · FR-11 · Built', options: { color: '2E9E6B', bold: true, fontSize: 12, breakLine: true } },
    { text: 'As an Inventory Planner, I want to resolve an alert when the problem is handled, so that the list shows only what still needs attention.', options: { color: MUTED, fontSize: 13 } },
  ], { x: 0.85, y: 1.72, w: 11.7, h: 0.85 });
  const gwt = [
    ['Given', 'an open alert and I am a Planner or Operations Head', '3E7CD8'],
    ['When', 'I click Resolve and confirm', '7B5CC4'],
    ['Then', 'the alert becomes Resolved; resolving it again returns 409', '2E9E6B'],
    ['And', 'it is not raised again for 24 hours, unless the problem gets worse', '2E9E6B'],
    ['And', 'a Store Manager does not see Resolve, and the API refuses it (403)', 'C0453B'],
  ];
  gwt.forEach(([k, v, c], i) => {
    const y = 2.9 + i * 0.6;
    s.addShape(d.S.ROUNDED_RECTANGLE, { x: 0.6, y, w: 1.1, h: 0.46, rectRadius: 0.06, fill: { color: c }, line: { type: 'none' }, objectName: `${k} tag` });
    text(s, k, { x: 0.6, y, w: 1.1, h: 0.46, fontSize: 13, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
    text(s, v, { x: 1.9, y, w: 10.8, h: 0.46, fontSize: 14, color: H.dk1, valign: 'middle' });
  });
  d.callout(s, 'Proved by: alerts.api.test > resolve rules and 409 on repeat · stockRules.test > 24-hour cooldown · alerts.test > Manager sees no Resolve button', { y: 6.05, h: 0.65, color: H.dk2 });

  s = content('Traceability: requirement to story to test', null, 'Every built FR has at least one story and at least one automated test. Full matrix in 02a.');
  d.table(s, ['Requirement', 'User story', 'Proved by (examples)', 'Status'], [
    ['FR-01 Sign in', 'US-01', 'auth.api.test, LoginPage.test', 'Built'],
    ['RBAC matrix', 'US-02', 'inventory.api.test, alerts.api.test, ai.api.test', 'Built'],
    ['FR-03 Status rules', 'US-09', 'stockRules.test (boundaries)', 'Built'],
    ['FR-04 to FR-06 Dashboard', 'US-03 to US-05', 'dashboard.api.test, DashboardPage.test', 'Built'],
    ['FR-07, FR-08 Search and filters', 'US-06, US-07', 'inventory.api.test, inventoryParams.test', 'Built'],
    ['FR-09 Product drill-down', 'US-08', 'products.api.test, calculations.test', 'Built'],
    ['FR-10, FR-11 Alerts', 'US-10 to US-12', 'stockRules.test, alerts.api.test, alerts.test', 'Built'],
    ['FR-12 CSV export', 'US-13', 'inventory.api.test, calculations.test (injection)', 'Built'],
    ['FR-15 to FR-17 AI', 'US-14 to US-16', 'ai.test, ai.api.test, ai.test.tsx', 'Built'],
    ['NFR-10 Accessibility', 'US-17', 'a11y.test.tsx (axe)', 'Built'],
    ['FR-13 PDF, FR-18 Region', 'US-18, US-20', 'reports.test.tsx, analytics.api.test, inventory.api.test', 'Built'],
    ['FR-20 to FR-28 (added v1.4)', '-', 'transfers, purchaseOrders, import, notifications, audit .api.test; page tests', 'Built'],
    ['FR-14 Backorders, FR-19 Date range (v1.5)', 'US-19, US-20', 'backorders.api.test, phase2.api.test, PeriodPicker.test', 'Built'],
  ], { colW: [3.3, 2.0, 5.33, 1.5], rowH: 0.37, fontSize: 11.5, statusCols: [3] });

  await d.criteria({
    entry: [
      'Project charter approved (IVD-SDLC-01)',
      'Stakeholders available for requirement interviews',
      'Scope and Phase 2 list agreed',
    ],
    exit: [
      'Every FR and NFR has an ID, a status and a measure',
      'RBAC matrix agreed for all three roles',
      'KPI formulas written; thresholds sent to Finance',
      '20 user stories with Given / When / Then criteria',
      'Traceability from FR to story to test is complete',
      'Product, Finance and Operations review the SRS',
    ],
  });

  await d.signoff({
    statement: 'By approving, reviewers confirm these requirements, KPI formulas and acceptance criteria are the basis for design, build and acceptance testing.',
    rows: [['Meera', 'Product owner'], ['[Name]', 'Finance (KPI formulas)'], ['[Name]', 'Operations / planning lead'], ['Sandeep Godugu', 'Author']],
  });

  return d.save('02-Requirements-SRS.pptx');
};
