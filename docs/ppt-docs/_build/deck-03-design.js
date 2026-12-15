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
  let s = content('High-level architecture', null, 'Three tiers: React web app, Express API with all business logic in services, and SQLite through Prisma. The AI service reuses the same services, so it sees the same numbers as the pages.');
  d.diagram(s, [
    { id: 'ui', x: 0.6, y: 1.75, w: 2.45, h: 1.5, head: 'Web app (browser)', sub: 'React 18 + TypeScript\nTanStack Query cache\nRecharts, Tailwind', color: '3E7CD8' },
    { id: 'mw', x: 4.1, y: 1.75, w: 2.6, h: 1.5, head: 'API middleware', sub: 'helmet, CORS, JSON\nrequireAuth (JWT)\nrequireRole', color: H.dk2 },
    { id: 'rt', x: 7.5, y: 1.75, w: 2.4, h: 1.5, head: 'Routes', sub: 'Validate (Zod)\nApply location scope\nCall a service', color: H.dk2 },
    { id: 'sv', x: 10.4, y: 1.75, w: 2.33, h: 1.5, head: 'Services', sub: 'Stock rules, KPIs,\nalerts, inventory', color: T },
    { id: 'db', x: 10.4, y: 4.15, w: 2.33, h: 1.2, head: 'SQLite database', sub: 'via Prisma ORM', color: '2E9E6B' },
    { id: 'ai', x: 7.5, y: 4.15, w: 2.4, h: 1.2, head: 'AI service', sub: 'interpret, fetch facts,\nwrite', color: '7B5CC4' },
    { id: 'mock', x: 4.1, y: 3.95, w: 2.6, h: 0.75, head: 'Offline assistant', sub: 'default, no key', color: '7B5CC4', headSize: 12 },
    { id: 'llm', x: 4.1, y: 4.9, w: 2.6, h: 0.75, head: 'Claude (optional)', sub: 'Anthropic API', color: '7B5CC4', headSize: 12, dash: true },
    { id: 'job', x: 0.6, y: 4.15, w: 2.7, h: 1.2, head: 'Alert sync job', sub: 'at start-up, then\nevery 5 minutes', color: 'C9801F' },
  ], [
    ['ui', 'mw', 'HTTPS + JWT'], ['mw', 'rt'], ['rt', 'sv'], ['sv', 'db', 'Prisma queries'],
    ['rt', 'ai'], ['ai', 'mock', '', { dx: 0 }], ['ai', 'llm'],
  ]);
  // job -> services: route along the bottom
  s.addShape(d.S.LINE, { x: 3.3, y: 5.85, w: 8.25, h: 0, line: { color: 'C9801F', width: 1.5, dashType: 'dash' }, objectName: 'Job path' });
  s.addShape(d.S.LINE, { x: 1.95, y: 5.35, w: 0, h: 0.5, line: { color: 'C9801F', width: 1.5, dashType: 'dash' }, objectName: 'Job path' });
  s.addShape(d.S.LINE, { x: 1.95, y: 5.85, w: 1.35, h: 0, line: { color: 'C9801F', width: 1.5, dashType: 'dash' }, objectName: 'Job path' });
  s.addShape(d.S.LINE, { x: 11.55, y: 5.35, w: 0, h: 0.5, flipV: true, line: { color: 'C9801F', width: 1.5, dashType: 'dash', endArrowType: 'triangle' }, objectName: 'Job path' });
  text(s, 'alert sync calls the same services (syncAlerts)', { x: 4.1, y: 5.9, w: 6, h: 0.3, fontSize: 10, italic: true, color: MUTED });
  d.callout(s, 'Rule of the design: the UI hides what a role cannot do, but the API enforces it. Every stock endpoint resolves the location scope before it queries.', { y: 6.3, h: 0.55, color: H.dk2 });

  s = content('Technology stack and why it was chosen', null, 'Mainstream, typed and testable choices that a future maintainer can pick up quickly.');
  await d.cards(s, [
    { icon: 'FaReact', head: 'Frontend', body: ['React 18, TypeScript, Vite', 'Tailwind design system', 'TanStack Query for server data', 'Recharts charts; React Router'] },
    { icon: 'FaNodeJs', head: 'Backend', body: ['Node.js + Express, TypeScript', 'Zod validation of every input', 'JWT login, bcrypt passwords', 'helmet, CORS, rate limit'] },
    { icon: 'FaDatabase', head: 'Data', body: ['SQLite file database', 'Prisma ORM and migrations', 'Deterministic 90-day seed', 'Move to PostgreSQL = config change'] },
    { icon: 'FaRobot', head: 'GenAI', body: ['AIProvider interface', 'Offline assistant by default', 'Claude via the Anthropic SDK', 'Automatic fallback on failure'] },
    { icon: 'FaVial', head: 'Quality', body: ['Vitest unit and UI tests', 'Supertest API tests on a test DB', 'axe-core accessibility checks', 'Strict TypeScript'] },
    { icon: 'FaCodeBranch', head: 'Delivery', body: ['npm workspaces monorepo', 'One command each: dev, test, seed, build', 'Git + GitHub (private)', 'Static web build + Node API'] },
  ], { cols: 3, bodySize: 12.5 });

  d.section('Data design');
  s = content('Data model (entity relationships)', null, 'Six tables. Status is derived from four numbers on an inventory item; movements are signed changes, which lets the app rebuild stock on any past day.');
  const ent = (id, x, y, head, fields, color) => ({ id, x, y, w: 3.0, h: 1.55, head, sub: fields, color, align: 'left', valign: 'top', subSize: 10, headSize: 13 });
  d.diagram(s, [
    ent('loc', 0.6, 1.7, 'Location', 'id, name, type (Warehouse / Store),\ncity, region', '1F8FA0'),
    ent('item', 5.15, 1.7, 'InventoryItem', 'quantityOnHand, quantityReserved,\nreorderPoint, maxStock, lastUpdated\nunique (product, location)', H.dk2),
    ent('prod', 9.73, 1.7, 'Product', 'sku (unique), name, category,\nunitCost, unitPrice, supplier', '1F8FA0'),
    ent('user', 0.6, 4.3, 'User', 'name, email (unique, lowercase),\npasswordHash (bcrypt), role,\nlocationId (Managers)', '7B5CC4'),
    ent('alert', 5.15, 4.3, 'Alert', 'type, severity, status\n(Open / Acknowledged / Resolved),\ncreatedAt, resolvedAt', 'C0453B'),
    ent('mov', 9.73, 4.3, 'StockMovement', 'type (Inbound / Outbound / Transfer /\nAdjustment), signed quantity,\ntimestamp, reference', '2E9E6B'),
  ], [
    ['loc', 'item', 'holds  1 : many'], ['prod', 'item', 'stocked as  1 : many'], ['item', 'alert', 'raises  1 : many'],
    ['loc', 'user', 'manages  0..1 : many'], ['prod', 'mov', 'records  1 : many'],
  ]);
  text(s, 'Demo volumes: 18 locations · 180 products · 2,241 inventory items · 211,399 movements (90 days) · 679 alerts · 3 users. 5 warehouses stock all 180 products; each of 13 stores carries its own range (71 to 154). StockMovement has 2 covering indexes for the dashboard queries.', { x: 0.6, y: 6.1, w: 12.13, h: 0.6, fontSize: 11.5, color: MUTED, align: 'center' });

  s = content('Data rules and integrity controls', null, 'Controls that stop bad data getting into the numbers.');
  d.table(s, ['Rule', 'Where it is enforced', 'Why'], [
    ['One row per product per location', 'Database unique constraint', 'No duplicate stock records'],
    ['0 <= reserved <= on hand; on hand never below 0', 'Stock rules + seed + validation', 'Impossible quantities never shown'],
    ['Status, available, days of cover are derived', 'services/stockRules.ts (pure functions)', 'Cannot go out of date; one rule everywhere'],
    ['Movements are signed; a transfer is two rows', 'Seed and StockMovement model', 'Transfers balance to 0; history can be rebuilt'],
    ['Enum-like text fields checked in code', 'domain/constants.ts + Zod', 'SQLite has no enum type'],
    ['Emails stored lowercase; passwords hashed', 'Seed and login service', 'Case-insensitive login; no plain passwords'],
    ['Alert changes written in one transaction', 'alertService.syncAlerts', 'A failed sync leaves alerts unchanged'],
  ], { colW: [4.4, 3.9, 3.83], rowH: 0.58, fontSize: 12.5 });

  d.section('Interfaces');
  s = content('REST API design (16 endpoints)', null, 'All endpoints except login and health need a Bearer token. Pagination: page and pageSize (1 to 100). Errors: { error: { code, message } }.');
  d.table(s, ['Method', 'Path', 'Purpose', 'Method', 'Path', 'Purpose'], [
    ['POST', '/auth/login', 'Sign in, get a token', 'PATCH', '/alerts/:id', 'Acknowledge or resolve'],
    ['GET', '/auth/me', 'Restore a session', 'GET', '/locations', 'Locations you may see'],
    ['GET', '/dashboard/kpis', 'KPI cards + top 5 at risk', 'GET', '/categories', 'Product categories'],
    ['GET', '/dashboard/trends', 'Trend, category, location', 'GET', '/ai/status', 'Active AI provider'],
    ['GET', '/inventory', 'Filter, sort, paginate', 'POST', '/ai/summary', 'Daily summary'],
    ['GET', '/inventory/export', 'CSV of the filtered view', 'POST', '/ai/ask', 'Answer a question'],
    ['GET', '/products/:id', 'Product + stock per location', 'GET', '/health', 'Liveness check'],
    ['GET', '/products/:id/movements', 'Daily + recent movements', 'GET', '/alerts', 'Alerts + summary counts'],
  ], { colW: [0.85, 2.6, 2.65, 0.85, 2.3, 2.88], rowH: 0.45, fontSize: 12 });
  d.callout(s, 'Status codes used: 200, 400 validation, 401 no / expired token, 403 wrong role or location, 404 not found (or not yours), 409 already resolved, 429 AI rate limit, 500.', { y: 5.85, h: 0.75, color: H.dk2 });

  d.section('Security');
  s = content('Security design', null, 'Defence in depth: authentication, server-side authorisation, validation, safe output, and AI-specific controls.');
  await d.cards(s, [
    { icon: 'FaKey', head: 'Authentication', color: H.dk2, body: ['bcrypt password hashes', 'JWT (HS256) that expires (8 h)', 'Generic login errors; equal timing'] },
    { icon: 'FaUserShield', head: 'Authorisation', color: '7B5CC4', body: ['Role + location checked on every request', 'resolveLocationScope in one place', 'Auth applied by route mount order'] },
    { icon: 'FaFilter', head: 'Input and output', color: '1F8FA0', body: ['Zod on every query and body', 'Body size cap; helmet headers; CORS', 'CSV formula injection neutralised'] },
    { icon: 'FaRobot', head: 'AI controls', color: 'C9801F', body: ['Model sees only permitted locations', 'Question treated as data, not instructions', 'Plain-text output; 20 requests / min'] },
  ], { cols: 4, bodySize: 12.5, h: 3.4 });
  d.callout(s, 'Hardening before production (documented): httpOnly cookies instead of localStorage, a shared rate limiter, PostgreSQL instead of SQLite, HTTPS everywhere.', { y: 5.3, h: 0.75, color: 'C0453B' });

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
  await d.shot(s, 'dashboard.png', 0.6, 1.6, 7.2, 4.5, 'Dashboard screen');
  d.table(s, ['Principle', 'How it is applied'], [
    ['Data first', 'Slate page, white cards, one brand blue'],
    ['Colour has meaning', 'Green, amber, red, purple, always with icon + label'],
    ['Hierarchy', 'Title 24 px, section 18 px, body 14 px; tabular numbers'],
    ['Consistency', '8 px spacing; 12 px card radius'],
    ['Accessible', 'WCAG 2.2 AA; keyboard; focus ring; labels'],
    ['Responsive', 'Sidebar becomes a drawer below tablet width'],
  ], { x: 8.1, y: 1.6, w: 4.63, colW: [1.45, 3.18], rowH: 0.6, fontSize: 11 });
  text(s, 'Dashboard grid: 6 KPI cards; trend (8 of 12 columns) + top 5 at risk (4); health by category (6) + stock by location (6).', { x: 0.6, y: 6.3, w: 12.13, h: 0.45, fontSize: 12, color: MUTED });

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
    ['Code-split pages + error boundaries', '60% less JavaScript at login; no blank screen on a crash'],
    ['Phase 2 sync: 15-minute incremental batch', 'Simpler and cheaper than streaming; idempotent upserts'],
  ], { colW: [5.4, 6.73], rowH: 0.56, fontSize: 12.5 });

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
    rows: [['[Mentor name]', 'Technical mentor / design reviewer'], ['[Name]', 'Product owner'], ['Sandeep Godugu', 'Author']],
  });

  return d.save('03-Design-System-Design.pptx');
};
