// Required Docs deck 4: Low-Level Design (docs/Required Docs/04-LLD.md).
const { rdDeck, H, MUTED } = require('./rd-common');

const BLUE = '3E7CD8', TEAL = '1F8FA0', GREEN = '2E9E6B', AMBER = 'C9801F', RED = 'C0453B', GREY = '8A96B8';

module.exports = async function build() {
  const d = rdDeck(4);
  const { content, text, pres, chartText } = d;
  const T = d.P.color;

  // A panel of monospaced pseudo-code with a coloured title bar.
  const code = (s, x, y, w, h, title, lines, { size = 10.5, color = H.dk2 } = {}) => {
    d.card(s, x, y, w, h, { name: `${title} panel` });
    s.addShape(d.S.RECTANGLE, { x, y, w, h: 0.4, fill: { color }, line: { type: 'none' }, objectName: `${title} title bar` });
    text(s, title, { x: x + 0.15, y, w: w - 0.3, h: 0.4, fontSize: 11.5, bold: true, color: 'FFFFFF', valign: 'middle' });
    text(s, lines.join('\n'), { x: x + 0.15, y: y + 0.5, w: w - 0.3, h: h - 0.6, fontSize: size, fontFace: 'Consolas', color: H.dk1, paraSpaceAfter: 2 });
  };

  await d.titleSlide({
    title: 'Low-Level Design',
    subtitle: 'Where each behaviour lives in the code and exactly how it works: modules, tables, endpoints, rules and tests',
    notes: 'The LLD names the file, function, table, field, constant and setting behind each behaviour, so a developer can change one part without breaking another. It does not repeat why the product exists or why each design choice was made.',
  });

  await d.docControl({
    purpose: 'Answers "where is this done, and exactly how?" for release 1.5.0: code structure, request pipeline, settings, data model, the 40 API operations, business rules, jobs, client design, errors, tests and the build.',
    audience: 'Developers, reviewers and testers; whoever maintains the system next',
    sources: ['The code of release 1.5.0: server/, client/, Dockerfile, docker-compose.yml, deploy/', 'openapi.json, schema.prisma and the test files'],
    related: ['This pack: 01 PRD, 02 User Stories, 03 HLD, 05 NFR', 'API.md, Data Dictionary, DEPLOYMENT.md, REVIEW_CHECKLIST.md'],
    notes: 'Paths are relative to the repository root. Money is in Indian rupees, formatted en-IN.',
  });

  await d.packSlide();

  // ---------- Code ----------
  d.section('Code structure');
  let s = content('Code structure and layering rules', 'LLD §2 · CODE STRUCTURE', 'One repository with two npm workspaces. Allowed values (roles, statuses, types) are defined once in domain/constants.ts: Zod validates against them and TypeScript derives the types from them.');
  d.diagram(s, [
    { id: 'r', x: 0.6, y: 1.6, w: 3.6, h: 1.55, head: 'Repository root', sub: 'package.json (workspaces, Node 20+)\nDockerfile · docker-compose.yml\ndeploy/: Caddyfile, entrypoint, backup.sh\nscripts/: ensure-env, make-postgres-schema', color: GREY, align: 'left', valign: 'top', subSize: 10 },
    { id: 's', x: 0.6, y: 3.3, w: 3.6, h: 3.45, head: 'server/', sub: 'prisma/: schema.prisma (source of truth),\n  4 migrations, postgres/ (generated), seed\nsrc/index.ts: jobs, listen, graceful stop\nsrc/app.ts: createApp()\nsrc/config/env.ts: settings (Zod)\nsrc/middleware/: auth, errorHandler, rateLimit\nsrc/routes/: one router per resource\nsrc/services/: business logic, ai/, sync/\nsrc/utils/: AppError, csv, xlsx, dates\ntests/: 23 files', color: H.dk2, align: 'left', valign: 'top', subSize: 10 },
    { id: 'c', x: 4.4, y: 1.6, w: 3.6, h: 5.15, head: 'client/', sub: 'vite.config.ts: port 5173, /api proxy\nsrc/main.tsx: QueryClient, providers\nsrc/App.tsx: routes, lazy pages\nsrc/api/: TanStack Query hooks\nsrc/auth/: AuthContext, RequireAuth\nsrc/state/: LocationScope\nsrc/components/: layout, ui, charts,\n  dashboard, ErrorBoundary\nsrc/pages/: one folder per page\nsrc/hooks/, src/lib/ (api.ts, format.ts)\nsrc/test/: setup, render, a11y\n\n20 client test files', color: BLUE, align: 'left', valign: 'top', subSize: 10 },
  ]);
  d.card(s, 8.25, 1.6, 4.48, 5.15, { name: 'Layering rules card' });
  await d.iconCircle(s, 'FaLayerGroup', 8.47, 1.8, 0.5, T, 'FFFFFF', 'Layering');
  text(s, 'Layering rules', { x: 9.1, y: 1.82, w: 3.5, h: 0.45, fontSize: 16, bold: true, color: H.dk2, fontFace: 'Century Schoolbook' });
  const rules = [
    ['Routes ', 'parse and validate with Zod, resolve the scope, call one service, send JSON or a file. No business rules.'],
    ['Services ', 'never touch req or res; they throw AppError.'],
    ['Pure functions ', '(status rules, metrics, KPI maths, alert planner, transfer builder, forecast, question interpreter) are tested without a database.'],
    ['Every stock write ', 'runs in one Prisma $transaction that also re-checks the alerts it touched (syncAlertsForItems) and, for a person\'s action, writes the audit row.'],
  ];
  text(s, rules.map(([k, v], i) => [
    { text: k, options: { bold: true, color: H.dk2, bullet: { indent: 12 } } },
    { text: v, options: { color: H.dk1, breakLine: i < rules.length - 1 } },
  ]).flat(), { x: 8.47, y: 2.45, w: 4.1, h: 4.2, fontSize: 12, paraSpaceAfter: 8 });

  s = content('Sign-in and location scope', 'LLD §3.3-3.4 · REQUEST PIPELINE', 'Middleware order in app.ts: helmet → CORS → JSON body (3 MB on /api/import, 100 kB elsewhere) → /api/health → /api/auth → requireAuth + requireRole → feature routers → static client (production) → 404 → error handler.');
  code(s, 0.6, 1.6, 6.0, 3.85, 'requireAuth and login (middleware/auth.ts, authService.ts)', [
    'requireAuth(req):',
    '  token = Bearer header, else the ivd_token cookie',
    '  no token        -> 401 "Please log in to continue"',
    '  req.user = verifyToken(token)   # HS256, payload',
    '                                  # checked with Zod',
    '',
    'login(email, password):',
    '  user = User with the lower-cased email',
    '  ok = bcrypt.compare(password,',
    '         user ? user.passwordHash : DUMMY_HASH)',
    '  no user or not ok -> 401 "Invalid email or password"',
    '  recordAudit(user, "auth.login")',
    '  token = jwt.sign(..., expiresIn: JWT_EXPIRES_IN)',
  ], { size: 10 });
  code(s, 6.85, 1.6, 5.88, 3.85, 'resolveLocationScope (services/accessScope.ts)', [
    'resolveLocationScope(user, requested?):',
    '  if user.role == "Manager":',
    '    no locationId           -> 403',
    '    requested != locationId -> 403',
    '    return user.locationId',
    '  return requested       # undefined = all',
    '',
    'applyRegion(scope, region?):',
    '  no region -> scope unchanged',
    '  region    -> its locations, limited to',
    '               the scope (never wider)',
    '',
    'A record outside the scope answers 404 (D-09)',
  ], { size: 10, color: T });
  d.table(s, ['Cookie ivd_token', 'Token', 'Known gaps'], [[
    'httpOnly · SameSite=Strict · Path=/api · Secure in production · max-age 8 h (AUTH_COOKIE_MAX_AGE_MS)',
    'Role and location come from the token, not the database: a change applies from the next sign-in. No server-side revocation',
    'Sign-in attempts are not limited (NFR-16). The cookie lasts 8 h whatever JWT_EXPIRES_IN says: keep the two equal',
  ]], { y: 5.6, colW: [4.0, 4.1, 4.03], fontSize: 10, rowH: [0.32, 0.8], boldCol0: false });

  s = content('Configuration', 'LLD §4 · CONFIGURATION', 'config/env.ts loads server/.env and parses process.env with Zod once. An invalid setting stops start-up and lists only the names of the bad settings. Docker always uses the defaults of LLM_MODEL, AI_REQUESTS_PER_MINUTE and JWT_EXPIRES_IN.');
  d.table(s, ['Variable', 'Rule', 'Default', 'Used by'], [
    ['JWT_SECRET', 'text, at least 16 characters', 'required', 'Token signing'],
    ['JWT_EXPIRES_IN', 'jsonwebtoken format', '8h', 'Token lifetime (the cookie stays 8 h)'],
    ['DATABASE_URL', 'text', 'file:./dev.db', 'Prisma; postgres(ql): switches the raw SQL'],
    ['API_PORT · NODE_ENV · CORS_ORIGIN', 'number · development/test/production · text', '4000 · development · localhost:5173', 'Listen; Secure cookie and static client; cors()'],
    ['AI_PROVIDER · ANTHROPIC_API_KEY · LLM_MODEL', 'mock or llm · optional · text', 'mock · not set · claude-opus-5-5', 'AI writer; llm without a key falls back to mock'],
    ['AI_REQUESTS_PER_MINUTE', 'whole number > 0', '20', 'AI rate limit, per user, in memory'],
    ['SMTP_URL · ALERT_EMAIL_FROM · ALERT_EMAIL_TO', 'optional · optional · comma list', 'not set · no-reply@localhost · empty', 'Email channel'],
    ['ALERT_WEBHOOK_URL · NOTIFY_MIN_SEVERITY', 'full URL · High/Medium/Low', 'not set · High', 'Webhook channel; digest filter'],
    ['SYNC_SOURCE · SYNC_INTERVAL_MINUTES', 'off/simulated/http · 1–1440', 'off · 15', 'Data sync and its timer (D-22)'],
    ['SYNC_STALE_AFTER_MINUTES', '1–10080', '30', 'Stale-sync banner'],
    ['ERP_URL · ERP_API_KEY', 'full URL, required for http · optional', 'not set', 'HTTP source; the key is sent as Bearer'],
    ['Docker only: SEED_DEMO_DATA · BACKUP_KEEP_DAYS · SITE_ADDRESS · POSTGRES_*', 'see DEPLOYMENT.md §4', 'false · 14 · localhost', 'Entrypoint, backup, Caddy, Compose'],
  ], { colW: [3.65, 2.85, 2.6, 3.03], fontSize: 9.5, rowH: 0.4 });

  // ---------- Data and API ----------
  d.section('Data and API');
  s = content('Data model: 11 tables', 'LLD §5 · DATA MODEL', 'Status, available quantity, stock value, daily sales, days of cover and suggested reorder are computed on every read, never stored (D-05). AuditLog.userId has no foreign key, so entries outlive the user; the other foreign keys cascade.');
  d.table(s, ['Table', 'Main fields', 'Keys and indexes'], [
    ['Location · Product', 'name, type, city, region · sku, name, category, unitCost, unitPrice, supplier', 'sku unique; index category'],
    ['InventoryItem', 'productId, locationId, quantityOnHand, quantityReserved, reorderPoint, maxStock, lastUpdated', 'unique [productId, locationId]'],
    ['StockMovement', 'productId, locationId, type, quantity (signed), timestamp, reference', '2 covering indexes (D-15); index reference'],
    ['Alert', 'inventoryItemId, type, severity, status, createdAt, updatedAt, resolvedAt', '[status, severity], [inventoryItemId]'],
    ['User', 'name, email, passwordHash (bcrypt, cost 10), role, locationId (Managers)', 'email unique'],
    ['AuditLog · Notification', 'userName, role, action, entityType, summary, details · channel, recipient, status, error', '[createdAt], [action, createdAt]'],
    ['SyncRun · SyncRejection', 'source, status, rows read / applied / skipped / rejected, cursor, error · rowJson, reason', '[status, finishedAt]; [runId]'],
    ['Backorder', 'productId, locationId, quantity, customerRef, status, createdAt, fulfilledAt', '[status, locationId]'],
  ], { w: 8.0, colW: [1.85, 4.15, 2.0], fontSize: 9.5, rowH: [0.34, 0.55, 0.55, 0.48, 0.48, 0.48, 0.55, 0.55, 0.48] });
  d.table(s, ['Reference', 'Written by'], [
    ['PO-, SO-, ADJ-', 'the seed'], ['TRF-', 'seed and createTransfer (pair − / +)'], ['IMP-', 'applyImport (Adjustment)'],
    ['BO-', 'shipBackorder (Outbound)'], ['ERP-', 'simulated sync source'], ['as sent', 'HTTP sync source'],
  ], { x: 8.85, w: 3.88, colW: [1.25, 2.63], fontSize: 10, rowH: 0.36 });
  text(s, [
    { text: 'Migrations: ', options: { bold: true, color: H.dk2 } }, { text: '4 SQLite (init; covering indexes; audit and notifications; phase 2) and 1 PostgreSQL (the whole schema).', options: { breakLine: true } },
    { text: 'Seed: ', options: { bold: true, color: H.dk2 } }, { text: 'deterministic mulberry32; today treated as a Thursday, so the figures never change, only the dates.' },
  ], { x: 8.85, y: 4.75, w: 3.88, h: 2.0, fontSize: 10.5, color: H.dk1, paraSpaceAfter: 6 });

  s = content('API: 40 operations', 'LLD §6 · API', 'openapi.json (OpenAPI 3.1) lists the same 40 operations, and openapi.contract.test.ts keeps it in step with the routes. Every non-public route can answer 401 and 400 VALIDATION_ERROR; a Manager asking for another location gets 403.');
  const areas = [
    ['Health and sign-in', '1–4', 'Public: health, login, logout · signed in: me', GREY],
    ['Home and analytics', '5, 6, 30, 31', 'KPIs, trends (days or from–to), ageing, regions', BLUE],
    ['Inventory and products', '7–13', 'List, CSV and Excel export, Apply forecast*, product, movements, forecast', H.dk2],
    ['Alerts', '14, 15', 'List; acknowledge (all) or resolve*', RED],
    ['AI Insights', '16–18', 'Status, daily summary, ask: 20 a minute per user, else 429', '7B5CC4'],
    ['Transfers and POs', '19–23', 'Suggestions, approve*, PO draft as JSON, Excel and CSV', T],
    ['Backorders', '37, 38', 'List with summary; fulfil*', AMBER],
    ['Admin areas*', '24–29, 33–36', 'Notifications, activity log, import, data sync status, runs, rejections, Sync now', TEAL],
    ['Reference and freshness', '32, 39, 40', 'Data freshness, locations, categories', GREEN],
  ];
  const aw = (12.13 - 2 * 0.2) / 3;
  areas.forEach(([head, nums, body, col], i) => {
    const x = 0.6 + (i % 3) * (aw + 0.2), y = 1.6 + Math.floor(i / 3) * 1.25;
    d.card(s, x, y, aw, 1.1, { name: `${head} area` });
    s.addShape(d.S.RECTANGLE, { x, y: y + 0.12, w: 0.07, h: 0.86, fill: { color: col }, line: { type: 'none' }, objectName: 'Area marker' });
    text(s, [{ text: head, options: { bold: true, color: H.dk2, fontSize: 13 } }, { text: `   #${nums}`, options: { color: col, fontSize: 10.5, bold: true, breakLine: true } }, { text: body, options: { color: MUTED, fontSize: 11 } }], { x: x + 0.22, y: y + 0.08, w: aw - 0.35, h: 0.95, valign: 'middle', paraSpaceAfter: 3 });
  });
  d.callout(s, '* Actors only: the Planner and the Operations Head (assertMayAct or requireRole). Main errors: 404 for a record outside the scope; 409 for an alert change that is not allowed, a backorder already fulfilled or short of stock, a sync already running or switched off, and Apply with no recent sales.', { y: 5.4, h: 0.85, size: 11.5 });
  text(s, 'Region filter on #5, #6, #7–9, #19, #21–23, #30 and #37. The full request and response shapes, with examples, are in API.md.', { x: 0.6, y: 6.35, w: 12.13, h: 0.35, fontSize: 10.5, color: MUTED, italic: true });

  // ---------- Business logic ----------
  d.section('Business logic');
  s = content('Stock rules and alerts', 'LLD §7.1-7.3 · BUSINESS LOGIC', 'stockRules.ts and the alert planner are pure functions; the seed, the API, the jobs and the AI all use them, so every page shows the same numbers. Severity: Low is High when available ≤ reorderPoint ÷ 2; Overstock is Medium above 1.5 × maxStock.');
  code(s, 0.6, 1.6, 5.9, 2.65, 'Status (stockRules.ts): the first rule that matches wins', [
    'available = max(0, onHand − reserved)',
    'status = OutOfStock  if available == 0',
    '         Low         if available <= reorderPoint',
    '         Overstock   if onHand > maxStock',
    '         Healthy     otherwise',
  ], { size: 11 });
  code(s, 0.6, 4.45, 5.9, 2.3, 'Per row (inventoryService.loadInventoryRows)', [
    'avgDailyOutbound = units sold in 30 days ÷ 30',
    'daysOfCover      = available ÷ avgDailyOutbound',
    'suggestedReorder = 0 if available > reorderPoint,',
    '   else max(5, floor((maxStock − available)÷5)×5)',
  ], { size: 10.5, color: BLUE });
  code(s, 6.75, 1.6, 5.98, 5.15, 'planAlertChanges (alertService.ts), pure', [
    'wanted = evaluateAlert(item)  # type + severity',
    'for each active alert of the item:',
    '  same type, none kept yet -> keep it;',
    '     severity differs      -> updateSeverity',
    '  otherwise                -> resolve',
    'if wanted and nothing kept',
    '   and no alert of this item and type was',
    '   resolved in the last 24 h:',
    '     create { inventoryItemId, type, severity }',
    '',
    'syncAlerts (every 5 min, all items) and',
    'syncAlertsForItems (inside each stock write)',
    'apply the plan in one transaction.',
    '',
    'Only syncAlerts\' new alerts go into a digest:',
    'alerts made inside an action are never sent.',
  ], { size: 10.5, color: RED });

  s = content('Transfers, forecast and the data sync', 'LLD §7.4, 7.8, 7.9 · BUSINESS LOGIC', 'Each rule is in one service and runs inside one transaction when it writes. The purchase-order draft subtracts what suggested transfers already cover (D-16); an import applies only with 0 errors in its preview (D-20).');
  code(s, 0.6, 1.6, 4.0, 5.15, 'Transfer suggestions', [
    'target  = reorderPoint',
    '        + 14 × avgDailyOutbound',
    'surplus = floor(available − target)',
    'need    = min(ceil(target − available),',
    '              maxStock − onHand)',
    '',
    'per product, receivers OutOfStock',
    'first, then lowest days of cover:',
    '  donor = another location with',
    '    ≥ 5 spare: Overstock first,',
    '    then the largest surplus',
    '  qty = packs of 5, never more',
    '    than fits under maxStock',
    '  a donor\'s units are never',
    '    promised twice',
  ], { size: 10, color: T });
  code(s, 4.75, 1.6, 4.0, 5.15, 'Forecast (forecast.ts)', [
    'level = mean of the last 28 days',
    'weekdayIndex[w] = weekday mean',
    '                  ÷ 90-day mean',
    'sigma = error over the last 28 days',
    'forecast = level × weekdayIndex[w]',
    '           for 28 days',
    '',
    'leadTime: Warehouse 7, Store 3',
    'reorderPoint = ceil(lead-time demand',
    '        + 1.65 × sigma × √leadTime)',
    'maxStock = ceil((reorderPoint',
    '        + 14 × level) ÷ 5) × 5',
    '',
    'level 0 -> 409 (the message says',
    '  90 days; the check is 28 days)',
  ], { size: 10, color: GREEN });
  code(s, 8.9, 1.6, 3.83, 5.15, 'runSync (sync/syncService.ts)', [
    'one run per process',
    'cursor = newest Succeeded run',
    'batch = fetchChanges(cursor)',
    '  HTTP: GET ERP_URL?since=,',
    '  30 s timeout, 4 attempts',
    'rows = first 5,000 rows',
    'planRows: shape, SKU, location,',
    '  sign, not future, stock ≥ 0,',
    '  reference not loaded before',
    'one transaction: movements,',
    '  stock, rejections, alerts,',
    '  backorders',
    'Succeeded: new cursor',
    'Failed: error, cursor kept',
  ], { size: 10, color: TEAL });

  // ---------- Runtime ----------
  d.section('Runtime and client');
  s = content('Process lifecycle', 'LLD §8 · JOBS AND LIFECYCLE', 'Both timers use unref(). The sync cannot overlap itself; the alert job has no such guard. Both run in every app process, so a second instance would run them twice.');
  d.flow(s, [
    { head: 'Settings', body: ['env.ts validates every setting', 'A bad one stops the process'] },
    { head: 'Alert check', body: ['await runAlertSync()', 'Then a 5-minute timer'] },
    { head: 'First sync', body: ['Only when SYNC_SOURCE is on', 'await runDataSync(), then its timer'] },
    { head: 'Listen', body: ['createApp().listen(4000)', '"[server] API ready …"'] },
  ], { w: 7.4, bodyH: 1.35, bodySize: 11 });
  d.flow(s, [
    { head: 'SIGTERM', body: ['Connection: close on every answer'] },
    { head: 'Finish', body: ['server.close(); idle connections closed every 100 ms'] },
    { head: 'Exit 0', body: ['prisma.$disconnect(); a safety timer exits after 8 s'] },
  ], { y: 4.05, w: 7.4, bodyH: 1.1, bodySize: 11 });
  d.callout(s, 'Steps 2 and 3 finish before the server listens. With SYNC_SOURCE=http and an ERP that does not answer, the first run takes about 2 minutes (4 attempts of up to 30 s, plus 1 + 2 + 4 s), longer with Retry-After. Until then /api/health does not answer, so Docker and Caddy see the app as down (NFR open item 14).', { x: 8.25, y: 1.65, w: 4.48, h: 2.25, size: 11.5, color: AMBER });
  d.callout(s, 'Compose: init: true passes the signal to Node; stop_grace_period 10 s leaves room for the 8-second window. Only SIGTERM is handled; Ctrl+C in development keeps Node\'s default.', { x: 8.25, y: 4.05, w: 4.48, h: 1.75, size: 11.5, color: H.dk2 });
  d.callout(s, 'Timers: alert check every 5 minutes (ALERT_SYNC_INTERVAL_MS); data sync every SYNC_INTERVAL_MINUTES (15). Logs: [alerts], [notify], [backorders], [sync].', { y: 6.05, h: 0.65, size: 11.5 });

  s = content('Client: data, cache and refresh', 'LLD §9 · CLIENT DESIGN', 'Every query key includes every filter, so each combination is cached apart and going back to an earlier filter is instant. Filters live in the URL, so a view can be bookmarked or shared.');
  d.table(s, ['Query key', 'Cache rule'], [
    ['dashboard (KPIs, trends; with location, region, period)', 'fresh 30 s; trends keep the previous data'],
    ['inventory, product, movements, forecast, backorders', 'fresh 30 s; keeps the last page'],
    ['alerts, analytics, transfers, purchase orders, audit', 'fresh 30 s (default)'],
    ['ai status / ai summary', '10 minutes / 15 minutes'],
    ['status freshness, sync status, runs, rejections', 'refetched every 60 s'],
    ['locations, categories', '10 minutes'],
  ], { w: 6.5, colW: [3.85, 2.65], fontSize: 10.5, rowH: 0.39 });
  d.table(s, ['After this change', 'Refresh'], [
    ['Acknowledge or resolve an alert', 'alerts and dashboard'],
    ['Transfer, fulfil, Apply forecast, Sync now, import apply', 'every query'],
    ['Test notification', 'notifications'],
    ['Home "Refresh"', 'dashboard, transfers, POs, analytics, alerts, status'],
  ], { x: 7.3, w: 5.43, colW: [2.75, 2.68], fontSize: 10.5, rowH: [0.42, 0.55, 0.55, 0.42, 0.55] });
  await d.cards(s, [
    { icon: 'FaUserLock', head: 'Session', color: H.dk2, body: ['AuthContext keeps the token in memory only; a 401 from any call signs the user out and clears the cache'] },
    { icon: 'FaMapMarkerAlt', head: 'Scope', color: T, body: ['LocationScope holds location and region; a Manager\'s location is locked and there is no region filter'] },
    { icon: 'FaUniversalAccess', head: 'States and access', color: GREEN, body: ['Lazy pages with an error boundary each; loading, empty and error states; axe on every page (NFR-10)'] },
  ], { y: 4.6, h: 2.15, cols: 3, headSize: 13.5, bodySize: 11, iconSize: 0.45 });

  s = content('Errors and logging', 'LLD §10 · ERRORS AND LOGGING', 'Every error leaves the server as { "error": { "code", "message" } } (NFR-07). The server does not log each request; in Docker, Caddy writes one JSON access-log line per request. Secrets never reach the logs.');
  d.table(s, ['Source', 'Status', 'code'], [
    ['AppError.badRequest, Zod, malformed JSON', '400', 'VALIDATION_ERROR'],
    ['AppError.unauthorized', '401', 'UNAUTHORIZED'],
    ['AppError.forbidden', '403', 'FORBIDDEN'],
    ['AppError.notFound, unknown route', '404', 'NOT_FOUND'],
    ['AppError.conflict', '409', 'CONFLICT'],
    ['AI rate limit (with Retry-After)', '429', 'RATE_LIMITED'],
    ['Anything else; details only in the log', '500', 'INTERNAL_ERROR'],
  ], { w: 6.3, colW: [3.55, 0.8, 1.95], fontSize: 10.5, rowH: 0.42 });
  d.callout(s, 'Gap: a body over the size limit (entity.too.large, 413) is not mapped, so the client gets 500 INTERNAL_ERROR and the log shows [unhandled error] (NFR open item 10).', { x: 0.6, y: 5.15, w: 6.3, h: 0.95, size: 11.5, color: AMBER });
  d.table(s, ['Log prefix', 'Lines'], [
    ['[server]', 'API ready; stopping; requests still running after 8 s'],
    ['[alerts]', 'created, resolved and re-rated counts; could not sync'],
    ['[notify]', 'digest result per channel; a send failed'],
    ['[backorders]', 'fulfilled from new stock'],
    ['[sync]', 'loaded, skipped and rejected counts; run failed'],
    ['[ai]', 'provider in use; missing key; fell back to offline'],
    ['[unhandled error]', 'any error that reached the 500 branch'],
    ['[entrypoint], [backup]', 'Docker seed; backup written, failed or stopping'],
  ], { x: 7.15, w: 5.58, colW: [1.85, 3.73], fontSize: 10.5, rowH: 0.42 });
  text(s, 'Sign-ins are recorded in the activity log, not in the server log.', { x: 7.15, y: 5.55, w: 5.58, h: 0.4, fontSize: 10.5, italic: true, color: MUTED });

  // ---------- Tests and build ----------
  d.section('Tests and build');
  s = content('Test design: 368 tests', 'LLD §11 · TESTS', 'Vitest throughout. The server suite runs against the full seeded database (globalSetup resets and seeds once) through Supertest with one createApp(); a PostgreSQL TEST_DATABASE_URL runs it on PostgreSQL. The client suite uses Testing Library and axe-core.');
  const suites = [['ai', 29], ['openapi.contract', 28], ['calculations', 20], ['stockRules', 20], ['ai.api', 17], ['inventory.api', 16], ['auth.api', 15], ['phase2.api', 11], ['alerts.api', 10], ['import.api', 10], ['sync.api', 10], ['transfers.api', 10], ['dashboard.api', 9], ['backorders.api', 8], ['seedData', 8], ['products.api', 7], ['analytics.api', 6], ['forecast', 6], ['app', 5], ['notifications.api', 5], ['purchaseOrders.api', 5], ['audit.api', 4], ['status.api', 3]];
  s.addChart(pres.charts.BAR, [{ name: 'Tests', labels: suites.map((x) => x[0]), values: suites.map((x) => x[1]) }], {
    x: 0.6, y: 1.55, w: 7.4, h: 5.25, barDir: 'bar', barGapWidthPct: 35, chartColors: [T],
    showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 8.5, dataLabelColor: '1A1F3C',
    catAxisLabelColor: MUTED, catAxisLabelFontSize: 8.5, catAxisOrientation: 'maxMin', valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    showTitle: true, title: 'Server tests per file (262 in 23 files)', titleFontSize: 11.5, titleColor: '1E2761', showLegend: false, ...chartText,
  });
  d.stats(s, [
    { value: '262', label: 'server tests in 23 files', color: H.dk2 },
    { value: '106', label: 'client tests in 20 files', color: BLUE },
  ], { x: 8.25, y: 1.6, w: 4.48, h: 1.3, valueSize: 28 });
  d.card(s, 8.25, 3.1, 4.48, 3.65, { name: 'Client suites card' });
  text(s, [
    { text: 'Largest client suites', options: { bold: true, color: H.dk2, fontSize: 12.5, breakLine: true } },
    ...[['Home page', 9], ['Layout and menu', 9], ['Shared UI components', 8], ['Transfers', 8], ['Accessibility (axe)', 7], ['Alerts', 7], ['AI Insights', 7], ['Data sync and the banner', 6]]
      .map(([n, c], i, a) => ({ text: `${n}: ${c}`, options: { bullet: { indent: 12 }, breakLine: i < a.length - 1 } })),
  ], { x: 8.45, y: 3.25, w: 4.1, h: 2.55, fontSize: 11.5, color: H.dk1, paraSpaceAfter: 3 });
  text(s, 'Not covered by a test: the per-user AI rate limit (NFR-08). axe runs with the colour-contrast and region rules off.', { x: 8.45, y: 5.85, w: 4.1, h: 0.8, fontSize: 10.5, color: AMBER, bold: true });

  s = content('Build and runtime', 'LLD §12 · BUILD AND RUNTIME', 'Local development: npm install (creates server/.env and the Prisma client), npm run seed, then npm run dev (API on 4000, web app on 5173). In production one Node process serves both the API and the built client.');
  d.table(s, ['Script', 'Runs'], [
    ['npm run dev', 'Server (tsx watch) and client (vite) together'],
    ['npm run build · test · typecheck', 'The server\'s, then the client\'s'],
    ['npm run seed', 'prisma migrate reset --force, then the seed'],
    ['npm run db:pg:schema · db:pg:check', 'Write, or check, the generated PostgreSQL schema'],
    ['-w server db:pg:deploy · db:pg:generate · seed:pg', 'The same commands on the PostgreSQL schema'],
    ['npm run screenshots', 'README screenshots through playwright-core'],
  ], { w: 5.8, colW: [2.55, 3.25], fontSize: 10.5, rowH: 0.5 });
  d.table(s, ['Docker piece', 'What it does'], [
    ['Dockerfile: build', 'node:22-bookworm-slim; npm ci; PostgreSQL Prisma client; builds server and client'],
    ['Dockerfile: runtime', 'NODE_ENV=production; non-root node user; files owned by root; curl for the health check'],
    ['docker-entrypoint.sh', 'migrate deploy; demo data into an empty database if SEED_DEMO_DATA=true; then exec'],
    ['Caddyfile', 'HTTPS to app:4000; gzip; waits 20 s for a restarting app; HSTS on a public host only'],
    ['backup.sh', 'Every 30 s: at 02:00 UTC (or first start) pg_dump | gzip to a .tmp, then rename; keep 14 days'],
  ], { x: 6.6, w: 6.13, colW: [1.8, 4.33], fontSize: 10.5, rowH: [0.42, 0.6, 0.6, 0.6, 0.6, 0.6] });
  d.callout(s, 'Compose: db (pg_isready), app (waits for a healthy db; init: true; port 4000 internal only), proxy (ports 80 and 443) and backup (waits for db and app). The image sets no time zone, so in Docker a day is a UTC day (NFR open item 15).', { y: 5.45, h: 0.95, size: 11.5, color: H.dk2 });

  await d.signoff({
    statement: 'Approving this document confirms that it describes release 1.5.0 as built and can be used to change and support the code.',
    rows: [['Harish', 'Mentor'], ['Meera', 'Product owner'], ['[Name]', 'Developer (peer review)'], ['Sandeep Godugu', 'Author']],
    notes: 'The same sign-off table is in §14 of the LLD.',
  });

  return d.saveDeck();
};
