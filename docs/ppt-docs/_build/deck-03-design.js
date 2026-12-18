// SDLC phase 3: Design. Sources: ARCHITECTURE.md, API.md, AI_FEATURE.md, deliverables 03 and 04.
const { createDeck, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 3, docId: 'IVD-SDLC-03', docTitle: 'System and Solution Design' });
  const { content, text } = d;
  const T = d.P.color;

  await d.titleSlide({
    title: 'System and Solution Design',
    subtitle: 'Architecture, data model, API, security, user interface and the key design decisions behind them',
    notes: 'The design phase decides how the requirements will be met. Detailed specifications live in ARCHITECTURE.md, API.md, AI_FEATURE.md and deliverables 03 and 04.',
  });

  await d.docControl({
    purpose: 'Describe the high-level architecture, data design, interfaces, security controls and UI layout, so that the build can start and a reviewer can check that every requirement has a design.',
    audience: 'Mentor, technical reviewers, future maintainers, QA',
    sources: ['ARCHITECTURE.md', 'API.md and AI_FEATURE.md', '03 Data Dictionary and Sync', '04 UI Dashboard Specification'],
    related: ['IVD-SDLC-02 Requirements', 'IVD-SDLC-04 Implementation Report'],
  });

  d.section('Architecture');
  let s = content('High-level architecture', null, 'Three tiers: React web app, Express API with all business logic in services, and a database through Prisma (SQLite in development, PostgreSQL 16 in production since v1.5). The AI service reuses the same services, so it sees the same numbers as the pages. Two scheduled jobs call the same services: the alert sync every 5 minutes and, when switched on, the ERP / WMS data sync every 15 minutes.');
  d.diagram(s, [
    { id: 'ui', x: 0.6, y: 1.75, w: 2.45, h: 1.5, head: 'Web app (browser)', sub: 'React 18 + TypeScript\nTanStack Query cache\nRecharts, Tailwind', color: '3E7CD8' },
    { id: 'mw', x: 4.1, y: 1.75, w: 2.6, h: 1.5, head: 'API middleware', sub: 'helmet, CORS, JSON\nrequireAuth (cookie or Bearer)\nrequireRole', color: H.dk2 },
    { id: 'rt', x: 7.5, y: 1.75, w: 2.4, h: 1.5, head: 'Routes', sub: 'Validate (Zod)\nApply location scope\nCall a service', color: H.dk2 },
    { id: 'sv', x: 10.4, y: 1.75, w: 2.33, h: 1.5, head: 'Services', sub: 'Stock rules, KPIs, alerts,\ninventory, transfers, POs,\nbackorders, forecast, sync,\nimport, analytics, audit,\nnotifications', color: T, subSize: 9 },
    { id: 'db', x: 10.4, y: 4.15, w: 2.33, h: 1.2, head: 'Database (Prisma)', sub: 'SQLite in development;\nPostgreSQL 16 in production', color: '2E9E6B' },
    { id: 'ai', x: 7.5, y: 4.15, w: 2.4, h: 1.2, head: 'AI service', sub: 'interpret, fetch facts,\nwrite', color: '7B5CC4' },
    { id: 'mock', x: 4.1, y: 3.95, w: 2.6, h: 0.75, head: 'Offline assistant', sub: 'default, no key', color: '7B5CC4', headSize: 12 },
    { id: 'llm', x: 4.1, y: 4.9, w: 2.6, h: 0.75, head: 'Claude (optional)', sub: 'Anthropic API', color: '7B5CC4', headSize: 12, dash: true },
    { id: 'job', x: 0.6, y: 4.15, w: 2.7, h: 1.2, head: 'Scheduled jobs', sub: 'alert sync every 5 min,\nnotifies new High alerts;\nERP / WMS sync every 15 min', color: 'C9801F' },
  ], [
    ['ui', 'mw', 'JWT in httpOnly cookie'], ['mw', 'rt'], ['rt', 'sv'], ['sv', 'db', 'Prisma queries'],
    ['rt', 'ai'], ['ai', 'mock', '', { dx: 0 }], ['ai', 'llm'],
  ]);
  // job -> services: route along the bottom
  s.addShape(d.S.LINE, { x: 3.3, y: 5.85, w: 8.25, h: 0, line: { color: 'C9801F', width: 1.5, dashType: 'dash' }, objectName: 'Job path' });
  s.addShape(d.S.LINE, { x: 1.95, y: 5.35, w: 0, h: 0.5, line: { color: 'C9801F', width: 1.5, dashType: 'dash' }, objectName: 'Job path' });
  s.addShape(d.S.LINE, { x: 1.95, y: 5.85, w: 1.35, h: 0, line: { color: 'C9801F', width: 1.5, dashType: 'dash' }, objectName: 'Job path' });
  s.addShape(d.S.LINE, { x: 11.55, y: 5.35, w: 0, h: 0.5, flipV: true, line: { color: 'C9801F', width: 1.5, dashType: 'dash', endArrowType: 'triangle' }, objectName: 'Job path' });
  text(s, 'both jobs call the same services (syncAlerts, runSync)', { x: 4.1, y: 5.9, w: 6, h: 0.3, fontSize: 10, italic: true, color: MUTED });
  d.callout(s, 'Rule of the design: the UI hides what a role cannot do, but the API enforces it. Every stock endpoint resolves the location scope before it queries.', { y: 6.3, h: 0.55, color: H.dk2 });

  s = content('Technology stack and why it was chosen', null, 'Mainstream, typed and testable choices that a future maintainer can pick up quickly.');
  await d.cards(s, [
    { icon: 'FaReact', head: 'Frontend', body: ['React 18, TypeScript, Vite', 'Tailwind design system', 'TanStack Query for server data', 'Recharts charts; React Router'] },
    { icon: 'FaNodeJs', head: 'Backend', body: ['Node.js + Express, TypeScript', 'Zod validation of every input', 'JWT in httpOnly cookie, bcrypt', 'helmet, CORS, rate limit', 'exceljs (Excel), nodemailer (email)'] },
    { icon: 'FaDatabase', head: 'Data', body: ['SQLite file in development', 'PostgreSQL 16 in production (v1.5)', 'Prisma ORM and migrations', 'Deterministic 90-day seed'] },
    { icon: 'FaRobot', head: 'GenAI', body: ['AIProvider interface', 'Offline assistant by default', 'Claude via the Anthropic SDK', 'Automatic fallback on failure'] },
    { icon: 'FaVial', head: 'Quality', body: ['Vitest unit and UI tests', 'Supertest API tests on a test DB', 'axe-core accessibility checks', 'Strict TypeScript'] },
    { icon: 'FaCodeBranch', head: 'Delivery', body: ['npm workspaces monorepo', 'One command each: dev, test, seed, build', 'Git + GitHub (private)', 'Docker Compose: app, PostgreSQL, Caddy (v1.5)'] },
  ], { cols: 3, bodySize: 12.5 });

  d.section('Data design');
  s = content('Data model (entity relationships)', null, 'Eleven tables: AuditLog and Notification added in v1.4; Backorder, SyncRun and SyncRejection in v1.5. Status is derived from four numbers on an inventory item; movements are signed changes, which lets the app rebuild stock on any past day.');
  const ent = (id, x, y, head, fields, color, w = 3.0, h = 1.4) => ({ id, x, y, w, h, head, sub: fields, color, align: 'left', valign: 'top', subSize: 10, headSize: 13 });
  d.diagram(s, [
    ent('loc', 0.6, 1.6, 'Location', 'id, name, type (Warehouse / Store),\ncity, region', '1F8FA0'),
    ent('item', 5.15, 1.6, 'InventoryItem', 'quantityOnHand, quantityReserved,\nreorderPoint, maxStock, lastUpdated\nunique (product, location)', H.dk2),
    ent('prod', 9.73, 1.6, 'Product', 'sku (unique), name, category,\nunitCost, unitPrice, supplier', '1F8FA0'),
    ent('user', 0.6, 3.65, 'User', 'name, email (unique, lowercase),\npasswordHash (bcrypt), role,\nlocationId (Managers)', '7B5CC4'),
    ent('alert', 5.15, 3.65, 'Alert', 'type, severity, status\n(Open / Acknowledged / Resolved),\ncreatedAt, resolvedAt', 'C0453B'),
    ent('mov', 9.73, 3.65, 'StockMovement', 'type (Inbound / Outbound / Transfer /\nAdjustment), signed quantity,\ntimestamp, reference (TRF-, IMP-)', '2E9E6B'),
    ent('audit', 0.6, 5.2, 'AuditLog (v1.4)', 'userName, role, action, entity, summary,\ndetails, createdAt: the Activity log', '4F6BA8', 3.88, 0.85),
    ent('notif', 4.725, 5.2, 'Notification (v1.4)', 'channel (Email / Webhook / Outbox), recipient,\nsubject, body, status (Sent / Failed / Logged)', 'C9801F', 3.88, 0.85),
    { ...ent('v15', 8.85, 5.2, 'Backorder · SyncRun · SyncRejection (v1.5)', 'orders waiting (product, location, qty, status);\nsync runs; refused rows with the reason', '1F8FA0', 3.88, 0.85), headSize: 10.5 },
  ], [
    ['loc', 'item', 'holds  1 : many'], ['prod', 'item', 'stocked as  1 : many'], ['item', 'alert', 'raises  1 : many'],
    ['loc', 'user', 'manages  0..1 : many'], ['prod', 'mov', 'records  1 : many'],
  ]);
  text(s, 'Demo volumes: 18 locations · 180 products · 2,253 inventory items · 214,034 movements (90 days) · 710 alerts · 89 backorders (64 open) · 20 users (Planner, Ops Head, a manager per location). 5 warehouses stock all 180 products; each of 13 stores carries its own range (79 to 150). AuditLog, Notification and the sync tables start empty; Backorder links to a product and a location.', { x: 0.6, y: 6.2, w: 12.13, h: 0.6, fontSize: 11, color: MUTED, align: 'center' });

  s = content('Data rules and integrity controls', null, 'Controls that stop bad data getting into the numbers.');
  d.table(s, ['Rule', 'Where it is enforced', 'Why'], [
    ['One row per product per location', 'Database unique constraint', 'No duplicate stock records'],
    ['0 <= reserved <= on hand; on hand never below 0', 'Stock rules + seed + validation', 'Impossible quantities never shown'],
    ['Status, available, days of cover are derived', 'services/stockRules.ts (pure functions)', 'Cannot go out of date; one rule everywhere'],
    ['Movements are signed; a transfer is two rows', 'Seed and StockMovement model', 'Transfers balance to 0; history can be rebuilt'],
    ['Enum-like text fields checked in code', 'domain/constants.ts + Zod', 'SQLite has no enum type'],
    ['Emails stored lowercase; passwords hashed', 'Seed and login service', 'Case-insensitive login; no plain passwords'],
    ['Alert changes written in one transaction', 'alertService.syncAlerts', 'A failed sync leaves alerts unchanged'],
    ['Approved transfer: 2 movements (TRF-), stock, alerts, log in one transaction (v1.4)', 'Transfer service', 'Stock never half-moved'],
    ['Import applies only with 0 errors in the preview (v1.4)', 'Import service (IMP- adjustments)', 'A bad file changes nothing'],
    ['Sync loads a source row once; bad rows are kept with the reason (v1.5)', 'Sync service, one transaction per run', 'Re-runs are safe; bad data never moves the numbers'],
  ], { colW: [4.4, 3.9, 3.83], rowH: 0.46, fontSize: 12 });

  d.section('Interfaces');
  s = content('REST API design (40 endpoints)', null, 'All endpoints except login and health need the session: the httpOnly cookie ivd_token set at sign-in (v1.4), or a Bearer header for API clients and tests. Pagination: page and pageSize (1 to 100). Errors: { error: { code, message } }. The region param applies to inventory, export, KPIs and trends; days (30 / 60 / 90) or from + to (v1.5) to trends and product movements. The right-hand column lists the endpoints added in v1.4; the eight marked (v1.5) were added in release 1.5 for the forecast, backorders and the data sync.');
  d.table(s, ['Method', 'Path', 'Purpose', 'Method', 'Path', 'Purpose'], [
    ['POST', '/auth/login', 'Sign in; sets the session cookie', 'POST', '/auth/logout', 'Sign out; clears the cookie'],
    ['GET', '/auth/me', 'Restore a session', 'GET', '/inventory/export.xlsx', 'Excel of the filtered view'],
    ['GET', '/dashboard/kpis', 'KPI cards + top 5 at risk', 'GET', '/transfers/suggestions', 'Suggested surplus-to-shortage moves'],
    ['GET', '/dashboard/trends', 'Trend (presets or from–to), category, location', 'POST', '/transfers', 'Approve a transfer (one transaction)'],
    ['GET', '/inventory', 'Filter, sort, paginate', 'GET', '/purchase-orders/draft', 'Draft orders by supplier'],
    ['GET', '/inventory/export', 'CSV of the filtered view', 'GET', '/purchase-orders/draft.xlsx', 'Draft as Excel'],
    ['GET', '/products/:id', 'Product + stock per location', 'GET', '/purchase-orders/draft.csv', 'Draft as CSV'],
    ['GET', '/products/:id/movements', 'Daily + recent movements (any dates)', 'GET', '/notifications', 'Notification history'],
    ['GET', '/alerts', 'Alerts + summary counts', 'GET', '/notifications/settings', 'Channel status'],
    ['PATCH', '/alerts/:id', 'Acknowledge or resolve', 'POST', '/notifications/test', 'Send a test notification'],
    ['GET', '/locations', 'Locations you may see', 'GET', '/audit', 'Activity log'],
    ['GET', '/categories', 'Product categories', 'GET', '/import/template.csv', 'Import template'],
    ['GET', '/ai/status', 'Active AI provider', 'POST', '/import/stock', 'Preview or apply a stock file'],
    ['POST', '/ai/summary', 'Daily summary', 'GET', '/analytics/aging', 'Stock ageing, DIO, slow stock'],
    ['POST', '/ai/ask', 'Answer a question', 'GET', '/analytics/regions', 'Value by region'],
    ['GET', '/health', 'Database, version, uptime', 'GET', '/status/freshness', 'Data last updated (and the sync)'],
    ['GET', '/products/:id/forecast', '28-day forecast (v1.5)', 'GET', '/sync/status', 'Sync on / off, last success (v1.5)'],
    ['POST', '/inventory/:id/apply-forecast', 'Apply suggested levels (v1.5)', 'GET', '/sync/runs', 'Sync run history (v1.5)'],
    ['GET', '/backorders', 'Open backorders + summary (v1.5)', 'GET', '/sync/rejections', 'Refused rows + reason (v1.5)'],
    ['POST', '/backorders/:id/fulfil', 'Fulfil a backorder (v1.5)', 'POST', '/sync/run', 'Run one sync now (v1.5)'],
  ], { colW: [0.72, 2.45, 2.9, 0.72, 2.45, 2.89], rowH: 0.228, fontSize: 9 });
  d.callout(s, 'Status codes: 200, 400 validation, 401 no / expired session, 403 wrong role or location, 404 not found (or not yours), 409 already resolved, 429 AI rate limit, 500.', { y: 6.55, h: 0.36, size: 10.5, color: H.dk2 });

  d.section('Security');
  s = content('Security design', null, 'Defence in depth: authentication, server-side authorisation, validation, safe output, and AI-specific controls.');
  await d.cards(s, [
    { icon: 'FaKey', head: 'Authentication', color: H.dk2, body: ['bcrypt password hashes', 'JWT (HS256) that expires (8 h)', 'httpOnly, SameSite=Strict cookie (v1.4); token not stored in the browser', 'Generic login errors; equal timing'] },
    { icon: 'FaUserShield', head: 'Authorisation', color: '7B5CC4', body: ['Role + location checked on every request', 'resolveLocationScope in one place', 'Auth applied by route mount order'] },
    { icon: 'FaFilter', head: 'Input and output', color: '1F8FA0', body: ['Zod on every query and body', 'Body size cap; helmet headers; CORS', 'CSV formula injection neutralised'] },
    { icon: 'FaRobot', head: 'AI controls', color: 'C9801F', body: ['Model sees only permitted locations', 'Question treated as data, not instructions', 'Plain-text output; 20 requests / min'] },
  ], { cols: 4, bodySize: 12.5, h: 3.4 });
  d.callout(s, 'Done in v1.4: httpOnly cookie session and an activity log. Done in v1.5: PostgreSQL and HTTPS (Caddy) in the Docker setup, run and tested on a test machine (18 Dec 2026). Still before production: a shared rate limiter and running that stack on a company server.', { y: 5.3, h: 0.75, color: 'C0453B' });

  s = content('Access model: a manager for every location', null, 'Users are linked to a location, never to products; one server function turns role + location into what each person sees (D-09, D-21).');
  d.diagram(s, [
    { id: 'pl', x: 0.6, y: 1.75, w: 2.9, h: 1.0, head: 'Inventory Planner', sub: 'Sandeep · no location', color: H.dk2 },
    { id: 'oh', x: 0.6, y: 2.95, w: 2.9, h: 1.0, head: 'Operations Head', sub: 'Hinata · no location', color: H.dk2 },
    { id: 'mg', x: 0.6, y: 4.15, w: 2.9, h: 1.4, head: 'Store Managers (18)', sub: 'one per location, locationId set\nKakashi (Mumbai WH) · Naruto (Bengaluru)\n… Rock Lee (Guwahati)', color: '7B5CC4', subSize: 9.5 },
    { id: 'sc', x: 4.5, y: 1.75, w: 2.9, h: 3.8, head: 'resolveLocationScope', sub: 'runs on every stock request\n\nrole + locationId come from\nthe signed session, never\nfrom the browser\n\nanother location → 403', color: T },
    { id: 'all', x: 8.4, y: 1.75, w: 2.0, h: 1.5, head: 'All 18 locations', sub: 'any location or region\n2,253 stock lines', color: '2E9E6B' },
    { id: 'own', x: 8.4, y: 4.05, w: 2.0, h: 1.5, head: 'Own location only', sub: '180 lines at a warehouse;\n79–150 at a store', color: '2E9E6B' },
    { id: 'pr', x: 11.0, y: 1.75, w: 1.73, h: 3.8, head: 'Products', sub: 'reached through\nInventoryItem\n(what the location\nstocks)', color: '3E7CD8', subSize: 10 },
  ], [
    ['pl', 'sc'], ['oh', 'sc'], ['mg', 'sc'],
    ['sc', 'all', 'Planner, Ops Head'], ['sc', 'own', 'Manager'], ['all', 'pr'], ['own', 'pr'],
  ]);
  d.callout(s, 'Adding a location = add it and its manager to the seed data; no code change. The seed refuses a location without exactly one manager, and a test signs in as all 18 managers (TC-65).', { y: 5.8, h: 0.6, size: 12 });

  s = content('GenAI design: grounded by construction', null, 'The model never decides which numbers to use. The server does, and the answer shows that data.');
  d.flow(s, [
    { head: 'Interpret', body: ['Question matched to a known intent (e.g. "will run out this week")', 'Off-topic questions are declined and never sent to the model'] },
    { head: 'Fetch facts', body: ['Server runs the same services as the pages', 'Only locations the user may see', 'Max 25 rows per answer'] },
    { head: 'Write', body: ['Offline templates, or Claude with the facts as context', 'If Claude fails, the offline assistant answers'] },
    { head: 'Show evidence', body: ['"Based on N items" expands to the exact data', 'Which assistant wrote it', '"AI-generated: review before acting"'] },
  ], { bodyH: 2.2, bodySize: 13 });
  d.callout(s, 'Tests check grounding: every item named in an answer must exist in the data that was shown.', { y: 5.2, h: 0.7, size: 14 });

  d.section('User interface');
  s = content('UI design: layout and principles', null, 'Calm, data-first layout; colour always paired with an icon and text label.');
  await d.shot(s, 'dashboard.png', 0.6, 1.6, 7.2, 4.5, 'Home screen');
  d.table(s, ['Principle', 'How it is applied'], [
    ['Data first', 'Slate page, white cards, one brand blue'],
    ['Colour has meaning', 'Green, amber, red, purple, always with icon + label'],
    ['Hierarchy', 'Title 24 px, section 18 px, body 14 px; tabular numbers'],
    ['Consistency', '8 px spacing; 12 px card radius'],
    ['Accessible', 'WCAG 2.2 AA; keyboard; focus ring; labels'],
    ['Responsive', 'Sidebar becomes a drawer below tablet width'],
    ['Navigation (v1.4)', 'Menu: Overview · Act · Admin (Admin for Planner, Ops Head only); logo links to Home'],
  ], { x: 8.1, y: 1.6, w: 4.63, colW: [1.45, 3.18], rowH: 0.55, fontSize: 10.5 });
  text(s, 'Home (v1.5, top to bottom): greeting + data freshness; 7 KPI cards; "Needs action today"; value trend (30 / 60 / 90 days or custom dates) + top 5 at risk; health by category + stock by location (top 10, click to drill in); stock ageing; regions.', { x: 0.6, y: 6.2, w: 12.13, h: 0.6, fontSize: 11.5, color: MUTED });

  s = content('Screens and interaction states', null, 'Every data area has loading, empty, error and updating states.');
  await d.shot(s, 'inventory.png', 0.6, 1.6, 3.9, 2.45, 'Inventory screen');
  await d.shot(s, 'alerts.png', 4.72, 1.6, 3.9, 2.45, 'Alerts screen');
  await d.shot(s, 'ai-insights.png', 8.83, 1.6, 3.9, 2.45, 'AI Insights screen');
  [['Inventory explorer', 0.6], ['Alerts center', 4.72], ['AI Insights', 8.83]].forEach(([t, x]) =>
    text(s, t, { x, y: 4.12, w: 3.9, h: 0.3, fontSize: 12, bold: true, color: H.dk2, align: 'center' }));
  d.table(s, ['Loading', 'Empty', 'Error', 'Updating', 'Session expired'], [[
    'Skeleton blocks shaped like the content', 'Icon, title and next step ("Clear filters")', '"Something went wrong" + Try again', 'Old data stays visible with "updating..."', 'Back to login with a message',
  ]], { y: 4.6, colW: [2.43, 2.43, 2.43, 2.42, 2.42], rowH: 0.8, fontSize: 11.5, boldCol0: false });
  d.callout(s, 'Filters live in the URL, so a filtered view can be bookmarked or shared and the back button works.', { y: 6.2, h: 0.55 });

  d.section('Decisions');
  s = content('Key design decisions', null, 'Recorded so a future maintainer knows why, not just what.');
  d.table(s, ['Decision', 'Why'], [
    ['Business logic only in services; routes are ~5 lines', 'Logic is testable without HTTP; one place to change'],
    ['Pure functions for rules and maths', 'Shared by seed, API, alerts and AI, so every page agrees'],
    ['One function for role scoping', 'A Manager cannot see other stores even by editing the URL'],
    ['Alerts synced by a job, 24 h cooldown after resolve', 'Alerts follow current stock without bouncing straight back'],
    ['Seeded simulation instead of random numbers', 'Charts, KPIs and days of cover agree; demos repeat exactly'],
    ['Inventory filtered in memory', 'Status needs cross-column arithmetic; fast at this size (SQL views later)'],
    ['Code-split pages + error boundaries', '58% less JavaScript at login; no blank screen on a crash'],
    ['ERP / WMS sync: 15-minute batch, off by default (v1.5, D-22)', 'Loads movements, not stock levels; a row is never loaded twice'],
    ['Transfers first, then purchase orders (v1.4)', 'Use surplus stock before buying; the PO draft orders only what transfers do not cover'],
    ['Notifications fall back to an in-app outbox (v1.4)', 'Works with no email or webhook configured; nothing is lost'],
    ['Forecast: weekday-seasonal moving average (v1.5, D-23)', 'Explainable and testable; 28 days ahead, 95% service level'],
    ['PostgreSQL through a generated schema; SQLite for development (v1.5, D-24)', 'One schema source; all server tests pass on both databases'],
  ], { colW: [5.4, 6.73], rowH: 0.39, fontSize: 11.5 });

  await d.criteria({
    entry: [
      'Requirements specification reviewed (IVD-SDLC-02)',
      'RBAC matrix and KPI formulas agreed',
      'Technology constraints known (local hosting, optional AI key)',
    ],
    exit: [
      'Architecture, data model and API documented',
      'Every FR has a screen, endpoint or service that meets it',
      'Security controls defined for each threat',
      'UI layout and all interaction states specified',
      'Design decisions recorded with reasons',
      'Mentor design review held',
    ],
  });

  await d.signoff({
    statement: 'By approving, reviewers confirm the design meets the requirements and may be used as the basis for implementation.',
    rows: [['Harish', 'Technical mentor / design reviewer'], ['Meera', 'Product owner'], ['Sandeep Godugu', 'Author']],
  });

  return d.save('03-Design-System-Design.pptx');
};
