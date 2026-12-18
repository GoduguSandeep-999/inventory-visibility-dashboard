// SDLC phase 8: Closure. Sources: deliverables 09 (final report), 05 (status and risks), 01 (objectives).
const { createDeck, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 8, docId: 'IVD-SDLC-08', docTitle: 'Project Closure Report' });
  const { content, text, pres } = d;
  const chartText = { dataLabelFontFace: '+mn-lt', titleFontFace: '+mn-lt', legendFontFace: '+mn-lt' };

  await d.titleSlide({
    title: 'Project Closure Report',
    subtitle: 'What was delivered against the charter, evidence of quality, impact, lessons learned, Phase 2 (v1.5) and what is still open',
    notes: 'The closure phase compares the result with the approved charter, records lessons learned, hands over open items and asks for formal acceptance. Updated for release 1.5.0 on 18 Dec 2026, which delivered Phase 2.',
  });

  await d.docControl({
    purpose: 'Formally close the project: compare outcomes with the charter objectives, list every deliverable, summarise quality and risks, record lessons learned and ask for acceptance.',
    audience: 'Sponsor, mentor, business owner, finance',
    sources: ['09 Final Project Report', '05 Weekly Status and Risk Log', '01 Project Charter (objectives)'],
    related: ['IVD-SDLC-01 to IVD-SDLC-07', 'Final presentation (presentation folder)'],
  });

  d.section('Summary');
  let s = content('Executive summary', null, 'One sentence: a secure, tested dashboard that gives every role one trusted view of stock, with grounded AI explanations.');
  d.stats(s, [
    { value: '7 / 7', label: 'charter objectives met', color: '2E9E6B' },
    { value: '20 / 20', label: 'user stories built (last two in v1.5)' },
    { value: '368', label: 'automated tests, all passing', color: H.dk2 },
    { value: '0%', label: 'reconciliation variance (29 checks)', color: '2E9E6B' },
  ], { h: 1.45 });
  text(s, [
    { text: 'Problem. ', options: { bold: true, color: H.dk2 } },
    { text: 'Operations had no single, trusted view of stock across warehouses and stores, so shortages were found late and overstock went unnoticed.', options: { color: H.dk1, breakLine: true } },
    { text: 'Delivered. ', options: { bold: true, color: H.dk2 } },
    { text: 'A web application covering 18 locations and 180 SKUs with a Home page, inventory explorer, product drill-down, automatic alerts, role-based access and a GenAI assistant that uses only company data. Release v1.4.0 added transfers, purchase-order drafts, reports, stock import, notifications and an activity log; v1.5.0 (Phase 2) added the ERP / WMS sync, backorders, a demand forecast and a PostgreSQL / Docker setup.', options: { color: H.dk1, breakLine: true } },
    { text: 'Status. ', options: { bold: true, color: H.dk2 } },
    { text: 'All 28 requirements built, tested and documented. Waiting on UAT, Finance KPI sign-off, a real-ERP sync test and a company server to run the Docker stack.', options: { color: H.dk1 } },
  ], { x: 0.6, y: 3.35, w: 7.3, h: 3.4, fontSize: 13, paraSpaceAfter: 8 });
  s.addChart(pres.charts.DOUGHNUT, [{ name: 'Requirements', labels: ['Built (26 by v1.4, 2 in v1.5)'], values: [28] }], {
    x: 8.2, y: 3.3, w: 4.53, h: 3.45, holeSize: 55, chartColors: ['2E9E6B'],
    showPercent: false, showValue: true, dataLabelColor: 'FFFFFF', dataLabelFontSize: 13, dataLabelFontBold: true,
    showLegend: true, legendPos: 'b', legendFontSize: 11, showTitle: true, title: '28 functional requirements', titleFontSize: 12, titleColor: '1E2761', ...chartText,
  });

  d.section('Results');
  s = content('Objectives: planned vs achieved', null, 'Each charter objective checked against its target.');
  d.table(s, ['#', 'Objective', 'Target', 'Achieved', 'Result'], [
    ['O1', 'One view across all locations', '6 locations, 60 SKUs', '18 / 18 locations, 180 / 180 SKUs (2,253 stock lines)', 'Met'],
    ['O2', 'Detect problems automatically', '100% by rule', '680 active alerts from rules; rules unit-tested at boundaries', 'Met'],
    ['O3', 'Numbers everyone can trust', '0% variance', '29 / 29 checks at 0 variance (v1.4 data, unchanged in v1.5)', 'Met'],
    ['O4', 'Role-appropriate access', '0 leaks', '15 RBAC test cases pass; enforced on the server', 'Met'],
    ['O5', 'Faster reporting', 'Under 1 minute', 'One-click CSV or Excel; one-page report to print or PDF', 'Met'],
    ['O6', 'Grounded GenAI insight', 'Shows data used', '"Based on N items" panel; grounding tests', 'Met'],
    ['O7', 'Usable by everyone', 'WCAG 2.2 AA', '0 axe violations; 375 px to 1440 px', 'Met'],
  ], { colW: [0.6, 3.0, 2.0, 5.23, 1.3], rowH: 0.62, fontSize: 12.5, statusCols: [4] });

  s = content('Schedule, scope and quality', null, 'Delivered in the planned 4 weeks with the agreed scope; Phase 2 followed as release 1.5.0 on 18 Dec 2026.');
  await d.cards(s, [
    { icon: 'FaCalendarCheck', head: 'Schedule', color: '2E9E6B', body: ['Delivered within the planned 4 weeks', 'End of Week 4 used as planned for QA, docs and handover', 'Week 4 amber: AI key and Finance review were outside the team'] },
    { icon: 'FaClipboardCheck', head: 'Scope', color: '3E7CD8', body: ['All in-scope features delivered', 'v1.4: PDF and Excel export, PO drafts, notifications, audit trail, region filter', 'v1.5: ERP / WMS sync, PostgreSQL, Docker setup, forecast, backorders', 'Open: real ERP feed, server'] },
    { icon: 'FaMedal', head: 'Quality', color: H.dk2, body: ['368 / 368 tests; 0 accessibility violations', 'Server tests also pass on PostgreSQL 16.6', '11 bugs logged, 10 fixed, 0 P0 / P1 open', 'Fresh-machine install verified'] },
  ], { cols: 3, h: 3.0, bodySize: 13 });
  d.callout(s, 'Budget: no direct cost in the current setup (local hosting, offline AI by default). Claude usage is optional and metered per request, limited to 20 per user per minute.', { y: 4.85, h: 0.8, size: 13.5 });

  s = content('Deliverables register', null, 'Everything handed over, where to find it, and its SDLC phase.');
  d.table(s, ['Deliverable', 'Location', 'Phase', 'Status'], [
    ['Working application v1.5.0 (client, API, database, AI)', 'GitHub repository (private); CHANGELOG.md', 'Development', 'Done'],
    ['Project charter', 'deliverables/01, ppt-docs/01', 'Planning', 'Done'],
    ['SRS, KPI dictionary, user stories', 'deliverables/02, 02a, ppt-docs/02', 'Requirements', 'Done'],
    ['Architecture, API, AI, data dictionary, UI spec', 'docs/, deliverables/03, 04, ppt-docs/03', 'Design', 'Done'],
    ['Implementation report', 'ppt-docs/04', 'Development', 'Done'],
    ['QA test plan, reconciliation, bug report', 'deliverables/06, ppt-docs/05', 'Testing', 'Done'],
    ['Deployment plan, runbook, Docker setup (v1.5)', 'DEPLOYMENT.md, deliverables/07, ppt-docs/06', 'Deployment', 'Done'],
    ['Operations guide, user manual', 'deliverables/07, 08, ppt-docs/07', 'Maintenance', 'Done'],
    ['Weekly status and risk log', 'deliverables/05', 'All', 'Done'],
    ['Final report, presentations, run guide', 'deliverables/09, presentation/, ppt-docs/08', 'Closure', 'Done'],
  ], { colW: [4.6, 4.33, 1.8, 1.4], rowH: 0.47, fontSize: 12, statusCols: [3] });

  d.section('Impact');
  s = content('Impact: shown now, measured after rollout', null, 'Business targets are proposals; baselines are needed from Operations.');
  await d.cards(s, [
    { icon: 'FaEye', head: 'One view', body: '2,253 stock lines across 18 locations in one screen, filtered by role and region.' },
    { icon: 'FaBell', head: 'Problems surface', body: '680 active alerts raised by rules, ranked by severity; High ones can be emailed.' },
    { icon: 'FaBolt', head: 'Reports in seconds', body: 'Any filtered view to CSV or Excel in one click; PO draft by supplier.' },
    { icon: 'FaLightbulb', head: 'Faster decisions', body: 'Sugar 1kg: out at Lucknow, overstock at Mumbai; app suggests a 535-unit transfer, PO draft orders the other 520.' },
  ], { cols: 4, h: 2.15, bodySize: 11.5, iconSize: 0.48, headSize: 14 });
  d.table(s, ['Business metric', 'How to measure', 'Proposed target'], [
    ['Stockout rate', 'KPI card on Home since v1.5 (demo today: 120 / 2,253 = 5.3%)', '30% lower within 3 months'],
    ['Time to produce a stock report', 'Minutes, before vs after', 'From about 2 hours to under 5 minutes'],
    ['Overstock value', 'Value above max stock', '20% lower within 6 months'],
    ['Time from Low to reorder', 'Alert created to resolved', 'Under 1 working day'],
  ], { y: 4.0, colW: [3.2, 5.0, 3.93], rowH: 0.55, fontSize: 12.5 });

  s = content('Risk closure', null, 'Status of the main risks at project end. Open items transfer to the maintainer and business owner.');
  d.table(s, ['ID', 'Risk', 'Closing status', 'Handed to'], [
    ['R-01', 'No access to real ERP / WMS data', 'Open: sync built in v1.5, tested only with a simulated feed and a fake HTTP ERP', 'Business owner'],
    ['R-03', 'KPI definitions disputed', 'Open: Finance review of the KPI dictionary', 'Finance'],
    ['R-04', 'AI invents numbers', 'Mitigated: grounding by design and by test', '-'],
    ['R-07', 'Stale data unnoticed', 'Mitigated (v1.5): sync log on Admin → Data sync; amber stale-data banner', 'Maintainer'],
    ['R-08', 'SQLite limits at scale', 'Mitigated (v1.5): PostgreSQL 16 for production; server tests pass on it', 'Maintainer'],
    ['R-10', 'Secrets leaked', 'Mitigated: .env ignored; no secrets in repo', '-'],
    ['R-11', 'Token in browser storage', 'Mitigated (v1.4): httpOnly, SameSite=Strict cookie', '-'],
    ['R-13', 'Key-person dependency', 'Mitigating: full documentation pack + handover', 'Sponsor'],
    ['R-14', 'Package vulnerabilities', 'Mitigated: upgraded; 1 moderate uuid advisory via exceljs, not reachable; re-check at handover', 'Maintainer'],
  ], { colW: [0.8, 3.6, 5.53, 2.2], rowH: 0.52, fontSize: 12.5, statusCols: [2] });

  d.section('Lessons learned');
  s = content('Lessons learned', null, 'What worked, what to do differently, and what to carry into the next project.');
  await d.cards(s, [
    { icon: 'FaThumbsUp', head: 'What went well', color: '2E9E6B', body: ['Pure functions for rules made every page agree', 'Server-side role checks, tested by trying to break them', 'Reconciliation built trust in the numbers', 'Grounded AI design avoided made-up figures'] },
    { icon: 'FaTools', head: 'What to improve', color: 'C9801F', body: ['Agree KPI formulas with Finance earlier', 'Get the AI API key in week 1, not week 4', 'Record who acted on alerts from the start', 'Test on the demo network before presentation day'] },
    { icon: 'FaGraduationCap', head: 'Carry forward', color: '3E7CD8', body: ['Write acceptance criteria before building', 'Keep docs updated with each feature', 'Treat accessibility as a test, not a review', 'Deterministic data makes demos and tests repeatable'] },
  ], { cols: 3, bodySize: 15 });

  d.section('Phase 2');
  s = content('Phase 2 delivered (v1.5, 18 Dec 2026)', null, 'Release 1.5.0 delivered the Phase 2 items that the team could build and test without outside systems. The ERP / WMS data sync is off by default; it can read a simulated feed or an HTTP endpoint, loads each source row once, keeps refused rows with the reason, and shows an amber banner when data goes stale. Stockout rate is the seventh KPI card (5.3% in the demo). Custom dates complete FR-19 and backorders complete FR-14, so all 28 requirements are built. The forecast is a weekday-seasonal moving average over 28 days that suggests a reorder point and max stock at a 95% service level, applied with one click. For production there is PostgreSQL 16 and a Docker Compose stack with HTTPS and nightly backups. 368 tests pass, and the 262 server tests also pass on PostgreSQL 16.6. What is still open is on the callout: the real ERP feed, running the Docker stack on a server, and the Finance review.');
  await d.cards(s, [
    { icon: 'FaSyncAlt', head: 'ERP / WMS data sync', color: '1F8FA0', body: ['Off by default; simulated or HTTP source', 'Bad rows kept with the reason', 'Admin → Data sync; stale banner'] },
    { icon: 'FaChartLine', head: 'Stockout rate, any dates', color: '3E7CD8', body: ['7th KPI card: 5.3%', 'Custom from–to dates (FR-19)'] },
    { icon: 'FaShoppingCart', head: 'Backorders (FR-14)', color: 'C9801F', body: ['Act → Backorders: 64 open, 25 fulfilled', 'Filled oldest first as stock arrives'] },
    { icon: 'FaCalendarAlt', head: 'Demand forecast', color: '7B5CC4', body: ['28 days, weekday-seasonal average', 'Suggested reorder point and max at 95%; Apply'] },
    { icon: 'FaServer', head: 'Production setup', color: H.dk2, body: ['PostgreSQL 16 (generated schema)', 'Docker Compose: app, Caddy HTTPS, nightly backups', '/api/health'] },
    { icon: 'FaVial', head: 'Tested', color: '2E9E6B', body: ['368 / 368 tests (262 + 106)', 'Server tests pass on PostgreSQL 16.6', '40 endpoints; 11 tables'] },
  ], { cols: 3, h: 4.1, bodySize: 12 });
  d.callout(s, 'Still open: the real ERP feed is not connected (R-01) · the Docker stack is not yet run (Docker not installed) and there is no production server · Finance review of the KPI formulas · forecast lead times fixed per location type.', { y: 5.95, h: 0.8, size: 12, color: 'C9801F' });

  s = content('Phase 2 roadmap: still open', null, 'Ordered by business value. Effort: S small, M medium, L large. Items delivered in v1.4 and v1.5 have been removed from the list; the first two finish work that v1.5 built but could not test against real systems.');
  d.table(s, ['Priority', 'Item', 'Value', 'Effort'], [
    ['1', 'Connect the sync to the real ERP / WMS; test in a test environment first (R-01)', 'Real, current data', 'M'],
    ['2', 'Run the Docker stack on a company server; monitoring; test a restore', 'Real users', 'S'],
    ['3', 'Finance sign-off of the KPI formulas and thresholds (incl. stockout rate)', 'Trusted KPIs', 'S'],
    ['4', 'Live Claude answers (company API key, cost limits)', 'Richer AI answers', 'S'],
    ['5', 'Supplier lead times for the forecast (fixed per location type today)', 'Better reorder points', 'M'],
    ['6', 'Shared rate limiter if more than one app server', 'Scale out', 'S'],
    ['7', 'AI: model picks the intent from a fixed list; follow-up questions', 'Better understanding', 'M'],
  ], { colW: [1.1, 6.6, 3.33, 1.1], rowH: 0.52, fontSize: 12.5 });
  d.callout(s, 'Delivered in v1.4: notifications, PO drafts, activity log, PDF and Excel export, stock ageing, region filter, transfers, import. Delivered in v1.5: ERP / WMS sync, PostgreSQL and Docker setup, forecast, backorders, custom dates, stockout rate.', { y: 6.0, h: 0.75, size: 12, color: '2E9E6B' });

  d.section('Closure');
  s = content('Open items at closure', null, 'Items that do not block closure but need an owner.');
  d.table(s, ['#', 'Item', 'Owner', 'Due'], [
    ['1', 'UAT session: each role completes key tasks unaided', 'Business owner', '[Date]'],
    ['2', 'Finance review and sign-off of KPI formulas', 'Finance', '[Date]'],
    ['3', 'Provision a company server, run the Docker stack, complete the go-live checklist', 'IT operations', '[Date]'],
    ['4', 'Handover session and maintainer setup', 'Maintainer + author', '[Date]'],
    ['5', 'Name an ERP / WMS contact; test the sync with real data (R-01)', 'Sponsor + ERP team', '[Date]'],
    ['6', 'Choose the alert notification channel (email or webhook) and recipients', 'Business owner', '[Date]'],
  ], { colW: [0.6, 7.0, 2.9, 1.63], rowH: 0.62, fontSize: 13 });

  await d.criteria({
    entry: [
      'Testing complete and accepted (IVD-SDLC-05)',
      'Deployment procedure and runbook ready (IVD-SDLC-06, 07)',
      'Final presentation delivered',
    ],
    exit: [
      'All deliverables handed over (register above)',
      'Objectives reviewed against the charter',
      'Lessons learned recorded',
      'Open items have owners and dates',
      'Sponsor formally accepts and closes the project',
    ],
  });

  await d.signoff({
    statement: 'By signing, the sponsor accepts the delivered product and documentation and formally closes the internship project. Open items transfer to the named owners.',
    rows: [['[Manager name]', 'Sponsor'], ['Harish', 'Technical mentor'], ['Meera', 'Product owner'], ['Sandeep Godugu', 'Author']],
  });

  return d.save('08-Closure-Project-Closure-Report.pptx');
};
