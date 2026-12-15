// SDLC phase 4: Development (implementation). Sources: README, ARCHITECTURE.md, REVIEW_CHECKLIST.md, 05 status report, the code.
const { createDeck, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 4, docId: 'IVD-SDLC-04', docTitle: 'Implementation Report' });
  const { content, text } = d;

  await d.titleSlide({
    title: 'Implementation Report',
    subtitle: 'How the design was built: code structure, standards, features delivered, configuration and version control',
    notes: 'The development phase turns the design into working, tested code. This report shows what was built, how the code is organised and the engineering practices used.',
  });

  await d.docControl({
    purpose: 'Record what was implemented, how the code is organised and which engineering standards were followed, so reviewers can assess build quality and a maintainer can find their way around.',
    audience: 'Mentor, code reviewers, future maintainers',
    sources: ['Source code (client/, server/)', 'README.md and ARCHITECTURE.md', 'REVIEW_CHECKLIST.md', '05 Weekly status reports'],
    related: ['IVD-SDLC-03 System Design', 'IVD-SDLC-05 Test Summary Report'],
  });

  d.section('Summary');
  let s = content('Build at a glance', null, 'Figures counted from the repository on 15 Dec 2026.');
  d.stats(s, [
    { value: '7', label: 'feature areas delivered' },
    { value: '16', label: 'REST API endpoints' },
    { value: '~9,100', label: 'lines of application code (TypeScript)' },
    { value: '203', label: 'automated tests, all passing', color: H.dk2 },
  ], { h: 1.45 });
  d.stats(s, [
    { value: '3', label: 'user roles enforced by the server', color: '7B5CC4' },
    { value: '83 kB', label: 'initial download (60% smaller after code splitting)', color: '1F8FA0' },
    { value: '0', label: 'accessibility violations (axe, WCAG 2.2 AA)', color: '2E9E6B' },
    { value: '2', label: 'AI providers behind one interface', color: 'C9801F' },
  ], { y: 3.3, h: 1.45 });
  d.callout(s, 'Result: every "Must" requirement is built and covered by automated tests. Phase 2 items (PDF export, backorders, region and date-range filters) were agreed out of scope in the charter.', { y: 5.1, h: 0.9, size: 13.5 });

  s = content('Build plan as delivered (8 weekly increments)', null, 'Each increment ended with a working build, passing tests and a status report.');
  d.table(s, ['Week', 'Increment', 'What was delivered', 'Status'], [
    ['1', 'Project setup', 'npm workspaces monorepo; dev, test, seed, build scripts; vulnerable packages upgraded', 'Done'],
    ['2', 'Database and seed', 'Prisma schema and migrations; deterministic 90-day simulation (211,399 movements)', 'Done'],
    ['3', 'API and security', 'JWT login, role and location scoping, Zod validation, Supertest API tests', 'Done'],
    ['4', 'Design system and shell', 'Reusable UI components, sidebar / drawer, top bar, location switcher', 'Done'],
    ['5', 'Core pages', 'Dashboard, Inventory explorer with CSV export, Product detail with charts', 'Done'],
    ['6', 'Alerts and AI (offline)', 'Alert sync job, acknowledge / resolve; AI summary and Q&A with data panel', 'Done'],
    ['7', 'Claude and polish', 'Claude provider with fallback; accessibility audit; code splitting', 'Done'],
    ['8', 'QA and handover', 'Reconciliation, documentation, run guide, presentation', 'Done'],
  ], { colW: [0.8, 2.6, 7.43, 1.3], rowH: 0.56, fontSize: 12.5, statusCols: [3] });

  d.section('Code structure');
  s = content('Repository structure', null, 'One repository, two workspaces. Business logic sits only in server/src/services, so it is testable without HTTP.');
  const tree = [
    ['/', 'npm workspaces root: dev, test, seed, build scripts'],
    ['  server/prisma/', 'schema, migrations, seed script and catalogue'],
    ['  server/src/config/', 'environment variables, validated at start-up'],
    ['  server/src/middleware/', 'auth (JWT), roles, AI rate limit, errors'],
    ['  server/src/routes/', 'thin HTTP layer: validate, scope, call, JSON'],
    ['  server/src/services/', 'all business logic; ai/ for the GenAI feature'],
    ['  server/tests/', 'unit + Supertest API tests (separate test DB)'],
    ['  client/src/api/', 'TanStack Query hooks per feature'],
    ['  client/src/components/', 'ui/ design system, charts/, layout/'],
    ['  client/src/pages/', 'one folder per page'],
    ['  docs/', 'architecture, API, AI, deliverables, decks'],
  ];
  d.card(s, 0.6, 1.6, 7.0, 5.15, { name: 'Code tree', fill: '1A1F3C', noShadow: true });
  text(s, tree.map(([p, c], i) => [
    { text: p.padEnd(26, ' '), options: { color: '9FD1FF', fontFace: 'Consolas', fontSize: 12 } },
    { text: c, options: { color: 'C9D3EA', fontFace: 'Consolas', fontSize: 10.5, breakLine: i < tree.length - 1 } },
  ]).flat(), { x: 0.85, y: 1.8, w: 6.6, h: 4.8, paraSpaceAfter: 5 });
  await d.cards(s, [
    { icon: 'FaLayerGroup', head: 'Layered server', body: 'Middleware, then routes, then services, then Prisma. Each layer has one job.' },
    { icon: 'FaPuzzlePiece', head: 'Component library', body: 'Button, Card, KpiCard, DataTable, ChartCard and states reused on every page.' },
    { icon: 'FaFlask', head: 'Tests next to code', body: 'Client tests sit beside the component they test; API tests use their own database.' },
  ], { x: 7.85, w: 4.88, cols: 1, gap: 0.2, iconSize: 0.45, headSize: 14, bodySize: 12 });

  s = content('Coding standards and practices', null, 'Applied throughout and checked in code review against REVIEW_CHECKLIST.md.');
  await d.cards(s, [
    { icon: 'FaCode', head: 'Strict TypeScript', body: 'Strict mode on client and server; shared response types; no implicit any.' },
    { icon: 'FaCheckDouble', head: 'Validate at the edge', body: 'Zod schemas for every query, body and environment variable; one error format.' },
    { icon: 'FaCalculator', head: 'Pure functions for maths', body: 'Stock rules, KPIs and alert planning are pure functions: numbers in, answer out.' },
    { icon: 'FaShieldAlt', head: 'Secure by default', body: 'Auth applied by mount order; scoping in one function; secrets only in server/.env.' },
    { icon: 'FaUniversalAccess', head: 'Accessible components', body: 'Labels on every control, visible focus, icon + text with colour; axe in tests.' },
    { icon: 'FaBook', head: 'Documented as built', body: 'README, architecture, API and AI docs updated with every feature, not at the end.' },
  ], { cols: 3, bodySize: 12.5 });

  s = content('How one request is processed', null, 'Example: a Store Manager opens Inventory filtered to Low stock.');
  d.flow(s, [
    { head: 'Browser', body: ['useInventory hook builds the query', 'TanStack Query checks its cache'] },
    { head: 'Auth', body: ['requireAuth verifies the JWT', 'req.user = Manager, location 6'] },
    { head: 'Validate', body: ['Zod checks the query', 'Bad values return 400'] },
    { head: 'Scope', body: ['resolveLocationScope forces location 6', 'Another location returns 403'] },
    { head: 'Service', body: ['Reads items and 30-day sales', 'Works out status, cover, reorder'] },
    { head: 'Response', body: ['200 { items, page, total }', 'Old page stays visible while loading'] },
  ], { bodyH: 2.2, bodySize: 12 });
  d.callout(s, 'Every error uses one body: { "error": { "code": "...", "message": "..." } }. Unexpected crashes return 500 with details logged, never sent to the browser.', { y: 4.85, h: 0.8, color: H.dk2, size: 13 });

  d.section('Features');
  s = content('Features delivered', null, 'Screens from the running application with the demo dataset.');
  const shots = [['dashboard.png', 'Dashboard'], ['inventory.png', 'Inventory explorer'], ['product.png', 'Product detail'], ['alerts.png', 'Alerts center'], ['ai-insights.png', 'AI Insights'], ['login.png', 'Sign in']];
  for (const [i, [f, t]] of shots.entries()) {
    const x = 0.6 + (i % 3) * 4.11, y = 1.6 + Math.floor(i / 3) * 2.62;
    await d.shot(s, f, x, y, 3.9, 2.1, t);
    text(s, t, { x, y: y + 2.14, w: 3.9, h: 0.3, fontSize: 12, bold: true, color: H.dk2, align: 'center' });
  }

  s = content('Feature implementation notes', null, 'Where each feature lives in the code.');
  d.table(s, ['Feature', 'Server (services / routes)', 'Client (pages)', 'Notable detail'], [
    ['Login and roles', 'authService, middleware/auth', 'LoginPage, AuthContext', 'bcrypt; JWT; session restore via /auth/me'],
    ['Dashboard', 'dashboardService, kpiCalculations', 'DashboardPage', 'Rebuilds past stock from signed movements'],
    ['Inventory explorer', 'inventoryService, inventoryMetrics', 'pages/inventory', 'Filters in the URL; CSV of all filtered rows'],
    ['Product detail', 'productService', 'ProductPage', 'Two charts with a shared date axis'],
    ['Alerts', 'alertService (syncAlerts)', 'pages/alerts', 'One transaction; 24 h cooldown after resolve'],
    ['AI Insights', 'services/ai (interpreter, facts, providers)', 'pages/ai', 'Offline or Claude; fallback; data panel'],
    ['Shared UI', '-', 'components/ui, charts, layout', 'Loading, empty, error and updating states'],
  ], { colW: [2.0, 3.6, 2.5, 4.03], rowH: 0.6, fontSize: 12 });

  d.section('Configuration');
  s = content('Configuration and environment', null, 'All settings come from server/.env, validated at start-up. The server refuses to start with a clear message if a value is wrong.');
  d.table(s, ['Variable', 'Purpose', 'Default / example'], [
    ['API_PORT', 'Port the API listens on', '4000'],
    ['DATABASE_URL', 'SQLite file location', 'file:./dev.db'],
    ['JWT_SECRET', 'Signs login tokens (16+ characters, unique per environment)', 'change-me... (replace before shared use)'],
    ['JWT_EXPIRES_IN', 'Login lifetime', '8h'],
    ['CORS_ORIGIN', 'Web app address allowed to call the API', 'http://localhost:5173'],
    ['AI_PROVIDER', 'mock (offline) or llm (Claude)', 'mock'],
    ['ANTHROPIC_API_KEY', 'Only when AI_PROVIDER = llm', '(not committed)'],
    ['AI_REQUESTS_PER_MINUTE', 'Per-user AI limit', '20'],
  ], { colW: [3.0, 6.0, 3.13], rowH: 0.5, fontSize: 12.5 });
  d.callout(s, 'npm install creates server/.env from server/.env.example. The .env file is git-ignored; no secrets are in the repository.', { y: 6.15, h: 0.6, color: 'C0453B' });

  s = content('Version control and developer workflow', null, 'Simple, repeatable commands on Windows (npm.cmd) and macOS / Linux (npm).');
  await d.twoLists(s,
    { head: 'Version control', icon: 'FaGitAlt', color: 'C0453B', items: [
      'Git repository hosted on GitHub (private)',
      'Main branch always runnable; small, descriptive commits',
      'Secrets excluded by .gitignore; .env.example documents every variable',
      'Release tags planned for deployment (v1.0.0)',
      'Package versions locked by package-lock.json (npm ci)',
    ] },
    { head: 'Everyday commands', icon: 'FaTerminal', color: H.dk2, items: [
      'npm.cmd install  -  install everything, create server/.env',
      'npm.cmd run seed  -  create the database with demo data',
      'npm.cmd run dev  -  API on 4000, web app on 5173',
      'npm.cmd test  -  203 tests (server, client, accessibility)',
      'npm.cmd run build  -  production build of both parts',
    ] });

  await d.criteria({
    entry: [
      'System design approved (IVD-SDLC-03)',
      'Repository and toolchain ready (Node.js, npm, Git)',
      'Demo dataset rules agreed (18 locations, 180 products)',
    ],
    exit: [
      'All "Must" user stories implemented',
      'All automated tests pass (203 / 203)',
      'Code reviewed against REVIEW_CHECKLIST.md',
      'No secrets in the repository',
      'Production build succeeds (npm run build)',
      'README and technical docs match the code',
    ],
  });

  await d.signoff({
    statement: 'By approving, reviewers confirm the implementation follows the approved design and coding standards and is ready for formal testing.',
    rows: [['[Mentor name]', 'Technical mentor / code reviewer'], ['[Name]', 'Engineering lead'], ['Sandeep Godugu', 'Developer and author']],
  });

  return d.save('04-Development-Implementation-Report.pptx');
};
