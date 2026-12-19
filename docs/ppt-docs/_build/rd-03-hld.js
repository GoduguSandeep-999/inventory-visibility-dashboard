// Required Docs deck 3: High-Level Design (docs/Required Docs/03-HLD.md).
const { rdDeck, H, MUTED } = require('./rd-common');

const BLUE = '3E7CD8', TEAL = '1F8FA0', GREEN = '2E9E6B', AMBER = 'C9801F', GREY = '8A96B8';

module.exports = async function build() {
  const d = rdDeck(3);
  const { content, text } = d;
  const T = d.P.color;

  await d.titleSlide({
    title: 'High-Level Design',
    subtitle: 'The parts of version 1.5.0, how they work together, why they were chosen and where the limits are',
    notes: 'One picture of the design for the engineering lead, the mentor and reviewers. Modules, tables and endpoints are in the LLD; quality targets are in the NFR document.',
  });

  await d.docControl({
    purpose: 'Describes the version 1.5.0 design: web app, API, database, scheduled jobs, AI assistant, notifications, ERP/WMS data sync and the production stack, with the reasons and the limits.',
    audience: 'Engineering lead, mentor and reviewers; the product owner for context',
    sources: ['ARCHITECTURE.md, DECISIONS.md (D-01 to D-24), DEPLOYMENT.md', 'The code of release 1.5.0, read for this document'],
    related: ['This pack: 01 PRD, 02 User Stories, 04 LLD, 05 NFR', 'API.md and openapi.json; risk log; handover runbook'],
    notes: 'Section 13.4 lists design notes found while reading the code; the NFR document tracks them as open items.',
  });

  await d.packSlide();

  // ---------- Context and architecture ----------
  d.section('Context and architecture');
  let s = content('System context', 'HLD §2 · SYSTEM CONTEXT', 'Arrows point from the side that starts the call. The app pulls from the ERP/WMS; nothing outside calls into the app except browsers and the health check.');
  const ys = [1.75, 2.39, 3.03, 3.67, 4.31];
  d.diagram(s, [
    { id: 'p', x: 0.6, y: 1.75, w: 2.6, h: 0.9, head: 'Inventory Planner', sub: 'all 18 locations · may act', color: H.dk2 },
    { id: 'o', x: 0.6, y: 2.85, w: 2.6, h: 0.9, head: 'Operations Head', sub: 'all 18 locations · may act', color: H.dk2 },
    { id: 'm', x: 0.6, y: 3.95, w: 2.6, h: 0.9, head: '18 Store Managers', sub: 'own location · view, export, acknowledge', color: '7B5CC4', subSize: 9.5 },
    { id: 'sys', x: 4.25, y: 1.75, w: 3.2, h: 3.1, head: 'Inventory Visibility Dashboard', sub: 'web app · API · database · jobs\n\n20 users · 18 locations\n180 products · 40 endpoints\n11 tables · 368 tests', fill: T, headSize: 15, subSize: 11 },
    { id: 'erp', x: 8.95, y: ys[0], w: 3.78, h: 0.54, head: 'ERP / WMS', sub: 'built; real ERP not connected yet (R-01)', color: TEAL, headSize: 11.5, subSize: 9.5, dash: true },
    { id: 'mail', x: 8.95, y: ys[1], w: 3.78, h: 0.54, head: 'Mail server', sub: 'built; no mail account yet (R-16)', color: TEAL, headSize: 11.5, subSize: 9.5, dash: true },
    { id: 'hook', x: 8.95, y: ys[2], w: 3.78, h: 0.54, head: 'Chat webhook', sub: 'built; no webhook yet (R-16)', color: TEAL, headSize: 11.5, subSize: 9.5, dash: true },
    { id: 'cl', x: 8.95, y: ys[3], w: 3.78, h: 0.54, head: 'Anthropic API (Claude)', sub: 'built; no key yet, so the offline assistant answers', color: TEAL, headSize: 11.5, subSize: 9.5, dash: true },
    { id: 'mon', x: 8.95, y: ys[4], w: 3.78, h: 0.54, head: 'Uptime monitor', sub: 'not set up yet', color: GREY, headSize: 11.5, subSize: 9.5, dash: true },
  ], [
    ['p', 'sys', 'browser'], ['o', 'sys'], ['m', 'sys'],
    ['sys', 'erp', 'pulls movements'], ['sys', 'mail', 'digest (SMTP)'], ['sys', 'hook', 'digest (JSON)'], ['sys', 'cl', 'question + facts'], ['mon', 'sys', 'GET /api/health'],
  ]);
  d.callout(s, 'Every outside system is optional. With none set up, the app runs on its own database, the offline assistant writes the answers and alert digests wait in an in-app outbox. Stock files come in and go out through the browser (Import stock, CSV and Excel downloads).', { y: 5.3, h: 0.9, size: 12.5 });

  s = content('Architecture overview', 'HLD §3 · ARCHITECTURE', 'Production layout. In development there is no proxy: the Vite dev server serves the web app on port 5173 and forwards /api to the API on port 4000.');
  const lx = 2.45, lw = 8.05;
  const bw = (lw - 3 * 0.15) / 4;
  const band = (id, y, h, head, color) => ({ id, x: 0.6, y, w: 1.65, h, head, fill: color, headSize: 12.5 });
  const nodes = [
    band('b1', 1.6, 0.75, 'Browser', BLUE),
    { id: 'spa', x: lx, y: 1.6, w: lw, h: 0.75, head: 'React single-page app', sub: '12 menu pages and the product page · TanStack Query cache (30 s) · lib/api.ts sends the session cookie', color: BLUE },
    band('b2', 2.55, 0.75, 'Edge', TEAL),
    { id: 'px', x: lx, y: 2.55, w: lw, h: 0.75, head: 'Caddy proxy (production)', sub: 'HTTPS with automatic certificates · HTTP → HTTPS · gzip · HSTS on a public domain · JSON access logs', color: TEAL },
    band('b3', 3.5, 1.75, 'App process\n(one Node.js)', H.dk2),
    band('b4', 5.45, 0.75, 'Data', GREEN),
    { id: 'db', x: lx, y: 5.45, w: 5.4, h: 0.75, head: 'Database through Prisma', sub: 'SQLite (development) · PostgreSQL 16 (production) · 11 tables', color: GREEN },
    { id: 'bk', x: lx + 5.55, y: 5.45, w: lw - 5.55, h: 0.75, head: 'Backup container', sub: 'pg_dump every night, kept 14 days', color: GREEN },
  ];
  [['Middleware', 'helmet · CORS · body limits\nrequireAuth · requireRole'], ['16 route modules', 'Zod · location scope\nmay-act check'], ['Services', 'stock rules · KPIs · alerts · transfers\nPOs · backorders · forecast · audit'], ['Built web app', 'static files\n(production only)'],
    ['AI service', 'interpret · fetch facts · write'], ['Notification service', 'email · webhook · outbox'], ['Sync service', 'simulated or HTTP source'], ['Timers', 'alerts every 5 min\nsync every 15 min, if on']]
    .forEach(([head, sub], i) => nodes.push({ id: `a${i}`, x: lx + (i % 4) * (bw + 0.15), y: 3.5 + Math.floor(i / 4) * 0.92, w: bw, h: 0.83, head, sub, color: H.dk2, headSize: 11.5, subSize: 9 }));
  d.diagram(s, nodes);
  text(s, 'Outside systems (optional)', { x: 10.75, y: 1.6, w: 1.98, h: 0.3, fontSize: 11, bold: true, color: H.dk2 });
  d.diagram(s, [
    ['ERP / WMS', 'read by the sync service'], ['Mail server', 'alert digests by SMTP'], ['Chat webhook', 'alert digests as JSON'], ['Anthropic API', 'words AI answers'],
  ].map(([head, sub], i) => ({ id: `x${i}`, x: 10.75, y: 2.0 + i * 1.07, w: 1.98, h: 0.95, head, sub, color: TEAL, dash: true, headSize: 11.5, subSize: 9.5 })));
  [2.35, 3.3, 5.25].forEach((y) => s.addShape(d.S.LINE, { x: 6.45, y, w: 0, h: 0.2, line: { color: GREY, width: 1.5, endArrowType: 'triangle' }, objectName: 'Layer arrow' }));
  d.callout(s, 'Thin routes (validate → scope → call a service → JSON) and all business logic in services. The AI service, the timers and the sync reuse the same services, so every page and every answer shows the same numbers.', { y: 6.3, h: 0.55, size: 11.5, color: H.dk2 });

  s = content('Architectural style and technology stack', 'HLD §3.2 AND §4 · STYLE AND STACK', 'Mainstream, typed and testable choices for one developer and a future maintainer. Decision records are in DECISIONS.md.');
  d.card(s, 0.6, 1.6, 5.0, 5.15, { name: 'Architectural style card' });
  await d.iconCircle(s, 'FaLayerGroup', 0.82, 1.8, 0.5, T, 'FFFFFF', 'Style');
  text(s, 'Architectural style', { x: 1.45, y: 1.82, w: 4, h: 0.45, fontSize: 16, bold: true, color: H.dk2, fontFace: 'Century Schoolbook' });
  const style = [
    ['One deployable app. ', 'API, jobs and the built web app in one Node.js process; no queues or workers.'],
    ['Layers. ', 'Middleware → thin routes → services → Prisma; services tested without HTTP.'],
    ['Pure functions ', 'for rules and maths, shared by the seed, API, jobs and AI.'],
    ['Calculated, not stored. ', 'Stock status on every read; past stock rebuilt from signed movements.'],
    ['One origin. ', 'The browser calls only /api on its own address, so the cookie can be SameSite=Strict.'],
    ['One transaction per write. ', 'Movements, stock, alerts and the activity-log row together, or nothing.'],
  ];
  text(s, style.map(([k, v], i) => [
    { text: k, options: { bold: true, color: H.dk2, bullet: { indent: 12 } } },
    { text: v, options: { color: H.dk1, breakLine: i < style.length - 1 } },
  ]).flat(), { x: 0.82, y: 2.45, w: 4.6, h: 4.2, fontSize: 12, paraSpaceAfter: 7 });
  d.table(s, ['Layer', 'Choice', 'Decision'], [
    ['Repository', 'npm workspaces client/ and server/', 'D-01'],
    ['Web app', 'React 18, Vite 8, Tailwind 3, React Router 7', 'D-02'],
    ['Browser data, charts', 'TanStack Query 5, Recharts 2', 'D-02'],
    ['API', 'Express 4, TypeScript 5, Zod 4', 'D-03'],
    ['Data access', 'Prisma 5.22', 'D-04'],
    ['Database', 'SQLite (development), PostgreSQL 16 (production)', 'D-04, D-24'],
    ['Sign-in', 'JWT (HS256) in an httpOnly cookie; bcrypt', 'D-17'],
    ['AI', 'Keyword interpreter; offline writer; Claude optional', 'D-10 to D-12'],
    ['Files and email', 'exceljs 4, a CSV writer, nodemailer 6', 'D-19, D-20'],
    ['Hardening, contract', 'helmet 8, CORS; OpenAPI 3.1 + contract test', 'D-13'],
    ['Tests', 'Vitest, Supertest, Testing Library, axe-core', '—'],
    ['Runtime', 'Node 20+ (Node 22 in the Docker image)', '—'],
    ['Production', 'Compose: PostgreSQL, app, Caddy, backup', 'D-24'],
  ], { x: 5.85, w: 6.88, colW: [1.75, 3.95, 1.18], fontSize: 10.5, rowH: 0.365 });

  // ---------- Components ----------
  d.section('Components');
  s = content('Web app and API server', 'HLD §5.1-5.2 · COMPONENTS', 'The menu is defined once and filtered by role; the server enforces the same rules, so the menu only hides what a role cannot use.');
  await d.iconCircle(s, 'FaDesktop', 0.6, 1.6, 0.5, BLUE, 'FFFFFF', 'Web app');
  text(s, 'Web app (client/)', { x: 1.25, y: 1.62, w: 4.5, h: 0.45, fontSize: 16, bold: true, color: H.dk2, fontFace: 'Century Schoolbook' });
  [['Overview', 'All roles', 'Home · Inventory and product pages · Alerts · AI Insights', BLUE],
    ['Act', 'All roles, scoped to their locations', 'Transfers · Purchase orders · Backorders · Reports', T],
    ['Admin', 'Planner and Ops Head only', 'Import stock · Notifications · Data sync · Activity log', H.dk2]].forEach(([g, who, pages, col], i) => {
    const y = 2.25 + i * 1.12;
    d.card(s, 0.6, y, 5.9, 1.0, { name: `${g} menu group` });
    s.addShape(d.S.RECTANGLE, { x: 0.6, y: y + 0.15, w: 0.07, h: 0.7, fill: { color: col }, line: { type: 'none' }, objectName: 'Group marker' });
    text(s, [{ text: `${g}  `, options: { bold: true, color: col, fontSize: 14 } }, { text: who, options: { color: MUTED, fontSize: 11, breakLine: true } }, { text: pages, options: { color: H.dk1, fontSize: 12 } }], { x: 0.85, y: y + 0.1, w: 5.5, h: 0.8, valign: 'middle', paraSpaceAfter: 4 });
  });
  text(s, [
    { text: 'Every page is code-split, guarded by RequireAuth and wrapped in the location and region filter.', options: { bullet: { indent: 12 }, breakLine: true } },
    { text: 'One HTTP client (lib/api.ts) turns errors into typed errors and signs the user out on any 401.', options: { bullet: { indent: 12 }, breakLine: true } },
    { text: 'Data freshness and the Data sync page refresh every 60 s; actions refresh all cached data.', options: { bullet: { indent: 12 } } },
  ], { x: 0.6, y: 5.65, w: 5.9, h: 1.15, fontSize: 11, color: MUTED, paraSpaceAfter: 3 });
  d.card(s, 6.75, 1.6, 5.98, 5.15, { name: 'Request pipeline card' });
  await d.iconCircle(s, 'FaServer', 6.97, 1.8, 0.5, H.dk2, 'FFFFFF', 'API');
  text(s, 'API server: one request, step by step', { x: 7.6, y: 1.82, w: 5, h: 0.45, fontSize: 15, bold: true, color: H.dk2, fontFace: 'Century Schoolbook' });
  const steps = [
    'helmet security headers',
    'CORS: only CORS_ORIGIN, with credentials',
    'JSON body limit: 3 MB on /api/import, 100 kB elsewhere',
    'GET /api/health, public',
    '/api/auth: sign-in and sign-out public; me needs a session',
    'requireAuth and requireRole guard every router after them',
    'Feature router: Zod → location scope → may-act → service',
    'Production only: the built web app, index.html for other paths',
    '404, then one error shape { error: { code, message } }',
  ];
  steps.forEach((t, i) => {
    const y = 2.42 + i * 0.47;
    s.addShape(d.S.OVAL, { x: 6.97, y, w: 0.34, h: 0.34, fill: { color: i === 6 ? T : H.dk2 }, line: { type: 'none' }, objectName: `Step ${i + 1}` });
    text(s, String(i + 1), { x: 6.97, y, w: 0.34, h: 0.34, fontSize: 10.5, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
    text(s, t, { x: 7.42, y: y - 0.04, w: 5.2, h: 0.42, fontSize: 11.5, color: H.dk1, valign: 'middle', bold: i === 6 });
  });

  s = content('Scheduled jobs and key settings', 'HLD §5.3-5.4 · JOBS AND SETTINGS', 'The timers use unref(), so they never hold the process open when it stops. The full settings list is in DEPLOYMENT.md §4 and the LLD.');
  await d.cards(s, [
    { icon: 'FaBell', head: 'Alert check', color: AMBER, body: ['At start-up, before the API listens, then every 5 minutes', 'Re-checks every stock line in one transaction; one digest of new alerts at or above NOTIFY_MIN_SEVERITY; fulfils backorders stock now covers', 'On failure: logged; a failed send is saved as Failed'] },
    { icon: 'FaSyncAlt', head: 'ERP/WMS data sync', color: TEAL, body: ['Only when SYNC_SOURCE is not off: at start-up, then every 15 minutes; also Sync now', 'One run at a time; a tick is skipped while a run is busy', 'On failure: the run is Failed and keeps its cursor, so the next run retries'] },
    { icon: 'FaDatabase', head: 'Nightly backup', color: GREEN, body: ['On first start, then about 02:00 UTC (07:30 in India)', 'pg_dump → gzip → the backups volume; dumps older than 14 days deleted', 'On failure: [backup] FAILED; retried until the first dump succeeds'] },
  ], { cols: 3, h: 2.55, headSize: 14, bodySize: 10.5, iconSize: 0.5 });
  d.table(s, ['Setting', 'Default', 'What it changes'], [
    ['NODE_ENV', 'development', 'production: the API also serves the built web app; the cookie gets the Secure flag'],
    ['DATABASE_URL', 'file:./dev.db', 'A postgresql:// address switches the one raw SQL query (daily totals) to its PostgreSQL version'],
    ['SYNC_SOURCE', 'off', 'simulated or http schedules the sync and turns on the stale-data banner; http needs ERP_URL'],
    ['AI_PROVIDER', 'mock', 'llm with ANTHROPIC_API_KEY sends facts to Claude; without a key, a warning and the offline assistant'],
    ['SMTP_URL + ALERT_EMAIL_TO; ALERT_WEBHOOK_URL', 'empty', 'Turn on email and webhook digests; with neither, digests go to the in-app outbox'],
    ['NOTIFY_MIN_SEVERITY', 'High', 'The lowest severity sent in a digest'],
    ['SEED_DEMO_DATA (production)', 'false', 'true loads the demo data into an empty database on first start'],
  ], { y: 4.35, colW: [3.3, 1.35, 7.48], fontSize: 10, rowH: 0.3 });

  // ---------- Flows and data ----------
  d.section('Flows and data');
  s = content('Key flows', 'HLD §6 · KEY FLOWS', 'Each flow has a sequence diagram in §6 of the document. Two flows have known gaps: alerts raised inside an action are never sent in a digest, and sync rows past 5,000 in one answer are skipped (see Design notes).');
  d.table(s, ['Flow', 'Started by', 'What happens', 'Guarantee'], [
    ['Sign-in', 'POST /api/auth/login', 'Zod; bcrypt compare (a dummy hash for unknown emails); JWT (HS256, 8 h) in the httpOnly cookie ivd_token; auth.login recorded', 'Role and location come only from the signed token'],
    ['Loading Home', 'Opening Home', 'KPI cards, charts and "Needs action today" in parallel calls; scope resolved first; daily totals in one SQL query', 'Each tile loads on its own; cached 30 s per scope'],
    ['Alerts and digests', 'Timer, every 5 min', 'Plan create / resolve / re-rate (pure), one transaction; a digest by email, webhook or outbox; then backorders', 'One active alert per item; 24 h cooldown after a resolve'],
    ['Approving a transfer', 'Planner or Ops Head', 'Two Transfer movements (TRF-), both stock lines, an alert re-check and transfer.create in one transaction', 'All or nothing; the PO draft orders only the rest'],
    ['Importing stock', 'Import stock page', 'Preview labels every row; apply only with 0 errors: Adjustment movements (IMP-), alerts, import.stock', 'A file with any error changes nothing'],
    ['A sync run', 'Timer or Sync now', 'Fetch since the cursor (30 s timeout, 3 retries); check every row; one transaction; bad rows kept with the reason', 'A row is never loaded twice; a failed run keeps its cursor'],
    ['An AI question', 'AI Insights', 'Keyword rules pick the intent; the server fetches up to 25 fact rows in scope; the offline writer or Claude words them', 'The model sees only the user\'s scope and never changes data'],
    ['Applying a forecast', 'Apply on a product', '28-day weekday-seasonal forecast; reorder point = lead-time demand + 1.65 σ √L; max = reorder point + 14 days', 'Nothing changes until Apply; every Apply recorded'],
  ], { colW: [1.75, 1.7, 5.35, 3.33], fontSize: 10, rowH: [0.38, 0.58, 0.58, 0.58, 0.58, 0.58, 0.58, 0.58, 0.58] });

  s = content('Data architecture', 'HLD §7 · DATA', 'Status is calculated, never stored (D-05). Movements are signed changes, so undoing them day by day rebuilds any past day: every trend and "vs 30 days ago" comes from this (D-06).');
  d.diagram(s, [
    ['Reference', 'Location 18 · Product 180 · User 20', TEAL],
    ['Stock', 'InventoryItem 2,253 · StockMovement 2,14,034 (90 days)', H.dk2],
    ['Work to do', 'Alert 710 (680 active) · Backorder 89 (64 open)', 'C0453B'],
    ['Records', 'AuditLog · Notification: empty after the seed, grow with use', '4F6BA8'],
    ['Data sync', 'SyncRun · SyncRejection: empty after the seed', AMBER],
  ].map(([head, sub, color], i) => ({ id: `g${i}`, x: 0.6, y: 1.6 + i * 0.88, w: 5.8, h: 0.78, head, sub, color, align: 'left', headSize: 12.5, subSize: 10.5 })));
  d.table(s, ['', 'Development', 'Production'], [
    ['Database', 'SQLite file server/prisma/dev.db', 'PostgreSQL 16 (postgres:16-alpine), db-data volume'],
    ['Schema', 'schema.prisma, the source of truth', 'postgres/schema.prisma, generated; db:pg:check fails if out of date'],
    ['Migrations', '4 (SQLite)', '1 (PostgreSQL), applied at every start'],
    ['Raw SQL', 'Daily totals, SQLite version', 'Same query, PostgreSQL version, chosen from DATABASE_URL'],
    ['Data', 'npm run seed: the demo data in about 1 minute', 'Empty unless SEED_DEMO_DATA=true; then import or sync'],
    ['Backups', 'Not needed (re-seed)', 'Nightly pg_dump, kept 14 days'],
  ], { x: 6.65, w: 6.08, colW: [1.2, 2.2, 2.68], fontSize: 10, rowH: [0.36, 0.6, 0.6, 0.5, 0.6, 0.6, 0.5] });
  text(s, 'All 262 server tests pass on PostgreSQL 16.6, and the PostgreSQL seed gives the same figures as SQLite.', { x: 6.65, y: 5.45, w: 6.08, h: 0.4, fontSize: 10.5, color: MUTED, italic: true });
  d.callout(s, 'Every stock change is a movement: transfers (TRF-), imports (IMP-), backorder fulfilment (BO-) and synced rows (the source\'s reference). Money is in rupees at cost. Two covering indexes serve the movement totals (D-15).', { y: 6.1, h: 0.7, size: 11.5 });

  // ---------- Security and deployment ----------
  d.section('Security and deployment');
  s = content('Security architecture', 'HLD §8 · SECURITY', 'Statuses as in the NFR document. Details of each control, with the NFR it serves, are in §8.2.');
  const bounds = [
    ['FaLock', 'Browser → proxy', 'HTTPS (Caddy) in production; the session lives only in an httpOnly cookie'],
    ['FaNetworkWired', 'Proxy → app → database', 'Internal Compose network; ports 4000 and 5432 are not published'],
    ['FaExternalLinkAlt', 'App → outside systems', 'Outbound calls only, each switched on by a setting'],
    ['FaRobot', 'App → AI model', 'Only facts already filtered to the user\'s scope; the question as data'],
  ];
  text(s, 'Trust boundaries', { x: 0.6, y: 1.6, w: 4.4, h: 0.35, fontSize: 14, bold: true, color: H.dk2 });
  for (const [i, [icon, head, body]] of bounds.entries()) {
    const y = 2.05 + i * 1.07;
    d.card(s, 0.6, y, 4.4, 0.95, { name: `${head} boundary` });
    await d.iconCircle(s, icon, 0.77, y + 0.2, 0.5, T, 'FFFFFF', head);
    text(s, [{ text: head, options: { bold: true, color: H.dk2, fontSize: 12, breakLine: true } }, { text: body, options: { color: MUTED, fontSize: 10.5 } }], { x: 1.4, y: y + 0.07, w: 3.5, h: 0.82, valign: 'middle' });
  }
  d.table(s, ['Concern', 'Design', 'Status'], [
    ['Passwords', 'bcrypt; one message for both mistakes; a dummy hash keeps the timing equal', 'Met'],
    ['Session', 'JWT (HS256), httpOnly SameSite=Strict cookie, Secure in production; the cookie always lasts 8 h', 'Met'],
    ['Password guessing', 'No rate limit or lockout; failed attempts are not recorded (NFR-16)', 'Not built'],
    ['Authorisation', 'requireAuth + requireRole; resolveLocationScope; assertMayAct for actions', 'Met'],
    ['Input', 'Zod everywhere; 100 kB body cap (3 MB import); an over-size body gets 500, not 413', 'Partial'],
    ['Output', 'CSV and Excel formula cells neutralised; AI answers as plain text', 'Met'],
    ['HTTPS', 'Caddy with automatic certificates; tested with its local certificate only', 'Partial'],
    ['Secrets', '.env files git-ignored; Compose refuses to start without the secrets', 'Met'],
    ['Activity log', 'Append-only, 11 actions, in the action\'s transaction; the CSV export is not recorded', 'Met'],
    ['Privacy', 'Only user accounts are personal data; no retention period set yet', 'Partial'],
  ], { x: 5.25, w: 7.48, colW: [1.5, 4.93, 1.05], fontSize: 10, rowH: 0.465, statusCols: [2] });

  s = content('Deployment: Docker Compose', 'HLD §9 · DEPLOYMENT', 'Development needs only Node 20 or later: npm run dev starts the API (port 4000) and the Vite dev server (port 5173), with SQLite. Production is one server running Docker Compose; all four containers restart unless stopped.');
  s.addShape(d.S.ROUNDED_RECTANGLE, { x: 2.3, y: 1.6, w: 10.43, h: 2.95, rectRadius: 0.08, fill: { color: 'F7F9FE' }, line: { color: H.dk2, width: 1, dashType: 'dash' }, objectName: 'Docker host frame' });
  text(s, 'One server running Docker Compose · run end to end on a test machine (Windows 11, Docker Desktop); no company server or domain yet', { x: 2.45, y: 1.65, w: 10.1, h: 0.3, fontSize: 10.5, bold: true, color: H.dk2 });
  d.diagram(s, [
    { id: 'br', x: 0.6, y: 2.05, w: 1.4, h: 0.95, head: 'Browser', color: BLUE },
    { id: 'px', x: 2.75, y: 2.05, w: 2.0, h: 0.95, head: 'proxy', sub: 'caddy:2-alpine\nHTTPS, redirect, gzip', color: TEAL, subSize: 9.5 },
    { id: 'app', x: 5.65, y: 2.05, w: 2.3, h: 0.95, head: 'app', sub: 'Node 22, non-root\nAPI + built web app', color: H.dk2, subSize: 9.5 },
    { id: 'db', x: 8.85, y: 2.05, w: 1.85, h: 0.95, head: 'db', sub: 'postgres:16-alpine', color: GREEN, subSize: 9.5 },
    { id: 'vdb', x: 11.0, y: 2.05, w: 1.6, h: 0.95, head: 'db-data', sub: 'volume', color: GREY, subSize: 9.5 },
    { id: 'vc', x: 2.75, y: 3.45, w: 2.0, h: 0.85, head: 'caddy-data, caddy-config', sub: 'volumes', color: GREY, headSize: 10.5, subSize: 9.5 },
    { id: 'bk', x: 8.85, y: 3.45, w: 1.85, h: 0.85, head: 'backup', sub: 'postgres:16-alpine\ndeploy/backup.sh', color: GREEN, subSize: 9 },
    { id: 'vbk', x: 11.0, y: 3.45, w: 1.6, h: 0.85, head: 'backups', sub: 'volume', color: GREY, subSize: 9.5 },
    { id: 'ext', x: 4.75, y: 4.7, w: 4.1, h: 0.45, head: 'Optional: ERP / WMS · SMTP · webhook · Anthropic API', color: TEAL, dash: true, headSize: 10.5 },
  ], [
    ['br', 'px'], ['px', 'app', 'port 4000'], ['app', 'db', 'port 5432'], ['db', 'vdb'], ['px', 'vc'], ['bk', 'db', 'pg_dump'], ['bk', 'vbk'], ['app', 'ext', '', { dash: true }],
  ]);
  d.stats(s, [
    { value: '~50 s', label: 'first start on empty volumes: every container healthy', color: H.dk2 },
    { value: '0 rows lost', label: 'upgrade: migrations run on start and only add', color: GREEN },
    { value: '8 s', label: 'graceful stop: running requests finish, exit code 0', color: T },
    { value: '4 s', label: 'restore of a 2.2 MB dump; every row count matched', color: TEAL },
  ], { y: 5.35, h: 1.35, valueSize: 22 });

  // ---------- Fit, decisions and notes ----------
  d.section('Fit, decisions and notes');
  s = content('How the design meets the non-functional needs', 'HLD §11 · NFR FIT', 'Targets, measurements and statuses are in the NFR document; this table shows which part of the design serves each need, and where it stops.');
  d.table(s, ['Need', 'NFR', 'How the design meets it', 'Limits and gaps'], [
    ['Data freshness', '01, 02', '"Data updated N min ago"; alerts every 5 min; sync every 15 min when on; banner after 30 min', 'Sync off by default; never run on the real ERP'],
    ['Performance', '03, 04', 'Code-split pages (86 kB); 30 s cache; covering indexes; SQL daily totals. Inventory 85 ms, KPIs 0.22 s', 'Status filtered in memory; a SQL view at tens of thousands of lines'],
    ['Availability', '19', 'Restart unless stopped; 3 health checks; Caddy holds requests 20 s; graceful stop', 'One server, one instance, no failover'],
    ['Fault isolation', '21, 12', 'One transaction per action; failed sends never stop jobs; bad rows set aside; AI falls back', 'A slow ERP can keep the API down about 2 min at start'],
    ['Backup and recovery', '20', 'A dump every night, kept 14 days; a tested restore', 'Dumps stay on the same server'],
    ['Capacity', '22', 'Sized for the demo data (2 vCPU, 2 GB, 20 GB disk); 5,000 rows per sync run', 'One instance only; AuditLog and SyncRun grow without limit'],
    ['Monitoring', '23, 09', '/api/health; container health; tagged logs; sync history; banner; Activity log', 'No uptime monitor, sync-failure alert or log store'],
    ['Security', '05-08, 14-18, 26', 'See the security slide', 'No sign-in limit; HTTPS not on a real domain'],
    ['Accessibility, browsers', '10, 11, 24', 'axe (0 violations); keyboard and focus; 4 screen widths', 'Chromium-based browsers only'],
    ['Portability', '25', 'Node 20+ for development; any Docker Engine 24+', 'No time zone in the image: days split at 05:30 IST'],
    ['Maintainability', '13', 'Strict TypeScript; 368 tests; OpenAPI contract test; db:pg:check', '—'],
    ['Task completion', '27', 'Measured in the UAT session', 'UAT pending'],
  ], { colW: [1.85, 1.3, 5.2, 3.78], fontSize: 9.5, rowH: 0.39 });

  s = content('Design decisions D-01 to D-24', 'HLD §12 · DECISIONS', 'The full records, with the alternatives rejected, are in DECISIONS.md.');
  const dec = ['One repository, two npm workspaces', 'React + Vite single-page app', 'Express, not NestJS', 'SQLite via Prisma for the MVP', 'Stock status calculated, never stored', 'Seeded 90-day simulation',
    'Alerts synced by a job, 24 h cooldown', 'JWT in localStorage (superseded by D-17)', 'Role and location scoping in one function', 'AI grounded by construction', 'Rule-based question interpreter', 'Offline writer by default; Claude optional',
    'Hand-written OpenAPI + contract test', 'Each store carries its own range', 'Covering indexes for movement totals', 'Suggest transfers before purchases', 'Session in an httpOnly cookie', 'Audit trail as an append-only table',
    'Notifications with an outbox fallback', 'Import with preview, then apply', 'One manager for every location', 'ERP/WMS sync off by default; loads movements', 'Weekday-seasonal moving-average forecast', 'PostgreSQL through a generated schema'];
  const dw = (12.13 - 3 * 0.12) / 4;
  dec.forEach((t, i) => {
    const x = 0.6 + (i % 4) * (dw + 0.12), y = 1.6 + Math.floor(i / 4) * 0.7;
    const col = i === 7 ? GREY : i === 10 ? AMBER : T;
    d.card(s, x, y, dw, 0.6, { name: `D-${String(i + 1).padStart(2, '0')} card`, noShadow: true });
    s.addShape(d.S.RECTANGLE, { x, y: y + 0.08, w: 0.07, h: 0.44, fill: { color: col }, line: { type: 'none' }, objectName: 'Decision marker' });
    text(s, [{ text: `D-${String(i + 1).padStart(2, '0')}  `, options: { bold: true, color: col } }, { text: t, options: { color: i === 7 ? MUTED : H.dk1 } }], { x: x + 0.17, y, w: dw - 0.25, h: 0.6, fontSize: 10.5, valign: 'middle' });
  });
  [['Accepted', T], ['Accepted, to revisit', AMBER], ['Superseded', GREY]].forEach(([label, col], i) => {
    const x = 0.6 + i * 2.3;
    s.addShape(d.S.RECTANGLE, { x, y: 5.92, w: 0.22, h: 0.22, fill: { color: col }, line: { type: 'none' }, objectName: `Legend ${label}` });
    text(s, label, { x: x + 0.3, y: 5.88, w: 1.9, h: 0.3, fontSize: 10.5, color: MUTED, valign: 'middle' });
  });
  d.callout(s, 'D-11 is to be revisited: the keyword interpreter is offline, free and testable, but unusual phrasing can be misread. D-08 (token in localStorage) was replaced by D-17 in release 1.4.', { y: 6.3, h: 0.5, size: 11 });

  s = content('Design notes found in the code', 'HLD §13.4 · DESIGN NOTES', 'Found while reading the code for this document; not yet in the risk log. Constraints: no company server, domain, real ERP, API key or mail account yet; one developer; past reserved quantities are not stored (R-05).');
  d.table(s, ['Note', 'Effect', 'Possible response'], [
    ['Digest coverage', 'Alerts raised inside a transfer, import, sync run, backorder fulfilment or Apply are saved but never sent', 'Send the digest from those paths, or send every alert created since the last check'],
    ['Sync row cap', 'Rows past 5,000 in one answer are skipped, because the cursor still moves on', 'Agree a page size with the ERP owner, or keep the cursor at the last row used'],
    ['Start waits for the first sync', 'A silent ERP keeps the API and its health check down for about 2 minutes', 'Start listening first, then sync in the background'],
    ['One instance only', 'The timers, the sync lock and the AI rate limit live in the process', 'Run one app container; move them to the database first'],
    ['Over-size request body', 'Answered 500 INTERNAL_ERROR instead of 413', 'Map the body parser\'s size error in the error handler'],
    ['Sign-in not limited', 'Unlimited password guessing; failed attempts leave no trace', 'A rate limit or lockout, and a record of failures (NFR-16)'],
    ['Scheduled sync not logged', 'Only Sync now writes sync.run, but FR-30 says every run is recorded', 'Record scheduled runs, or point FR-30 at the run history'],
    ['No time zone in the image', 'Days split at midnight UTC, which is 05:30 in India', 'Set TZ (for example Asia/Kolkata) in the Docker setup'],
    ['Cookie lifetime fixed', 'The cookie lasts 8 hours whatever JWT_EXPIRES_IN says', 'Derive the cookie\'s age from JWT_EXPIRES_IN'],
    ['CSV export not audited', 'The Excel export writes export.inventory; the CSV export writes nothing', 'Record the CSV export too'],
    ['Forecast message', 'Says "No sales in the last 90 days", but the check is on 28 days', 'Change the message to 28 days'],
  ], { colW: [2.35, 5.2, 4.58], fontSize: 9.5, rowH: [0.34, 0.42, 0.38, 0.38, 0.38, 0.37, 0.37, 0.38, 0.37, 0.37, 0.37, 0.37] });
  d.callout(s, 'The NFR document tracks most of these as open items 10 to 16 (§13). Fix the row cap, the digest coverage and the start-up wait before go-live.', { y: 6.4, h: 0.45, size: 11.5, color: AMBER });

  await d.signoff({
    statement: 'Approving this document confirms that the design meets the requirements in the PRD, the User Stories and the NFR document, and accepts the limits and design notes listed in it.',
    rows: [['Harish', 'Mentor / design reviewer'], ['Meera', 'Product owner'], ['[Name]', 'IT / operations'], ['Sandeep Godugu', 'Author']],
  });

  return d.saveDeck();
};
