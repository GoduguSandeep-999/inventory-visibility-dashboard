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
  let s = content('Build at a glance', null, 'Figures counted from the repository on 18 Dec 2026 (release 1.5.0).');
  d.stats(s, [
    { value: '17', label: 'feature areas delivered (6 added in v1.4, 4 in v1.5)' },
    { value: '40', label: 'documented REST API endpoints' },
    { value: '~18,000', label: 'lines of application code (TypeScript, excl. tests)' },
    { value: '368', label: 'automated tests, all passing', color: H.dk2 },
  ], { h: 1.45 });
  d.stats(s, [
    { value: '3', label: 'user roles enforced by the server', color: '7B5CC4' },
    { value: '86 kB', label: 'initial download (58% smaller after code splitting)', color: '1F8FA0' },
    { value: '0', label: 'accessibility violations (axe, WCAG 2.2 AA)', color: '2E9E6B' },
    { value: '2', label: 'AI providers behind one interface', color: 'C9801F' },
  ], { y: 3.3, h: 1.45 });
  d.callout(s, 'Result: all 28 functional requirements are built and covered by automated tests. v1.4 added transfers, purchase-order drafts, stock import, notifications, an activity log and a new Home page. v1.5 (Phase 2) added backorders, the custom date range, a stockout-rate KPI, a demand forecast, the ERP / WMS data sync and a PostgreSQL / Docker production setup.', { y: 5.05, h: 1.1, size: 12.5 });

  s = content('Build plan as delivered (4 weeks, 8 increments)', null, 'Two increments a week; each ended with a working build and passing tests, and each week with a status report.');
  d.table(s, ['Week', 'Increment', 'What was delivered', 'Status'], [
    ['1', 'Project setup', 'npm workspaces monorepo; dev, test, seed, build scripts; vulnerable packages upgraded', 'Done'],
    ['1', 'Database and seed', 'Prisma schema and migrations; deterministic 90-day simulation (214,034 movements in v1.4)', 'Done'],
    ['2', 'API and security', 'JWT login, role and location scoping, Zod validation, Supertest API tests', 'Done'],
    ['2', 'Design system and shell', 'Reusable UI components, sidebar / drawer, top bar, location switcher', 'Done'],
    ['3', 'Core pages', 'Dashboard, Inventory explorer with CSV export, Product detail with charts', 'Done'],
    ['3', 'Alerts and AI (offline)', 'Alert sync job, acknowledge / resolve; AI summary and Q&A with data panel', 'Done'],
    ['4', 'Claude and polish', 'Claude provider with fallback; accessibility audit; code splitting', 'Done'],
    ['4', 'QA and handover', 'Reconciliation, documentation, run guide, presentation', 'Done'],
    ['v1.4', 'Act and Admin features', 'Home page; transfers; PO drafts; reports; import; notifications; activity log; region filter; Excel export; cookie session; smoother 90-day seed', 'Done'],
    ['v1.5', 'Phase 2', 'ERP / WMS data sync and Data sync page; backorders; demand forecast; stockout rate; custom date range; PostgreSQL and Docker Compose; /api/health', 'Done'],
  ], { colW: [0.8, 2.6, 7.43, 1.3], rowH: 0.46, fontSize: 12, statusCols: [3] });

  d.section('Code structure');
  s = content('Repository structure', null, 'One repository, two workspaces. Business logic sits only in server/src/services, so it is testable without HTTP.');
  const tree = [
    ['/', 'npm workspaces root: dev, test, seed, build scripts'],
    ['  server/prisma/', 'schema, migrations, seed; postgres/ (v1.5)'],
    ['  server/src/config/', 'environment variables, validated at start-up'],
    ['  server/src/middleware/', 'auth (JWT cookie or Bearer), roles, rate limit'],
    ['  server/src/routes/', 'thin HTTP layer: validate, scope, call, JSON'],
    ['  server/src/services/', 'all business logic; ai/ GenAI, sync/ ERP'],
    ['  server/tests/', 'unit + Supertest API tests (separate test DB)'],
    ['  client/src/api/', 'TanStack Query hooks per feature'],
    ['  client/src/components/', 'ui/ design system, charts/, layout/'],
    ['  client/src/pages/', 'one folder per page'],
    ['  deploy/', 'Caddy and nightly backups (Docker, v1.5)'],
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
    { head: 'Auth', body: ['requireAuth verifies the JWT from the ivd_token cookie', 'req.user = Manager, location 6'] },
    { head: 'Validate', body: ['Zod checks the query', 'Bad values return 400'] },
    { head: 'Scope', body: ['resolveLocationScope forces location 6', 'Another location returns 403'] },
    { head: 'Service', body: ['Reads items and 30-day sales', 'Works out status, cover, reorder'] },
    { head: 'Response', body: ['200 { items, page, total }', 'Old page stays visible while loading'] },
  ], { bodyH: 2.2, bodySize: 12 });
  d.callout(s, 'Every error uses one body: { "error": { "code": "...", "message": "..." } }. Unexpected crashes return 500 with details logged, never sent to the browser.', { y: 4.85, h: 0.8, color: H.dk2, size: 13 });

  d.section('Features');
  s = content('Features delivered', null, 'Screens from the running application with the demo dataset.');
  const shots = [['dashboard.png', 'Home'], ['inventory.png', 'Inventory explorer'], ['product.png', 'Product detail'], ['transfers.png', 'Transfers (v1.4)'], ['purchase-orders.png', 'Purchase orders (v1.4)'], ['ai-insights.png', 'AI Insights']];
  for (const [i, [f, t]] of shots.entries()) {
    const x = 0.6 + (i % 3) * 4.11, y = 1.6 + Math.floor(i / 3) * 2.62;
    await d.shot(s, f, x, y, 3.9, 2.1, t);
    text(s, t, { x, y: y + 2.14, w: 3.9, h: 0.3, fontSize: 12, bold: true, color: H.dk2, align: 'center' });
  }

  s = content('Feature implementation notes', null, 'Where each feature lives in the code.');
  d.table(s, ['Feature', 'Server (services / routes)', 'Client (pages)', 'Notable detail'], [
    ['Login and roles', 'authService, middleware/auth', 'LoginPage, AuthContext', 'bcrypt; JWT in httpOnly cookie (v1.4); /auth/logout'],
    ['Home', 'dashboardService, kpiCalculations, analyticsService', 'DashboardPage', 'Past stock from signed movements; ageing, regions'],
    ['Inventory explorer', 'inventoryService, inventoryMetrics', 'pages/inventory', 'Filters in the URL; CSV and Excel (exceljs) export'],
    ['Product detail', 'productService', 'ProductPage', 'Two charts with a shared date axis'],
    ['Alerts', 'alertService (syncAlerts)', 'pages/alerts', 'One transaction; 24 h cooldown after resolve'],
    ['AI Insights', 'services/ai (interpreter, facts, providers)', 'pages/ai', 'Offline or Claude; fallback; data panel'],
    ['Transfers (v1.4)', 'transferService', 'pages/transfers', 'Two TRF- movements, stock, alerts, log: one transaction'],
    ['Purchase orders, Reports (v1.4)', 'purchaseOrderService', 'pages/purchaseOrders, reports', 'Minus transfer cover; Excel / CSV; print to PDF'],
    ['Import stock (v1.4)', 'importService', 'pages/import', 'Preview every row; apply only with 0 errors (IMP-)'],
    ['Notifications, Activity (v1.4)', 'notificationService (nodemailer), auditService', 'pages/notifications, activity', 'Email, webhook or in-app outbox; AuditLog'],
    ['Backorders (v1.5)', 'backorderService', 'pages/backorders', 'Filled oldest first when stock arrives; Fulfil (BO-)'],
    ['Demand forecast (v1.5)', 'forecast, forecastService', 'ProductPage', '28 days; reorder point and max at 95%; Apply'],
    ['Data sync (v1.5)', 'services/sync (syncService, sources)', 'pages/sync, StaleDataBanner', 'Simulated or HTTP source; bad rows kept'],
  ], { colW: [2.4, 3.6, 2.4, 3.73], rowH: 0.36, fontSize: 10.5 });

  d.section('Configuration');
  s = content('Configuration and environment', null, 'All settings come from server/.env, validated at start-up. The server refuses to start with a clear message if a value is wrong.');
  d.table(s, ['Variable', 'Purpose', 'Default / example'], [
    ['API_PORT', 'Port the API listens on', '4000'],
    ['DATABASE_URL', 'SQLite file, or PostgreSQL URL in production (v1.5)', 'file:./dev.db'],
    ['JWT_SECRET', 'Signs login tokens (16+ characters, unique per environment)', 'change-me... (replace before shared use)'],
    ['JWT_EXPIRES_IN', 'Login lifetime', '8h'],
    ['CORS_ORIGIN', 'Web app address allowed to call the API', 'http://localhost:5173'],
    ['AI_PROVIDER', 'mock (offline) or llm (Claude)', 'mock'],
    ['ANTHROPIC_API_KEY', 'Only when AI_PROVIDER = llm', '(not committed)'],
    ['AI_REQUESTS_PER_MINUTE', 'Per-user AI limit', '20'],
    ['SMTP_URL, ALERT_EMAIL_FROM / _TO (v1.4)', 'Optional: email new alerts', '(empty: in-app outbox)'],
    ['ALERT_WEBHOOK_URL (v1.4)', 'Optional: chat webhook for new alerts', '(empty)'],
    ['NOTIFY_MIN_SEVERITY (v1.4)', 'Lowest severity that is notified', 'High'],
    ['SYNC_SOURCE (v1.5)', 'ERP / WMS sync: off, simulated or http (ERP_URL, ERP_API_KEY)', 'off'],
    ['SYNC_INTERVAL_MINUTES (v1.5)', 'Minutes between syncs; banner after SYNC_STALE_AFTER_MINUTES', '15 (banner: 30)'],
  ], { colW: [3.6, 5.4, 3.13], rowH: 0.34, fontSize: 11 });
  d.callout(s, 'npm install creates server/.env from server/.env.example. The .env file is git-ignored; no secrets are in the repository.', { y: 6.42, h: 0.45, color: 'C0453B' });

  s = content('Version control and developer workflow', null, 'Simple, repeatable commands on Windows (npm.cmd) and macOS / Linux (npm).');
  await d.twoLists(s,
    { head: 'Version control', icon: 'FaGitAlt', color: 'C0453B', items: [
      'Git repository hosted on GitHub (private)',
      'Main branch always runnable; small, descriptive commits',
      'Secrets excluded by .gitignore; .env.example documents every variable',
      'Release v1.5.0 (CHANGELOG.md): Phase 2; Dockerfile and docker-compose.yml',
      'Package versions locked by package-lock.json (npm ci)',
    ] },
    { head: 'Everyday commands', icon: 'FaTerminal', color: H.dk2, items: [
      'npm.cmd install  -  install everything, create server/.env',
      'npm.cmd run seed  -  create the database with demo data',
      'npm.cmd run dev  -  API on 4000, web app on 5173',
      'npm.cmd test  -  368 tests (server, client, accessibility)',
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
      'All automated tests pass (368 / 368)',
      'Code reviewed against REVIEW_CHECKLIST.md',
      'No secrets in the repository',
      'Production build succeeds (npm run build)',
      'README and technical docs match the code',
    ],
  });

  await d.signoff({
    statement: 'By approving, reviewers confirm the implementation follows the approved design and coding standards and is ready for formal testing.',
    rows: [['Harish', 'Technical mentor / code reviewer'], ['[Name]', 'Engineering lead'], ['Sandeep Godugu', 'Developer and author']],
  });

  return d.save('04-Development-Implementation-Report.pptx');
};
