// Required Docs deck 5: Non-Functional Requirements (docs/Required Docs/05-NFR.md).
const { rdDeck, H, MUTED } = require('./rd-common');

const MET = '2E9E6B', PART = 'C9801F', NOT = '6B7A99';

module.exports = async function build() {
  const d = rdDeck(5);
  const { content, text, pres, chartText } = d;
  const T = d.P.color;

  await d.titleSlide({
    title: 'Non-Functional Requirements',
    subtitle: 'How fast, secure, accessible and reliable the dashboard must be, how each target is measured, and the results in 1.5.0',
    notes: 'NFR-01 to NFR-13 are the agreed requirements from SRS §4; all 13 are met. NFR-14 to NFR-27 are proposed in this document for the qualities the SRS does not name yet.',
  });

  await d.docControl({
    purpose: 'Sets out how well the system must work. For each requirement it gives the target, how it is measured and the result for version 1.5.0, and it proposes 14 more requirements for production.',
    audience: 'Product owner, mentor, IT and operations, the delivery team',
    sources: ['SRS §4 (the agreed NFR-01 to NFR-13)', 'TEST_REPORT §3, deliverable 06, DEPLOYMENT.md, the code'],
    related: ['This pack: 01 PRD, 02 User Stories, 03 HLD, 04 LLD', 'Risk log (deliverable 05) and DECISIONS.md'],
    notes: '"Current" always describes what release 1.5.0 actually does. A target marked "to agree" needs agreement before it goes into the SRS.',
  });

  await d.packSlide();

  // ---------- Summary ----------
  d.section('Summary');
  let s = content('27 requirements at a glance', 'NFR §1 · SUMMARY', 'Green: met. Amber: partly met. Grey: not met yet. The 13 agreed requirements are all met. Of the 14 proposed here, 2 are met, 11 are partly met and 1 waits for the UAT session.');
  const nfrs = [
    ['01', 'Data freshness', MET], ['02', 'Source sync ≤ 15 min', MET], ['03', 'Fast first load', MET], ['04', 'API speed', MET],
    ['05', 'Authentication', MET], ['06', 'Authorisation', MET], ['07', 'Input validation', MET], ['08', 'AI rate limit', MET],
    ['09', 'Audit trail', MET], ['10', 'Accessibility', MET], ['11', 'Desktop, tablet, phone', MET], ['12', 'AI fallback', MET],
    ['13', 'Maintainability', MET],
    ['14', 'HTTPS', PART], ['15', 'Secrets and settings', MET], ['16', 'Password guessing', PART], ['17', 'Headers, size limits', PART],
    ['18', 'Dependencies', MET], ['19', 'Availability', PART], ['20', 'Backup and restore', PART], ['21', 'Fault isolation', PART],
    ['22', 'Capacity', PART], ['23', 'Monitoring', PART], ['24', 'Browsers', PART], ['25', 'Portability', PART],
    ['26', 'Privacy', PART], ['27', 'Tasks done unaided', NOT],
  ];
  const cols = 7, gap = 0.1, tw = (12.13 - gap * (cols - 1)) / cols, th = 0.72;
  const tile = (n, i, y0) => {
    const [id, name, col] = n;
    const x = 0.6 + (i % cols) * (tw + gap), y = y0 + Math.floor(i / cols) * (th + gap);
    s.addShape(d.S.ROUNDED_RECTANGLE, { x, y, w: tw, h: th, rectRadius: 0.06, fill: { color: col }, line: { type: 'none' }, objectName: `NFR-${id} tile` });
    text(s, [
      { text: `NFR-${id}`, options: { bold: true, fontSize: 11.5, color: 'FFFFFF', breakLine: true } },
      { text: name, options: { fontSize: 10, color: 'FFFFFF' } },
    ], { x: x + 0.1, y, w: tw - 0.2, h: th, valign: 'middle' });
  };
  text(s, [{ text: 'Agreed in the SRS  ', options: { bold: true, color: H.dk2 } }, { text: '13 of 13 met', options: { color: MET, bold: true } }], { x: 0.6, y: 1.5, w: 8, h: 0.32, fontSize: 13 });
  nfrs.slice(0, 13).forEach((n, i) => tile(n, i, 1.86));
  text(s, [{ text: 'Proposed in this document  ', options: { bold: true, color: H.dk2 } }, { text: '2 met · 11 partly met · 1 not yet', options: { color: PART, bold: true } }], { x: 0.6, y: 3.58, w: 8, h: 0.32, fontSize: 13 });
  nfrs.slice(13).forEach((n, i) => tile(n, i, 3.94));
  [['Met', MET], ['Partly met', PART], ['Not met yet', NOT]].forEach(([label, col], i) => {
    const x = 0.6 + i * 1.9;
    s.addShape(d.S.ROUNDED_RECTANGLE, { x, y: 5.72, w: 0.26, h: 0.26, rectRadius: 0.04, fill: { color: col }, line: { type: 'none' }, objectName: `Legend ${label}` });
    text(s, label, { x: x + 0.36, y: 5.7, w: 1.5, h: 0.3, fontSize: 11, color: MUTED, valign: 'middle' });
  });
  d.callout(s, 'Caveats on the agreed set: NFR-02 is not yet run against the real ERP; NFR-08 has no automated test yet; NFR-09 does not record the inventory CSV export.', { y: 6.15, h: 0.62, size: 12 });

  s = content('How the requirements are measured', 'NFR §2 · MEASUREMENT', 'Every result in this document comes from one of these methods. The timings are single-user timings on one machine.');
  d.table(s, ['Method', 'What it covers', 'Where'], [
    ['Automated tests (npm test)', '368 tests (262 server, 106 client): role checks, validation, the error format, the AI fallback, the sync, health, accessibility', 'TEST_REPORT §1'],
    ['axe-core checks', 'WCAG 2.2 AA rules on every page and state inside the page tests (colour-contrast and region rules off there); also run in a real browser (TC-21)', 'Client tests; deliverable 06'],
    ['API timings', 'Each call made 7 times on the seeded database; the median, with the maximum in brackets', 'TEST_REPORT §3'],
    ['SQL reconciliation', '29 checks of the dashboard figures against direct database queries: 0 variance', 'Deliverable 06'],
    ['PostgreSQL run', 'All 262 server tests on PostgreSQL 16.6', 'TEST_REPORT'],
    ['Manual checks', 'Screen widths 1440, 1100, 768 and 375 px. The Docker stack end to end: fresh install, HTTPS, sign-in, backup restore, upgrade, stop', 'Deliverable 06 (TC-78); DEPLOYMENT.md'],
  ], { colW: [2.6, 6.9, 2.63], fontSize: 11, rowH: 0.62 });
  await d.iconCircle(s, 'FaVial', 0.6, 6.12, 0.5, T, 'FFFFFF', 'Evidence');
  text(s, 'Evidence for every "met": a test, a measurement or a recorded manual check. A target marked "to agree" is a proposal until the product owner, IT and Operations agree it.', { x: 1.25, y: 6.05, w: 11.4, h: 0.65, fontSize: 12, color: MUTED, valign: 'middle' });

  // ---------- Performance and freshness ----------
  d.section('Performance and freshness');
  s = content('Performance', 'NFR §3 · NFR-03, NFR-04', 'Measured on 17 Dec 2026 on the seeded database (2,253 stock lines, 2,14,034 movements); the v1.5 reads were timed the same way on 18 Dec, as service calls. Only the inventory list and the KPIs have agreed targets; the other timings are a baseline. The 12-row sync run took 0.8 to 1.3 s.');
  d.stats(s, [
    { value: '85 ms', label: 'inventory list (target under 200 ms)', color: MET },
    { value: '0.22 s', label: 'KPIs (target under 1.5 s)', color: MET },
    { value: '86 kB', label: 'main bundle, compressed; pages load on demand', color: T },
  ], { y: 1.6, h: 1.25, valueSize: 30 });
  const perf = [['KPIs', 220], ['Value trend', 220], ['Custom-range trend', 210], ['Stock ageing', 134], ['Purchase-order draft', 102], ['Transfer suggestions', 97], ['CSV export', 88], ['Inventory list', 85], ['AI answer (offline)', 78], ['Alerts', 39], ['Product forecast', 34], ['Product detail', 9], ['Backorders', 4]];
  s.addChart(pres.charts.BAR, [{ name: 'Median (ms)', labels: perf.map((p) => p[0]), values: perf.map((p) => p[1]) }], {
    x: 0.6, y: 3.0, w: 7.6, h: 3.85, barDir: 'bar', barGapWidthPct: 35, chartColors: [T], catAxisOrientation: 'maxMin',
    showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 9, dataLabelColor: '1A1F3C',
    catAxisLabelColor: MUTED, catAxisLabelFontSize: 9.5, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    showTitle: true, title: 'Median response time in ms (7 calls each, one user, local)', titleFontSize: 11.5, titleColor: '1E2761', showLegend: false, ...chartText,
  });
  d.card(s, 8.5, 3.05, 4.23, 3.75, { name: 'How it stays fast card' });
  await d.iconCircle(s, 'FaTachometerAlt', 8.72, 3.25, 0.48, T, 'FFFFFF', 'Speed');
  text(s, 'How it stays fast', { x: 9.32, y: 3.28, w: 3.3, h: 0.42, fontSize: 14.5, bold: true, color: H.dk2, fontFace: 'Century Schoolbook' });
  const fast = ['Two covering indexes on stock movements (D-15)', 'Pages load on demand', 'A 30-second client cache', 'Not measured yet: many users at once. No load test has been run (NFR-22)'];
  text(s, fast.map((t, i) => ({ text: t, options: { bullet: { indent: 13 }, breakLine: i < fast.length - 1, color: i === 3 ? PART : H.dk1, bold: i === 3 } })), { x: 8.72, y: 3.9, w: 3.85, h: 2.8, fontSize: 12, paraSpaceAfter: 6 });

  s = content('Data freshness', 'NFR §4 · NFR-01, NFR-02', 'NFR-01 is met. NFR-02 is met by design and in tests, but the sync is off by default and has not yet run against the real ERP (R-01).');
  d.flow(s, [
    { head: 'ERP / WMS', body: ['Sync every 15 min (SYNC_INTERVAL_MINUTES)', 'Off by default (SYNC_SOURCE=off)', 'Not yet run against the real ERP'] },
    { head: 'Database', body: ['Valid rows applied in one transaction', 'A bad row is kept with the reason', 'Re-runs never duplicate a movement'] },
    { head: 'Alert check', body: ['Every 5 minutes and at start-up', 'Also straight after a sync, transfer, import or apply'] },
    { head: 'Browser', body: ['30-second client cache', 'Refresh button on Home'] },
    { head: 'Screen', body: ['"Data updated N min ago", amber after 24 h', 'Stale-data banner on every page when the last sync is over 30 min old'] },
  ], { bodyH: 2.05, bodySize: 12 });
  d.stats(s, [
    { value: '15 min', label: 'sync interval (SYNC_INTERVAL_MINUTES)', color: H.dk2 },
    { value: '5 min', label: 'alert check, and at start-up', color: T },
    { value: '30 s', label: 'client cache before a reload', color: H.dk2 },
    { value: '30 min', label: 'without a good sync: stale-data banner', color: PART },
  ], { y: 4.75, h: 1.15, valueSize: 26 });
  d.callout(s, 'Freshness comes from GET /api/status/freshness: the last movement or import, and with the sync on, the last successful run. A simulated run of 12 rows took 0.8 to 1.3 s.', { y: 6.1, h: 0.68, size: 12 });

  // ---------- Security ----------
  d.section('Security');
  s = content('Security: the agreed requirements', 'NFR §5.1 · NFR-05 TO NFR-08', 'All four agreed security requirements are met. The token is not stored in the browser; API clients may still send it as a Bearer header.');
  await d.cards(s, [
    { icon: 'FaKey', head: 'NFR-05 Authentication', color: MET, body: ['bcrypt password hashes', 'A JWT (HS256, 8 hours by default) in an httpOnly, SameSite=Strict cookie', 'The same message for every failed sign-in', 'Tests: auth.api'] },
    { icon: 'FaUserShield', head: 'NFR-06 Authorisation', color: MET, body: ['Role and location checked on the server for every request', 'Anything else gets 403 FORBIDDEN', 'Role tests in 7 test files'] },
    { icon: 'FaFilter', head: 'NFR-07 Input', color: MET, body: ['Zod validation on every route', 'One error format: { error: { code, message } }', 'Checked by the OpenAPI contract test'] },
    { icon: 'FaRobot', head: 'NFR-08 AI rate limit', color: MET, body: ['20 requests a minute per user, then 429 with Retry-After', 'Off-topic questions never reach the LLM', 'No automated test yet (open item 9)'] },
  ], { cols: 4, h: 3.7, headSize: 13.5, bodySize: 13 });
  d.callout(s, 'Green icons: met. The next slide proposes five more security requirements for production: HTTPS, secrets, password guessing, request limits and dependencies.', { y: 5.55, h: 0.75, size: 12.5, color: MET });

  s = content('Security: proposed for production', 'NFR §5.2 · NFR-14 TO NFR-18', 'Two are met and three are partly met. The two gaps that matter most before go-live: failed sign-in attempts are not limited, and an oversized request gets 500 instead of 413.');
  d.table(s, ['ID', 'Requirement', 'Current (1.5.0)', 'Status'], [
    ['NFR-14', 'All production traffic over HTTPS', 'Caddy with automatic certificates; HTTP redirected; HSTS for a year on a public domain. Run with HTTPS on a test machine', 'Partial: no real domain yet'],
    ['NFR-15', 'No secrets in the code; bad settings caught at start-up', '.env files git-ignored; every setting checked at start-up; JWT_SECRET at least 16 characters; go-live checklist', 'Met'],
    ['NFR-16', 'Sign-in can\'t be used to guess passwords or find accounts', 'bcrypt cost 10; one message for every failure; a dummy hash for unknown emails. Failed attempts are not limited yet', 'Partial: no attempt limit'],
    ['NFR-17', 'Safe browser defaults; no oversized requests', 'helmet headers; CORS for the front end only; bodies up to 100 kB (3 MB for import); safe exports. An oversized request gets 500, not 413', 'Partial: 500, not 413'],
    ['NFR-18', 'No known vulnerability the app can reach', 'npm audit at install; one moderate uuid advisory (via exceljs) in code the app never calls (R-14)', 'Met: re-check before go-live'],
  ], { colW: [0.95, 3.1, 5.68, 2.4], fontSize: 10.5, rowH: [0.42, 0.78, 0.78, 0.78, 0.78, 0.78], statusCols: [3] });
  d.callout(s, 'Targets still to agree: the sign-in attempt limit (per account and per network address) and the npm audit rule for each release.', { y: 6.08, h: 0.62, size: 12, color: PART });

  // ---------- Operations ----------
  d.section('Reliability and operations');
  s = content('Reliability, availability and recovery', 'NFR §8 · NFR-12, 19, 20, 21', 'Icon colour shows the status: green met, amber partly met. The uptime target, the restore time and the off-server backup copy are still to agree with IT. NFR-21 is partly met because, with the sync on, the first sync runs before the API starts listening.');
  await d.cards(s, [
    { icon: 'FaRobot', head: 'NFR-12 AI fallback', color: MET, body: ['The offline assistant is the default', 'Any Claude failure falls back to it', 'Tested (ai.api, createProvider)'] },
    { icon: 'FaHeartbeat', head: 'NFR-19 Availability', color: PART, body: ['Containers restart by themselves', 'Health checks: database 10 s, app 30 s, proxy 10 s', 'Clean stop: open requests get up to 8 s', 'One server: no redundancy; uptime target to agree'] },
    { icon: 'FaHdd', head: 'NFR-20 Backup and restore', color: PART, body: ['Compressed pg_dump daily at about 02:00 UTC, kept 14 days', 'Restore tested: 2.2 MB in 4 s, same row counts', 'No copy off the server yet'] },
    { icon: 'FaShieldAlt', head: 'NFR-21 Fault isolation', color: PART, body: ['A failed notification never stops the alert job', 'A bad sync row never stops the others', 'Imports and transfers: one transaction', 'Gap: with the sync on, a silent ERP keeps the API down for about 2 minutes at start'] },
  ], { cols: 4, h: 4.05, headSize: 13.5, bodySize: 13 });
  d.callout(s, 'Restore drill on 18 Dec 2026: a 2.2 MB dump restored in 4 seconds with identical row counts (DEPLOYMENT §6). Repeat it on the real server.', { y: 5.9, h: 0.75, size: 12.5 });

  s = content('Capacity and monitoring', 'NFR §9-10 · NFR-22, NFR-23', 'Both are partly met. Capacity was tested at demo size only, and the volumes to plan for are still to agree with Operations. Monitoring has a health check, logs and business screens, but nothing alerts support yet.');
  d.table(s, ['Measure', 'Tested so far'], [
    ['Locations', '18 (5 warehouses, 13 stores)'],
    ['Products', '180'],
    ['Stock lines', '2,253'],
    ['Stock movements', '2,14,034 (90 days)'],
    ['Users', '20 (1 Planner, 1 Ops Head, 18 Store Managers)'],
    ['Sync batch', 'At most 5,000 rows a run; rows past 5,000 are skipped today'],
  ], { w: 5.9, colW: [1.9, 4.0], fontSize: 11, rowH: 0.42 });
  const lim = ['Production on PostgreSQL 16; SQLite only for development', 'One app instance: timers, the sync lock and the AI limit live in memory', 'No load test with many users yet'];
  text(s, [{ text: 'Current limits', options: { bold: true, color: H.dk2, fontSize: 13, breakLine: true } }, ...lim.map((t, i) => ({ text: t, options: { bullet: { indent: 13 }, breakLine: i < lim.length - 1, fontSize: 11.5 } }))], { x: 0.6, y: 4.75, w: 5.9, h: 2.0, color: H.dk1, paraSpaceAfter: 4 });
  d.card(s, 6.8, 1.6, 5.93, 5.15, { name: 'Monitoring card' });
  await d.iconCircle(s, 'FaHeartbeat', 7.05, 1.82, 0.5, PART, 'FFFFFF', 'Monitoring');
  text(s, 'Monitoring (NFR-23)', { x: 7.7, y: 1.86, w: 4.8, h: 0.45, fontSize: 15, bold: true, color: H.dk2, fontFace: 'Century Schoolbook' });
  const mon = [
    ['Health: ', 'GET /api/health, no sign-in; 200 or 503, with database latency, version and uptime'],
    ['Logs: ', 'sync runs, alert changes, digests, AI fallbacks and errors; proxy access logs in JSON. Sign-ins go to the activity log'],
    ['Business: ', 'Activity log, Data sync page (runs and rejected rows), stale-data banner'],
    ['Gaps: ', 'no uptime monitor; no alert to support when the sync fails (R-07); no metrics; only alerts from the 5-minute check are notified'],
  ];
  text(s, mon.map(([k, v], i) => [
    { text: k, options: { bold: true, color: i === 3 ? PART : H.dk2, bullet: { indent: 13 } } },
    { text: v, options: { color: H.dk1, breakLine: i < mon.length - 1 } },
  ]).flat(), { x: 7.05, y: 2.5, w: 5.5, h: 4.15, fontSize: 12, paraSpaceAfter: 8 });

  // ---------- Quality ----------
  d.section('Quality for users and maintainers');
  s = content('Accessibility, portability and privacy', 'NFR §7, §11, §12', 'NFR-10, 11 and 13 are met. Browser coverage, portability and privacy are partly met; task completion is measured in the UAT session.');
  d.table(s, ['ID', 'Requirement', 'Current (1.5.0)', 'Status'], [
    ['NFR-10', 'Accessible to everyone (WCAG 2.2 AA)', 'axe: 0 violations on every page and state; also run in a real browser (TC-21). Keyboard, focus ring, labels', 'Met'],
    ['NFR-11', 'Usable on desktop, tablet and phone', 'Checked at 1440, 1100, 768 and 375 px; the menu becomes a drawer', 'Met'],
    ['NFR-24', 'Works in the browsers staff use', 'Checked in Chromium-based browsers only; Firefox and Safari not yet', 'Partial'],
    ['NFR-27', 'Each role completes its key tasks unaided', 'The UAT session has not been held; the user manual describes each task', 'Pending: UAT session'],
    ['NFR-13', 'Typed, tested and documented code', 'Strict TypeScript; 368 tests; OpenAPI for all 40 endpoints, checked by a contract test; decisions D-01 to D-24', 'Met'],
    ['NFR-25', 'Same behaviour in development and production', '262 server tests pass on SQLite and PostgreSQL 16. The Docker image sets no time zone, so days split at midnight UTC (05:30 in India)', 'Partial'],
    ['NFR-26', 'Personal data protected; nothing sent out without a reason', 'Accounts only (name, email, role, location, bcrypt hash). Claude and notifications off by default. Retention not set; remove demo users at go-live', 'Partial'],
  ], { colW: [0.95, 3.2, 6.03, 1.95], fontSize: 10.5, rowH: [0.42, 0.68, 0.68, 0.68, 0.68, 0.68, 0.68, 0.68], statusCols: [3] });

  d.section('Open items');
  s = content('Open items: targets, go-live and tests', 'NFR §13 · OPEN ITEMS 1-9', 'The work and decisions needed before these requirements can be signed off for production. Items 10 to 16 are on the next slide.');
  d.table(s, ['#', 'Item', 'Proposed owner', 'Related'], [
    ['1', 'Agree the "to agree" targets: sign-in limits, uptime, restore time, capacity, browsers, retention', 'Product owner, IT, Operations', 'NFR-16, 19, 20, 22, 24, 26'],
    ['2', 'Limit failed sign-in attempts', 'Tech lead', 'NFR-16'],
    ['3', 'Copy backups off the server; test a restore on the real server', 'IT', 'NFR-20'],
    ['4', 'An uptime monitor on /api/health; an alert to support when the sync fails', 'IT, tech lead', 'NFR-19, 23; R-07'],
    ['5', 'Load test at real volumes; a shared AI rate-limit store before running several instances', 'Tech lead', 'NFR-22'],
    ['6', 'Check Firefox and Safari', 'QA', 'NFR-24'],
    ['7', 'Run the data sync against the real ERP and measure it', 'Tech lead, ERP owner', 'NFR-02; R-01'],
    ['8', 'Hold the UAT session', 'Product owner', 'NFR-27'],
    ['9', 'Add an automated test for the per-user AI rate limit', 'Tech lead', 'NFR-08'],
  ], { colW: [0.5, 7.0, 2.4, 2.23], fontSize: 11, rowH: [0.42, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5] });

  s = content('Gaps found in the code', 'NFR §13 · OPEN ITEMS 10-16', 'Found on 18 and 19 Dec 2026 while checking these documents against the code. None changes the demo figures. Fix items 11, 12 and 14 before the real ERP and notifications go live.');
  d.table(s, ['#', 'Gap in release 1.5.0', 'Effect', 'Related'], [
    ['10', 'An oversized request gets 500 instead of 413', 'Refused as it should be, but with the wrong status code', 'NFR-17'],
    ['11', 'A sync run keeps 5,000 rows but moves its cursor past the rest', 'Rows past 5,000 in one answer are never loaded', 'NFR-22; R-06'],
    ['12', 'Only the 5-minute check sends notifications', 'Alerts raised by a transfer, import, sync run, backorder or forecast apply are never sent', 'FR-25; NFR-23'],
    ['13', 'Scheduled sync runs are not in the activity log', 'Only Sync now is logged; FR-30 says every run is', 'FR-30; NFR-09'],
    ['14', 'The first sync runs before the API starts listening', 'A silent ERP keeps the API down for about 2 minutes', 'NFR-19, NFR-21'],
    ['15', 'The Docker image sets no time zone', 'Daily figures split at 05:30 in India (midnight UTC)', 'NFR-25'],
    ['16', 'The session cookie is fixed at 8 h; the inventory CSV export is not logged', 'Changing JWT_EXPIRES_IN has a partial effect; one export leaves no trace', 'NFR-05, NFR-09'],
  ], { colW: [0.5, 4.6, 5.0, 2.03], fontSize: 11, rowH: [0.42, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6] });
  d.callout(s, 'Fix before go-live: 11 (sync rows), 12 (notifications) and 14 (start-up). The others are small changes; 13 may instead be a change to the SRS.', { y: 6.15, h: 0.62, size: 12, color: PART });

  await d.signoff({
    statement: 'Approving this document confirms the 13 agreed NFRs and their results, and accepts NFR-14 to NFR-27 as proposals whose "to agree" targets are settled before go-live.',
    rows: [['Meera', 'Product owner'], ['Harish', 'Mentor'], ['[Name]', 'IT / operations'], ['Sandeep Godugu', 'Author']],
    notes: 'The same sign-off table is in §15 of the NFR document.',
  });

  return d.saveDeck();
};
