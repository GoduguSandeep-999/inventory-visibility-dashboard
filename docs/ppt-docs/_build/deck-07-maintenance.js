// SDLC phase 7: Maintenance and support. Sources: deliverables 07 (runbook), 08 (user manual), 09 (limitations).
const { createDeck, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 7, docId: 'IVD-SDLC-07', docTitle: 'Operations, Support and Handover' });
  const { content, text } = d;
  const T = d.P.color;

  await d.titleSlide({
    title: 'Operations, Support and Handover',
    subtitle: 'Running the system day to day: scheduled job, monitoring, troubleshooting, user support and the handover to a maintainer',
    notes: 'The maintenance phase keeps the system healthy after release. This deck is the operational summary of the runbook (07) and the user manual (08).',
  });

  await d.docControl({
    purpose: 'Give the maintainer and support staff what they need to keep the system running, fix common problems, help users, and plan improvements after the internship ends.',
    audience: 'Maintainer, IT operations, support staff, business owner',
    sources: ['07 Technical Handover Guide and Runbook', '08 User Manual (SOP)', '09 Final Report (limitations)'],
    related: ['IVD-SDLC-06 Deployment Plan', 'IVD-SDLC-08 Project Closure Report'],
  });

  d.section('System overview');
  let s = content('System at a glance', null, 'Four running parts; the scheduled job lives inside the API process.');
  d.table(s, ['Part', 'Technology', 'Runs as', 'Port'], [
    ['Web app', 'React + Vite, built to client/dist', 'Static files behind nginx', '80 / 443'],
    ['API', 'Node.js 20+ and Express (server/dist/index.js)', 'Long-running Node process (pm2)', '4000'],
    ['Database', 'SQLite file through Prisma', 'File on the API server disk', '-'],
    ['Scheduled job', 'Alert sync inside the API process', 'At start-up, then every 5 minutes', '-'],
    ['AI (optional)', 'Claude through the Anthropic API', 'Outbound HTTPS from the API', '-'],
  ], { colW: [1.9, 4.6, 4.13, 1.5], rowH: 0.62, fontSize: 13 });
  d.callout(s, 'Detailed references for maintainers: ARCHITECTURE.md (how it fits together), API.md (every endpoint), AI_FEATURE.md (how answers stay grounded).', { y: 5.6, h: 0.75 });

  d.section('Operations');
  s = content('Scheduled job: alert sync', null, 'Keeps alerts in step with current stock without anyone having to check.');
  d.flow(s, [
    { head: 'Trigger', body: ['At API start-up', 'Then every 5 minutes'] },
    { head: 'Check', body: ['Every item is re-checked against the stock rules'] },
    { head: 'Plan', body: ['Create new alerts', 'Re-rate severity', 'Auto-resolve cleared problems', '24 h cooldown after a manual resolve'] },
    { head: 'Write', body: ['All changes in one transaction', 'Failure leaves alerts unchanged; retried next cycle'] },
    { head: 'Log', body: ['[alerts] N created, N resolved, N re-rated', '[alerts] Could not sync alerts... on failure'] },
  ], { bodyH: 2.5, bodySize: 12.5 });
  d.callout(s, 'To run it now: restart the API (pm2 restart inventory-api). To change the interval: edit the constant in server/src/index.ts and redeploy.', { y: 5.2, h: 0.75, color: H.dk2 });

  s = content('Monitoring', null, 'What to watch and when to act.');
  await d.cards(s, [
    { icon: 'FaHeartbeat', head: 'API up', color: '2E9E6B', body: 'GET /api/health every minute. Alert if not 200 for 2 checks in a row.' },
    { icon: 'FaRedo', head: 'Restarts', color: '1F8FA0', body: 'pm2 status. Alert on more than 3 restarts in an hour.' },
    { icon: 'FaBell', head: 'Alert sync', color: 'C9801F', body: 'Search logs for "Could not sync alerts". Act on any occurrence.' },
    { icon: 'FaRobot', head: 'AI failures', color: '7B5CC4', body: 'Search logs for "[ai] Provider failed". Users get offline answers meanwhile.' },
    { icon: 'FaHdd', head: 'Disk space', color: 'C0453B', body: 'Database file and logs. Alert above 80% full.' },
    { icon: 'FaSave', head: 'Backups', color: H.dk2, body: 'Daily copy present and less than 24 hours old; 14 days kept.' },
  ], { cols: 3, bodySize: 14.5 });

  s = content('Troubleshooting runbook', null, 'The most likely problems, how to confirm them and how to fix them.');
  d.table(s, ['Symptom', 'Likely cause', 'Fix'], [
    ['Alert counts never change', 'API stopped or sync failing', 'pm2 status and logs; restart the API'],
    ['Dashboard shows old numbers', 'Browser cache (30 s), AI summary cache (15 min), wrong DB file', 'Click Refresh; check DATABASE_URL; restart'],
    ['"Can\'t reach database" / "no such table"', 'Wrong DATABASE_URL, missing file, no migrations', 'Fix the path; npx prisma migrate deploy; restore backup'],
    ['API will not start: invalid configuration', 'A variable is missing or invalid', 'Read the message (it names the variable); fix .env'],
    ['Port 4000 is already in use', 'Another copy is running', 'Stop it, or change API_PORT and the nginx proxy'],
    ['Everyone logged out after a deploy', 'JWT_SECRET changed', 'Expected; keep the secret stable'],
    ['AI page says "Offline assistant"', 'Key empty, or provider errors', 'Set the key; check billing; restart'],
    ['Web app loads but every request fails', 'nginx not forwarding /api', 'Fix the location /api/ block'],
    ['EPERM on install / seed (Windows)', 'Running API locks Prisma files', 'Stop the API, re-run, start again'],
  ], { colW: [3.6, 4.4, 4.13], rowH: 0.5, fontSize: 12 });

  d.section('User support');
  s = content('Supporting users: roles and daily tasks', null, 'From the user manual (SOP). Most support questions are "why can\'t I see..." (role) or "what does this status mean".');
  d.table(s, ['Role', 'Can see', 'Can do'], [
    ['Inventory Planner', 'All warehouses and stores', 'Everything, including resolving alerts'],
    ['Store Manager', 'Own store only (lock icon on location)', 'View, export, acknowledge alerts (not resolve)'],
    ['Operations Head', 'All warehouses and stores', 'Everything, including resolving alerts'],
  ], { colW: [2.6, 4.5, 5.03], rowH: 0.5, fontSize: 13 });
  d.flow(s, [
    { head: 'Check', body: 'Dashboard: KPI cards and top 5 at risk' },
    { head: 'Find', body: 'Inventory: search, filter, sort' },
    { head: 'Inspect', body: 'Product: cover and suggested reorder' },
    { head: 'Act', body: 'Alerts: acknowledge, then resolve' },
    { head: 'Report', body: 'Export CSV of any filtered view' },
    { head: 'Ask', body: 'AI Insights; review before acting' },
  ], { y: 3.85, bodyH: 1.2, bodySize: 12.5, headH: 0.6 });
  d.callout(s, 'Status colours always come with an icon and a label: Healthy (green), Low stock (amber), Out of stock (red), Overstock (purple).', { y: 6.15, h: 0.6 });

  d.section('Improvement backlog');
  s = content('Known limitations and maintenance backlog', null, 'Agreed limitations of this release, ordered by value. These feed the Phase 2 roadmap.');
  d.table(s, ['#', 'Limitation today', 'Planned change', 'Type'], [
    ['1', 'Simulated data; no live ERP / WMS connection', '15-minute incremental sync with validation and a stale-data banner', 'Adaptive'],
    ['2', 'Not yet on a shared server', 'Deploy with HTTPS, backups and monitoring', 'Adaptive'],
    ['3', 'Alert history has times but not who acted', 'Audit trail of user actions', 'Perfective'],
    ['4', 'Login token in browser storage', 'httpOnly cookies', 'Preventive'],
    ['5', 'SQLite single writer; in-memory rate limiter', 'PostgreSQL; shared limiter', 'Preventive'],
    ['6', 'DIO and stockout rate not shown as cards', 'Add cards (already derivable)', 'Perfective'],
    ['7', 'AI uses keyword routing; no follow-up memory', 'Let the model pick from a fixed intent list', 'Perfective'],
    ['8', 'Phone access blocked on some Wi-Fi (BUG-11)', 'Document hotspot workaround; hosted deployment removes it', 'Corrective'],
  ], { colW: [0.5, 4.4, 5.53, 1.7], rowH: 0.53, fontSize: 12 });

  d.section('Handover');
  s = content('Handover checklist', null, 'Reduces risk R-13 (only one person knows the system).');
  d.table(s, ['#', 'Item', 'Status'], [
    ['1', 'Repository access for the maintainer; branch protection on main', 'To do'],
    ['2', 'Maintainer runs local setup and npm test successfully', 'To do'],
    ['3', '1-hour walkthrough: architecture, alert rules, AI grounding', 'To do'],
    ['4', 'Production secrets in the company secret manager, not in documents', 'To do'],
    ['5', 'Known limitations and Phase 2 backlog reviewed', 'To do'],
    ['6', 'Documentation pack handed over: README, runbook, user manual, this SDLC pack', 'Done'],
    ['7', 'Run guide deck and demo accounts explained', 'Done'],
  ], { colW: [0.6, 9.4, 2.13], rowH: 0.52, fontSize: 13, statusCols: [2] });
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
    rows: [['[Maintainer name]', 'Maintainer'], ['[Name]', 'Business owner'], ['[Manager name]', 'Sponsor'], ['Sandeep Godugu', 'Author (handing over)']],
  });

  return d.save('07-Maintenance-Operations-Support.pptx');
};
