// SDLC phase 6: Deployment. Source: deliverables 07 (handover runbook), README.
const { createDeck, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 6, docId: 'IVD-SDLC-06', docTitle: 'Deployment and Release Plan' });
  const { content, text } = d;
  const T = d.P.color;

  await d.titleSlide({
    title: 'Deployment and Release Plan',
    subtitle: 'Target environment, configuration, release procedure, go-live checklist, backup and rollback',
    notes: 'The deployment phase moves a tested build into an environment where users can reach it. The production build is tested; the shared server is not yet provisioned, so this is the agreed procedure.',
  });

  await d.docControl({
    purpose: 'Give the exact, repeatable steps to install, configure, release, verify and roll back the application, and the checks that must pass before go-live.',
    audience: 'Maintainer / IT operations, mentor, sponsor',
    sources: ['07 Technical Handover Guide and Runbook', 'README.md (Getting started)', 'server/.env.example'],
    related: ['IVD-SDLC-05 Test Summary Report', 'IVD-SDLC-07 Operations and Support'],
  });

  d.section('Readiness');
  let s = content('Deployment status', null, 'An honest picture of where deployment stands today.');
  await d.cards(s, [
    { icon: 'FaCheckCircle', head: 'Done and verified', color: '2E9E6B', body: ['Release v1.4.0: npm run build succeeds for client and server', 'node server/dist/index.js starts and answers /api/health', 'Fresh-machine test: install, seed, test, build, run', 'httpOnly cookie sessions (v1.4)', 'Runs locally on Windows with npm.cmd'] },
    { icon: 'FaHourglassHalf', head: 'Ready, not yet done', color: 'C9801F', body: ['Company server not yet provisioned', 'HTTPS certificate and domain name', 'Production JWT secret in a secret manager', 'SMTP or webhook for alert notifications (optional)', 'Uptime monitor on /api/health'] },
    { icon: 'FaForward', head: 'Phase 2', color: '6B7A99', body: ['Live ERP / WMS data sync', 'PostgreSQL for multi-user scale', 'Live Claude answers (API key)', 'Shared rate limiter'] },
  ], { cols: 3, h: 3.3, bodySize: 13 });
  d.callout(s, 'Bottom line: the release is technically ready. What remains is infrastructure (server, domain, certificate, secrets) owned by IT operations.', { y: 5.15, h: 0.8, size: 14, color: H.dk2 });

  d.section('Architecture');
  s = content('Target deployment architecture', null, 'nginx serves the static web app and forwards /api to the Node API. The API is kept running by a process manager.');
  d.diagram(s, [
    { id: 'u', x: 0.6, y: 2.6, w: 2.2, h: 1.3, head: 'Users', sub: 'Browser on desktop,\ntablet or phone', color: '3E7CD8' },
    { id: 'n', x: 3.6, y: 2.6, w: 2.6, h: 1.3, head: 'nginx (HTTPS)', sub: 'Serves client/dist\nForwards /api/', color: H.dk2 },
    { id: 'a', x: 7.0, y: 2.6, w: 2.6, h: 1.3, head: 'Node API (pm2)', sub: 'server/dist/index.js\nport 4000 + alert job', color: T },
    { id: 'db', x: 10.4, y: 1.6, w: 2.33, h: 1.15, head: 'SQLite file', sub: 'server/prisma/prod.db', color: '2E9E6B' },
    { id: 'ai', x: 10.4, y: 3.75, w: 2.33, h: 1.15, head: 'Anthropic API', sub: 'optional (AI_PROVIDER=llm)', color: '7B5CC4', dash: true },
    { id: 'bk', x: 7.0, y: 4.75, w: 2.6, h: 1.0, head: 'Backups', sub: 'daily + before deploy, 14 days', color: 'C9801F' },
  ], [['u', 'n', 'HTTPS 443'], ['n', 'a', 'port 4000'], ['a', 'bk']]);
  // API to database and AI (angled routing via elbows)
  s.addShape(d.S.LINE, { x: 9.6, y: 2.95, w: 0.8, h: 0.75, flipV: true, line: { color: '8A96B8', width: 1.5, endArrowType: 'triangle' }, objectName: 'API to DB' });
  s.addShape(d.S.LINE, { x: 9.6, y: 3.55, w: 0.8, h: 0.75, line: { color: '8A96B8', width: 1.5, endArrowType: 'triangle', dashType: 'dash' }, objectName: 'API to AI' });
  d.callout(s, 'The API does not serve web files itself. Everything except /api/ is answered by nginx with index.html, so single-page app routes work on refresh.', { y: 6.05, h: 0.7, color: H.dk2 });

  s = content('Environments and configuration', null, 'Same code in every environment; only server/.env differs. Never commit real values.');
  d.table(s, ['Variable', 'Local development', 'Demo / pilot', 'Production'], [
    ['NODE_ENV', 'development', 'production', 'production'],
    ['DATABASE_URL', 'file:./dev.db', 'file:./demo.db (seeded)', 'file:./prod.db (real data, Phase 2)'],
    ['JWT_SECRET', 'placeholder from example', 'long random value', 'long random value from secret manager'],
    ['JWT_EXPIRES_IN', '8h', '8h', '8h'],
    ['CORS_ORIGIN', 'http://localhost:5173', 'https://<demo host>', 'https://<company host>'],
    ['AI_PROVIDER', 'mock', 'mock or llm', 'llm with fallback'],
    ['ANTHROPIC_API_KEY', 'empty', 'only if llm', 'from secret manager'],
    ['AI_REQUESTS_PER_MINUTE', '20', '20', '20 (review after pilot)'],
    ['SMTP_URL, ALERT_EMAIL_FROM / _TO (v1.4)', 'empty (in-app outbox)', 'optional', 'from secret manager'],
    ['ALERT_WEBHOOK_URL (v1.4)', 'empty', 'optional', 'team chat webhook (secret)'],
    ['NOTIFY_MIN_SEVERITY (v1.4)', 'High', 'High', 'High'],
  ], { colW: [3.45, 2.5, 2.6, 3.58], rowH: 0.38, fontSize: 11.5 });
  d.callout(s, 'The server validates every variable at start-up and refuses to start, naming the variable, if one is missing or invalid. Notification variables are optional: without them, alerts go to the in-app outbox.', { y: 6.25, h: 0.6, size: 11.5 });

  d.section('Release procedure');
  s = content('First deployment: step by step', null, 'Commands are for a Linux server. On Windows Server, run the API as a service (for example with NSSM).');
  d.flow(s, [
    { head: 'Prepare', body: ['Install Node.js 20+ LTS, Git, nginx'] },
    { head: 'Get code', body: ['git clone <repo>', 'git checkout v1.4.0'] },
    { head: 'Build', body: ['npm ci', 'npm run build'] },
    { head: 'Configure', body: ['Edit server/.env: NODE_ENV, DATABASE_URL, JWT_SECRET, CORS_ORIGIN'] },
    { head: 'Database', body: ['npx prisma migrate deploy', 'Seed only for a demo (about 1 minute)'] },
    { head: 'Start API', body: ['pm2 start dist/index.js', 'pm2 save, pm2 startup'] },
    { head: 'Web + HTTPS', body: ['nginx site for client/dist and /api/', "Let's Encrypt"] },
    { head: 'Verify', body: ['/api/health is ok', 'Sign in; open each page', 'Tag and record release'] },
  ], { bodyH: 2.4, bodySize: 11.5, headH: 0.65 });
  d.card(s, 0.6, 4.95, 12.13, 1.8, { name: 'nginx config', fill: '1A1F3C', noShadow: true });
  const ng = ['server {', '  listen 80;  server_name inventory.example.com;', '  root /path/to/inventory/client/dist;', '  location /api/ { proxy_pass http://127.0.0.1:4000; proxy_set_header Host $host; }', '  location /     { try_files $uri /index.html; }   # single-page app routes', '}'];
  text(s, ng.map((l, i) => ({ text: l, options: { breakLine: i < ng.length - 1 } })), { x: 0.85, y: 5.08, w: 11.7, h: 1.6, fontFace: 'Consolas', fontSize: 11.5, color: 'C9D3EA' });

  s = content('Releasing an update', null, 'Back up first. Migrations only ever add; there are no automatic "down" migrations.');
  const upd = [
    ['1', 'Back up the database', 'cp server/prisma/prod.db backups/prod-<date>.db'],
    ['2', 'Get the new release', 'git fetch --tags && git checkout v1.4.0'],
    ['3', 'Install and rebuild', 'npm install && npm run build   (v1.4 adds exceljs, nodemailer)'],
    ['4', 'Apply new migrations', 'cd server && npx prisma migrate deploy   (AuditLog, Notification)'],
    ['5', 'Demo / pilot only: reseed', 'npm run seed   (about 1 minute; never on production)'],
    ['6', 'Restart the API', 'pm2 restart inventory-api'],
    ['7', 'Verify', 'curl -s https://<host>/api/health, then sign in'],
  ];
  upd.forEach(([n, head, cmd], i) => {
    const y = 1.6 + i * 0.68;
    s.addShape(d.S.OVAL, { x: 0.6, y, w: 0.55, h: 0.55, fill: { color: i === 0 ? 'C0453B' : H.dk2 }, line: { type: 'none' }, objectName: `Update step ${n}` });
    text(s, n, { x: 0.6, y, w: 0.55, h: 0.55, fontSize: 15, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
    text(s, head, { x: 1.35, y, w: 3.4, h: 0.55, fontSize: 15, bold: true, color: H.dk2, valign: 'middle' });
    d.card(s, 4.85, y - 0.02, 7.88, 0.6, { name: 'Command', fill: 'F6F8FD', noShadow: true });
    text(s, cmd, { x: 5.05, y: y - 0.02, w: 7.6, h: 0.6, fontSize: 13, fontFace: 'Consolas', color: H.dk1, valign: 'middle' });
  });
  d.callout(s, 'Web files take effect immediately after the build; only the API needs a restart. Upgrading to v1.4: sessions move to an httpOnly cookie, so every user signs in again once.', { y: 6.4, h: 0.5 });

  d.section('Go-live');
  s = content('Go-live checklist', null, 'Every item must be ticked before real users are invited.');
  d.table(s, ['#', 'Check', 'Owner', 'Status'], [
    ['1', 'Test summary accepted; 0 open P0 / P1 bugs', 'QA lead', 'Done'],
    ['2', 'Production build created from a tagged release', 'Developer', 'Ready'],
    ['3', 'server/.env set; JWT_SECRET from the secret manager', 'IT operations', 'To do'],
    ['4', 'HTTPS certificate installed; HTTP redirects to HTTPS', 'IT operations', 'To do'],
    ['5', 'Database migrated; seed NOT run on production', 'Developer', 'To do'],
    ['6', 'Backup job scheduled and one restore tested', 'IT operations', 'To do'],
    ['7', 'Uptime monitor on /api/health; log alerts configured', 'IT operations', 'To do'],
    ['8', 'Smoke test: sign in as each role; open every page', 'QA lead', 'To do'],
    ['9', 'User accounts created; demo accounts removed', 'Business owner', 'To do'],
    ['10', 'Users told how to get help (user manual, contact)', 'Business owner', 'To do'],
    ['11', 'Notification channel set (or outbox accepted); test sent from Notifications', 'IT operations', 'To do'],
  ], { colW: [0.6, 6.8, 2.6, 2.13], rowH: 0.44, fontSize: 12, statusCols: [3] });

  s = content('Backup and rollback', null, 'Rollback is a rehearsed procedure, not an improvisation.');
  await d.twoLists(s,
    { head: 'Backups', icon: 'FaSave', color: '2E9E6B', size: 15, items: [
      'Copy the SQLite file daily and before every deployment',
      'While running: sqlite3 prod.db ".backup backup.db"',
      'Keep 14 days of backups, stored off the server',
      'Test a restore at least once before go-live',
    ] },
    { head: 'Rolling back a bad release', icon: 'FaUndo', color: 'C0453B', size: 15, items: [
      'git checkout <previous tag>, then npm ci and npm run build',
      'If the release had a migration: stop the API and restore the backup taken just before the deploy',
      'pm2 restart inventory-api; check /api/health, sign-in and the dashboard',
      'Record what happened and open a bug with the template',
    ] });

  await d.criteria({
    entry: [
      'Test summary accepted (IVD-SDLC-05)',
      'Release tagged in Git',
      'Server, domain and certificate available',
      'Secrets stored in the company secret manager',
    ],
    exit: [
      'Application reachable over HTTPS',
      '/api/health returns ok; smoke test passed for each role',
      'Backups scheduled and a restore tested',
      'Monitoring active',
      'Release recorded: version, commit, date, who deployed',
    ],
  });

  await d.signoff({
    statement: 'By approving, reviewers authorise deployment of the tagged release using this procedure, and confirm the rollback plan is acceptable.',
    rows: [['[Name]', 'IT operations / maintainer'], ['[Manager name]', 'Sponsor'], ['[Mentor name]', 'Technical mentor'], ['Sandeep Godugu', 'Author']],
  });

  return d.save('06-Deployment-Release-Plan.pptx');
};
