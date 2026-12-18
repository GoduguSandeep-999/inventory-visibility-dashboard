// SDLC phase 6: Deployment. Source: deliverables 07 (handover runbook), README, DEPLOYMENT.md (v1.5 Docker setup).
const { createDeck, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 6, docId: 'IVD-SDLC-06', docTitle: 'Deployment and Release Plan' });
  const { content, text } = d;
  const T = d.P.color;

  await d.titleSlide({
    title: 'Deployment and Release Plan',
    subtitle: 'Target environment, configuration, release procedure, go-live checklist, backup and rollback',
    notes: 'The deployment phase moves a tested build into an environment where users can reach it. Release 1.5.0 adds a production setup: PostgreSQL 16 and a Docker Compose stack with HTTPS and nightly backups. The production build and the server tests on PostgreSQL are verified, and on 18 Dec 2026 the Docker stack was run end to end on a test machine with Docker Desktop, including a backup restore. No company server is provisioned yet, so this is the agreed procedure.',
  });

  await d.docControl({
    purpose: 'Give the exact, repeatable steps to install, configure, release, verify and roll back the application, and the checks that must pass before go-live.',
    audience: 'Maintainer / IT operations, mentor, sponsor',
    sources: ['07 Technical Handover Guide and Runbook', 'DEPLOYMENT.md (Docker, v1.5)', 'README.md and server/.env.example'],
    related: ['IVD-SDLC-05 Test Summary Report', 'IVD-SDLC-07 Operations and Support'],
  });

  d.section('Readiness');
  let s = content('Deployment status', null, 'An honest picture of where deployment stands today.');
  await d.cards(s, [
    { icon: 'FaCheckCircle', head: 'Done and verified', color: '2E9E6B', body: ['Release v1.5.0: npm run build succeeds', '/api/health reports database, version, uptime', 'All 262 server tests and the seed pass on PostgreSQL 16.6', 'Production build run on PostgreSQL by hand', 'Fresh-machine test on Windows (npm.cmd)', 'Docker stack run on a test machine; backup restore tested (18 Dec 2026)'] },
    { icon: 'FaHourglassHalf', head: 'Waiting for a server', color: 'C9801F', body: ['Company server and domain name', 'Secrets in .env on the server', 'Uptime monitor on /api/health'] },
    { icon: 'FaForward', head: 'Still open', color: '6B7A99', body: ['ERP / WMS sync against the real ERP (R-01)', 'Live Claude answers (API key)', 'Shared rate limiter for several servers'] },
  ], { cols: 3, h: 3.3, bodySize: 12.5 });
  d.callout(s, 'Bottom line: the release and its production setup are ready. What remains is to run the Docker stack on a company server (domain, certificate, secrets) with IT operations, and to test the sync with the real ERP.', { y: 5.15, h: 0.8, size: 13.5, color: H.dk2 });

  d.section('Architecture');
  s = content('Target deployment architecture (v1.5)', null, 'docker-compose.yml starts four containers. Caddy terminates HTTPS and gets the certificate; the app container applies migrations on start, then runs the API, which also serves the built web app and runs the alert job and, if switched on, the ERP sync. PostgreSQL keeps its data in a volume; the backup container dumps it every night. On 18 Dec 2026 the stack was run end to end on a test machine with Docker Desktop: all four containers came up healthy, the migration applied on first start, HTTPS through Caddy worked with a local certificate, and a backup dump was restored into an empty database with identical row counts. Small fixes from that run: the proxy ports can be changed with HTTP_PORT and HTTPS_PORT when 80 and 443 are taken (a real server keeps 80 and 443, which certificates need), the backup container waits for the app so the first dump is not empty, the image is about 460 MB smaller, and the app and the backup now stop cleanly when stopped or upgraded (requests in progress finish first). It has not yet run on a company server.');
  d.diagram(s, [
    { id: 'u', x: 0.6, y: 1.9, w: 2.2, h: 1.3, head: 'Users', sub: 'Browser on desktop,\ntablet or phone', color: '3E7CD8' },
    { id: 'n', x: 3.6, y: 1.9, w: 2.6, h: 1.3, head: 'proxy: Caddy 2', sub: 'HTTPS 443 (80 redirects)\ncertificate, HSTS', color: H.dk2 },
    { id: 'a', x: 7.0, y: 1.9, w: 2.6, h: 1.3, head: 'app: Node 22', sub: 'API + built web app\nmigrations on start; jobs', color: T },
    { id: 'db', x: 10.4, y: 1.9, w: 2.33, h: 1.3, head: 'db: PostgreSQL 16', sub: 'volume db-data\nnot open to the internet', color: '2E9E6B' },
    { id: 'ai', x: 7.0, y: 4.0, w: 2.6, h: 1.2, head: 'Optional outside services', sub: 'ERP / WMS, SMTP,\nwebhook, Claude API', color: '7B5CC4', dash: true },
    { id: 'bk', x: 10.4, y: 4.0, w: 2.33, h: 1.2, head: 'backup', sub: 'pg_dump nightly ~02:00\nkept 14 days', color: 'C9801F' },
  ], [['u', 'n', 'HTTPS 443'], ['n', 'a', 'HTTP 4000 (internal)'], ['a', 'db', 'Prisma'], ['a', 'ai', 'optional', { dash: true }], ['bk', 'db']]);
  d.callout(s, 'Only ports 80 and 443 are open. Development still runs without Docker on SQLite (npm run dev); the same schema is generated for PostgreSQL, and all 262 server tests pass on both.', { y: 5.65, h: 0.7, color: H.dk2 });

  s = content('Environments and configuration', null, 'Same code in every environment; only the settings differ: server/.env for development, and .env next to docker-compose.yml (from deploy/.env.production.example) for the Docker stack, which also needs SITE_ADDRESS, POSTGRES_PASSWORD and SEED_DEMO_DATA. Never commit real values.');
  d.table(s, ['Variable', 'Local development', 'Demo / pilot', 'Production'], [
    ['NODE_ENV', 'development', 'production', 'production'],
    ['DATABASE_URL', 'file:./dev.db (SQLite)', 'PostgreSQL (Compose sets it)', 'PostgreSQL 16 (Compose sets it)'],
    ['JWT_SECRET', 'placeholder from example', 'long random value', 'long random value from secret manager'],
    ['JWT_EXPIRES_IN', '8h', '8h', '8h'],
    ['CORS_ORIGIN', 'http://localhost:5173', 'https://<demo host>', 'https://<company host>'],
    ['AI_PROVIDER', 'mock', 'mock or llm', 'llm with fallback'],
    ['ANTHROPIC_API_KEY', 'empty', 'only if llm', 'from secret manager'],
    ['AI_REQUESTS_PER_MINUTE', '20', '20', '20 (review after pilot)'],
    ['SMTP_URL, ALERT_EMAIL_FROM / _TO (v1.4)', 'empty (in-app outbox)', 'optional', 'from secret manager'],
    ['ALERT_WEBHOOK_URL (v1.4)', 'empty', 'optional', 'team chat webhook (secret)'],
    ['NOTIFY_MIN_SEVERITY (v1.4)', 'High', 'High', 'High'],
    ['SYNC_SOURCE, ERP_URL, ERP_API_KEY (v1.5)', 'off (simulated to try it)', 'off or simulated', 'http, after a real-ERP test (R-01)'],
  ], { colW: [3.45, 2.5, 2.6, 3.58], rowH: 0.36, fontSize: 11.5 });
  d.callout(s, 'The server validates every variable at start-up and refuses to start, naming the variable, if one is missing or invalid. Notification and sync variables are optional: without them, alerts go to the in-app outbox and the sync stays off.', { y: 6.3, h: 0.55, size: 11.5 });

  d.section('Release procedure');
  s = content('First deployment: step by step', null, 'With the Docker setup from v1.5 (DEPLOYMENT.md). Needs a Linux server with Docker Engine 24+ and the Compose plugin, a domain pointing at it, and ports 80 and 443 open. Not yet done on a company server. On 18 Dec 2026 the same stack was started on a Windows 11 test machine with Docker Desktop (Docker Engine 29.10), using localhost and Caddy\'s local certificate; port 443 was taken there (VMware), so HTTP_PORT and HTTPS_PORT moved the proxy to 8080 and 8443.');
  d.flow(s, [
    { head: 'Prepare', body: ['Server with Docker 24+ and Compose', 'DNS A record; ports 80, 443'] },
    { head: 'Get code', body: ['git clone <repo>', 'git checkout v1.5.0'] },
    { head: 'Configure', body: ['Copy the example settings to .env', 'Set SITE_ADDRESS and secrets'] },
    { head: 'Demo data?', body: ['SEED_DEMO_DATA=true only for a demo', 'false for real use'] },
    { head: 'Start', body: ['docker compose up -d --build', 'migrations run on start'] },
    { head: 'HTTPS', body: ['Caddy gets the certificate by itself'] },
    { head: 'Verify', body: ['docker compose ps: healthy', '/api/health is ok; sign in', 'Tag and record release'] },
  ], { bodyH: 2.4, bodySize: 11.5, headH: 0.65 });
  d.card(s, 0.6, 4.95, 12.13, 1.8, { name: 'Docker commands', fill: '1A1F3C', noShadow: true });
  const ng = ['cp deploy/.env.production.example .env     # SITE_ADDRESS, POSTGRES_PASSWORD, JWT_SECRET', 'docker compose up -d --build               # db, app, proxy, backup', 'docker compose ps                          # app and db "healthy" after ~30 s', 'docker compose logs -f app                 # "[server] API ready at ..."', 'curl -s https://<SITE_ADDRESS>/api/health  # status ok, version 1.5.0, database ok'];
  text(s, ng.map((l, i) => ({ text: l, options: { breakLine: i < ng.length - 1 } })), { x: 0.85, y: 5.08, w: 11.7, h: 1.6, fontFace: 'Consolas', fontSize: 11.5, color: 'C9D3EA' });

  s = content('Releasing an update', null, 'Back up first. Migrations only ever add; there are no automatic "down" migrations. With Docker (v1.5) the app container applies migrations itself when it starts, so steps 3 to 6 are one command. The steps below show the npm route used on the build machine today.');
  const upd = [
    ['1', 'Back up the database', 'docker compose exec backup ...  or  cp server/prisma/dev.db'],
    ['2', 'Get the new release', 'git fetch --tags && git checkout v1.5.0'],
    ['3', 'Install and rebuild', 'npm install && npm run build   (Docker: up -d --build)'],
    ['4', 'Apply new migrations', 'npx prisma migrate deploy   (v1.5: Backorder, SyncRun, ...)'],
    ['5', 'Demo / pilot only: reseed', 'npm run seed   (about 1 minute; never on production)'],
    ['6', 'Restart the API', 'restart npm start  (Docker: done by up -d)'],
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
  d.callout(s, 'Upgrading to v1.5: three new tables; for a demo, npm run seed adds the backorders (other figures unchanged). The sync stays off until SYNC_SOURCE is set.', { y: 6.4, h: 0.5 });

  d.section('Go-live');
  s = content('Go-live checklist', null, 'Every item must be ticked before real users are invited.');
  d.table(s, ['#', 'Check', 'Owner', 'Status'], [
    ['1', 'Test summary accepted; 0 open P0 / P1 bugs', 'QA lead', 'Done'],
    ['2', 'Production build created from a tagged release', 'Developer', 'Ready'],
    ['3', '.env set: SITE_ADDRESS, long random JWT_SECRET and POSTGRES_PASSWORD', 'IT operations', 'To do'],
    ['4', 'Docker stack running; valid HTTPS certificate; only ports 80, 443 open', 'IT operations', 'To do'],
    ['5', 'Database migrated; SEED_DEMO_DATA=false on production', 'Developer', 'To do'],
    ['6', 'Nightly backups copied off the server; one restore tested', 'IT operations', 'To do'],
    ['7', 'Uptime monitor on /api/health; log alerts configured', 'IT operations', 'To do'],
    ['8', 'Smoke test: sign in as each role; open every page', 'QA lead', 'To do'],
    ['9', 'User accounts created; demo accounts removed', 'Business owner', 'To do'],
    ['10', 'Users told how to get help (user manual, contact)', 'Business owner', 'To do'],
    ['11', 'Notification channel set (or outbox accepted); test sent from Notifications', 'IT operations', 'To do'],
    ['12', 'If the ERP sync is on: tested with real data in a test environment first (R-01)', 'Developer + ERP team', 'To do'],
  ], { colW: [0.6, 6.8, 2.6, 2.13], rowH: 0.41, fontSize: 12, statusCols: [3] });

  s = content('Backup and rollback', null, 'Rollback is a rehearsed procedure, not an improvisation.');
  await d.twoLists(s,
    { head: 'Backups', icon: 'FaSave', color: '2E9E6B', size: 15, items: [
      'Docker (v1.5): the backup container runs pg_dump nightly, about 02:00',
      'Dumps kept 14 days in the backups volume; copy them off the server',
      'Restore: stop app, recreate the database, psql < dump (DEPLOYMENT.md)',
      'Restore tested on a test machine (18 Dec 2026); test it again on the server before go-live',
    ] },
    { head: 'Rolling back a bad release', icon: 'FaUndo', color: 'C0453B', size: 15, items: [
      'git checkout <previous tag>, then npm ci and npm run build',
      'If the release had a migration: stop the API and restore the backup taken just before the deploy',
      'docker compose up -d --build; check /api/health, sign-in and the dashboard',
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
    rows: [['[Name]', 'IT operations / maintainer'], ['[Manager name]', 'Sponsor'], ['Harish', 'Technical mentor'], ['Sandeep Godugu', 'Author']],
  });

  return d.save('06-Deployment-Release-Plan.pptx');
};
