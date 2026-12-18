// SDLC phase 7: Maintenance and support. Sources: deliverables 07 (runbook), 08 (user manual), 09 (limitations).
const { createDeck, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 7, docId: 'IVD-SDLC-07', docTitle: 'Operations, Support and Handover' });
  const { content, text } = d;
  const T = d.P.color;

  await d.titleSlide({
    title: 'Operations, Support and Handover',
    subtitle: 'Running the system day to day: scheduled jobs, monitoring, troubleshooting, user support and the handover to a maintainer',
    notes: 'The maintenance phase keeps the system healthy after release. This deck is the operational summary of the runbook (07) and the user manual (08).',
  });

  await d.docControl({
    purpose: 'Give the maintainer and support staff what they need to keep the system running, fix common problems, help users, and plan improvements after the internship ends.',
    audience: 'Maintainer, IT operations, support staff, business owner',
    sources: ['07 Technical Handover Guide and Runbook', '08 User Manual (SOP)', '09 Final Report (limitations)', 'DEPLOYMENT.md (v1.5)'],
    related: ['IVD-SDLC-06 Deployment Plan', 'IVD-SDLC-08 Project Closure Report'],
  });

  d.section('System overview');
  let s = content('System at a glance', null, 'Four running parts; the scheduled jobs live inside the API process. In v1.5 the production setup changed to PostgreSQL 16 and a Docker Compose stack (Caddy for HTTPS, nightly backups), run and tested on a test machine on 18 Dec 2026 but not yet on a company server. On a developer machine it still runs with npm and SQLite.');
  d.table(s, ['Part', 'Technology', 'Runs as', 'Port'], [
    ['Web app', 'React + Vite, built to client/dist', 'Served by the app behind Caddy (HTTPS)', '80 / 443'],
    ['API', 'Node.js and Express (server/dist/index.js)', 'app container (Docker) or npm start', '4000'],
    ['Database', 'PostgreSQL 16 (production), SQLite (development)', 'db container with a volume; nightly pg_dump', '5432'],
    ['Scheduled jobs', 'Alert sync; ERP / WMS sync (v1.5, off by default)', 'Every 5 min; every 15 min when switched on', '-'],
    ['Notifications (v1.4)', 'Email (nodemailer, SMTP_URL) or chat webhook', 'Outbound from the API; else in-app outbox', '-'],
    ['AI (optional)', 'Claude through the Anthropic API', 'Outbound HTTPS from the API', '-'],
  ], { colW: [2.3, 4.4, 3.93, 1.5], rowH: 0.56, fontSize: 12 });
  d.callout(s, 'Detailed references for maintainers: ARCHITECTURE.md, DEPLOYMENT.md (Docker, backups, restore), API.md and openapi.json (all 40 endpoints), AI_FEATURE.md. The database has 11 tables, including AuditLog, Notification, Backorder, SyncRun and SyncRejection.', { y: 5.75, h: 0.85, size: 12 });

  d.section('Operations');
  s = content('Scheduled job: alert sync', null, 'Keeps alerts in step with current stock without anyone having to check. Since v1.5 a second job, the ERP / WMS data sync, can run every 15 minutes (SYNC_SOURCE, off by default). Each run is listed on Admin → Data sync with rows loaded and rows refused with the reason; if no run succeeds for 30 minutes, every page shows an amber stale-data banner. A sync that loads rows also re-checks alerts.');
  d.flow(s, [
    { head: 'Trigger', body: ['At API start-up', 'Then every 5 minutes'] },
    { head: 'Check', body: ['Every item is re-checked against the stock rules'] },
    { head: 'Plan', body: ['Create new alerts', 'Re-rate severity', 'Auto-resolve cleared problems', '24 h cooldown after a manual resolve'] },
    { head: 'Write', body: ['All changes in one transaction', 'Failure leaves alerts unchanged; retried next cycle'] },
    { head: 'Notify (v1.4)', body: ['New alerts at or above NOTIFY_MIN_SEVERITY (default High): one digest', 'Email, webhook or in-app outbox; a failure is recorded, the job carries on'] },
    { head: 'Log', body: ['[alerts] N created, N resolved, N re-rated', '[alerts] Could not sync alerts... on failure'] },
  ], { bodyH: 2.5, bodySize: 12 });
  d.callout(s, 'To run it now: restart the API. To change the interval: edit the constant in server/src/index.ts and redeploy. Data sync (v1.5): Admin → Data sync → Sync now; interval in SYNC_INTERVAL_MINUTES.', { y: 5.2, h: 0.75, color: H.dk2 });

  s = content('Monitoring', null, 'What to watch and when to act.');
  await d.cards(s, [
    { icon: 'FaHeartbeat', head: 'API up', color: '2E9E6B', body: 'GET /api/health every minute. Alert if not 200 for 2 checks in a row.' },
    { icon: 'FaRedo', head: 'Containers and sync', color: '1F8FA0', body: 'docker compose ps: healthy. Data sync page: failed runs, refused rows, stale banner.' },
    { icon: 'FaBell', head: 'Alert sync', color: 'C9801F', body: 'Search logs for "Could not sync alerts". Act on any occurrence. Check the Notifications page for Failed entries.' },
    { icon: 'FaRobot', head: 'AI failures', color: '7B5CC4', body: 'Search logs for "[ai] Provider failed". Users get offline answers meanwhile.' },
    { icon: 'FaHdd', head: 'Disk space', color: 'C0453B', body: 'Database file and logs. Alert above 80% full.' },
    { icon: 'FaSave', head: 'Backups', color: H.dk2, body: 'Nightly pg_dump less than 24 hours old; 14 days kept; copied off the server.' },
  ], { cols: 3, bodySize: 14.5 });

  s = content('Troubleshooting runbook', null, 'The most likely problems, how to confirm them and how to fix them.');
  d.table(s, ['Symptom', 'Likely cause', 'Fix'], [
    ['Alert counts never change', 'API stopped or sync failing', 'docker compose ps and logs app; restart'],
    ['Dashboard shows old numbers', 'Browser cache (30 s), AI summary cache (15 min), wrong DB file', 'Click Refresh; check DATABASE_URL; restart'],
    ['"Can\'t reach database" / "no such table"', 'Wrong DATABASE_URL, missing file, no migrations', 'Fix the path; npx prisma migrate deploy; restore backup'],
    ['API will not start: invalid configuration', 'A variable is missing or invalid', 'Read the message (it names the variable); fix .env'],
    ['Amber stale-data banner (v1.5)', 'Data sync failing: ERP down, wrong URL or key', 'Admin → Data sync: read the error; fix ERP_URL / key'],
    ['Everyone logged out after a deploy', 'JWT_SECRET changed, or first upgrade to v1.4 (cookie session)', 'Expected; sign in again; keep the secret stable'],
    ['AI page says "Offline assistant"', 'Key empty, or provider errors', 'Set the key; check billing; restart'],
    ['Sync rows refused (v1.5)', 'Unknown SKU or location, stock below zero', 'Rejected rows list shows the reason; fix in the ERP'],
    ['EPERM on install / seed (Windows)', 'Running API locks Prisma files', 'Stop the API, re-run, start again'],
    ['Import has no Apply button (v1.4)', 'Preview found error rows, or file over 2 MB', 'Fix the rows named; start from the import template'],
    ['Alert emails not arriving (v1.4)', 'SMTP / webhook not set, or failing', 'Notifications page: channel status, Send test; read Failed rows'],
    ['"Who changed this stock?" (v1.4)', 'Transfer, import or alert action', 'Activity log: filter by action; TRF- / IMP- references'],
    ['npm audit: moderate advisory (uuid)', 'Comes in through exceljs; not reachable by this app', 'Recorded; update exceljs when a fixed version ships'],
  ], { colW: [3.6, 4.4, 4.13], rowH: 0.37, fontSize: 11 });

  d.section('User support');
  s = content('Supporting users: roles and daily tasks', null, 'From the user manual (SOP). Most support questions are "why can\'t I see..." (role) or "what does this status mean".');
  d.table(s, ['Role', 'Can see', 'Can do'], [
    ['Inventory Planner', 'All warehouses and stores; region filter', 'Everything: resolve alerts, approve transfers, import, Admin pages'],
    ['Store Manager', 'Own store only (lock icon on location)', 'View, export, acknowledge alerts, own-store transfer suggestions (no Admin)'],
    ['Operations Head', 'All warehouses and stores; region filter', 'Everything: resolve alerts, approve transfers, import, Admin pages'],
  ], { colW: [2.6, 4.2, 5.33], rowH: 0.5, fontSize: 12 });
  d.flow(s, [
    { head: 'Check', body: 'Home: Needs action today, KPI cards, top 5 at risk' },
    { head: 'Find', body: 'Inventory: search, filter, sort' },
    { head: 'Inspect', body: 'Product: cover and suggested reorder' },
    { head: 'Act', body: 'Alerts; approve transfers; PO draft' },
    { head: 'Report', body: 'CSV / Excel export; Reports print' },
    { head: 'Ask', body: 'AI Insights; review before acting' },
  ], { y: 3.85, bodyH: 1.2, bodySize: 12.5, headH: 0.6 });
  d.callout(s, 'Status colours always come with an icon and a label: Healthy (green), Low stock (amber), Out of stock (red), Overstock (purple).', { y: 6.15, h: 0.6 });

  d.section('Improvement backlog');
  s = content('Known limitations and maintenance backlog', null, 'Agreed limitations of release 1.5.0, ordered by value. Phase 2 (v1.5) delivered the sync, PostgreSQL, the Docker setup, forecasting and the custom date range, so the rows that remain are about checking those with real systems, plus older items.');
  d.table(s, ['#', 'Limitation today', 'Planned change', 'Type'], [
    ['1', 'Sync built (v1.5) but tested only against a simulated feed and a fake HTTP ERP', 'Test with the real ERP in a test environment (R-01)', 'Adaptive'],
    ['2', 'Docker stack (v1.5) tested on a test machine; no shared server', 'Run it on a company server; test a restore there', 'Adaptive'],
    ['3', 'In-memory rate limiter (one server only)', 'Shared limiter if more than one app server', 'Preventive'],
    ['4', 'Forecast lead times fixed per location type (7 / 3 days)', 'Record supplier lead times and use them', 'Perfective'],
    ['5', 'AI uses keyword routing; no follow-up memory', 'Let the model pick from a fixed intent list', 'Perfective'],
    ['6', 'npm audit: moderate uuid advisory via exceljs (not reachable)', 'Update exceljs when a fixed version ships', 'Preventive'],
    ['7', 'Phone access blocked on some Wi-Fi (BUG-11)', 'Document hotspot workaround; hosted deployment removes it', 'Corrective'],
  ], { colW: [0.5, 4.7, 5.23, 1.7], rowH: 0.55, fontSize: 12 });
  d.callout(s, 'Done and removed: v1.4 audit trail, cookie sessions, DIO and slow stock; v1.5 ERP / WMS sync, PostgreSQL, Docker setup, forecasting, custom date range, backorders.', { y: 6.2, h: 0.55, color: '2E9E6B' });

  d.section('Handover');
  s = content('Handover checklist', null, 'Reduces risk R-13 (only one person knows the system).');
  d.table(s, ['#', 'Item', 'Status'], [
    ['1', 'Repository access for the maintainer; branch protection on main', 'To do'],
    ['2', 'Maintainer runs local setup and npm test successfully', 'To do'],
    ['3', '1-hour walkthrough: architecture, alert rules, data sync, AI grounding', 'To do'],
    ['4', 'Production secrets in the company secret manager, not in documents', 'To do'],
    ['5', 'Known limitations and Phase 2 backlog reviewed', 'To do'],
    ['6', 'Admin pages shown to the business owner: Activity log, Notifications, Data sync, import template', 'To do'],
    ['7', 'Documentation pack handed over: README, runbook, user manual, this SDLC pack', 'Done'],
    ['8', 'Run guide deck and demo accounts explained', 'Done'],
  ], { colW: [0.6, 9.4, 2.13], rowH: 0.48, fontSize: 13, statusCols: [2] });
  d.callout(s, 'Support model after handover: maintainer owns fixes and releases; business owner owns user accounts and KPI thresholds; issues logged with the bug template (deliverable 06).', { y: 6.05, h: 0.7, color: H.dk2 });

  await d.criteria({
    entry: [
      'Application deployed (IVD-SDLC-06)',
      'Runbook and user manual written',
      'Maintainer named',
    ],
    exit: [
      'Maintainer can build, test, deploy and roll back unaided',
      'Monitoring and backups running',
      'Users trained with the user manual',
      'Backlog of limitations agreed with the business owner',
      'Handover checklist complete',
    ],
  });

  await d.signoff({
    statement: 'By signing, the maintainer accepts operational ownership of the system and the business owner accepts the support model.',
    rows: [['[Maintainer name]', 'Maintainer'], ['Meera', 'Product owner'], ['[Manager name]', 'Sponsor'], ['Sandeep Godugu', 'Author (handing over)']],
  });

  return d.save('07-Maintenance-Operations-Support.pptx');
};
