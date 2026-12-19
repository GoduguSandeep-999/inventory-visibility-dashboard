// Required Docs deck 1: Product Requirements Document (docs/Required Docs/01-PRD.md).
const { rdDeck, H, MUTED } = require('./rd-common');

module.exports = async function build() {
  const d = rdDeck(1);
  const { content, text, pres, chartText } = d;
  const T = d.P.color;

  await d.titleSlide({
    title: 'Product Requirements Document',
    subtitle: 'What the Inventory Visibility Dashboard must do, for whom, and how its success is measured',
    notes: 'The PRD puts the product requirements in one place. It summarises the charter, the SRS, the user stories, the UI spec, the risk log and the final report; those documents keep the detail.',
  });

  await d.docControl({
    purpose: 'Puts the product requirements in one place: the problem, the users, what the product must do, how success is measured, what release 1.5.0 delivers and what is still open.',
    audience: 'Product owner, sponsor, mentor, Finance and Operations reviewers, delivery team',
    sources: ['Project Charter and SRS with the KPI Dictionary (deliverables 01, 02)', 'UI spec, risk log, final report, CHANGELOG'],
    related: ['This pack: 02 User Stories, 03 HLD, 04 LLD, 05 NFR', 'QA test plan (deliverable 06) and TEST_REPORT.md'],
    notes: 'If the PRD and a source document ever disagree, the SRS is the reference for requirements and the code for behaviour.',
  });

  await d.packSlide();

  // ---------- Problem and goals ----------
  d.section('Problem and goals');
  let s = content('The problem', 'PRD §1-2 · PRODUCT AND PROBLEM', 'Operations teams cannot see stock across all warehouses and stores in one place. The demo data shows the size of each problem; its figures are the same whatever day the seed runs.');
  await d.cards(s, [
    { icon: 'FaLayerGroup', head: 'Scattered data', color: H.dk2, body: ['Stock sits in separate location records and spreadsheets', 'Nobody sees the full picture; teams quote different numbers', 'Demo: 18 locations, 2,253 stock lines'] },
    { icon: 'FaExclamationTriangle', head: 'Stockouts found late', color: 'C0453B', body: ['Items run out before anyone notices they were low', 'Lost sales', 'Demo: 120 items out of stock; stockout rate 5.3%'] },
    { icon: 'FaBoxes', head: 'Overstock unnoticed', color: 'D98A2B', body: ['Cash and shelf space tied up', 'Nobody is prompted to stop reordering', 'Demo: 281 overstocked items; ₹73,26,131 (13.8%) in slow stock'] },
    { icon: 'FaClock', head: 'Manual reporting', color: '6B7A99', body: ['Hours of spreadsheet work', 'Reports are out of date by the time they are sent'] },
  ], { cols: 4, h: 3.35, headSize: 14, bodySize: 12 });
  d.callout(s, 'The product: one secure web app that shows stock across all warehouses and stores, flags shortages and overstock automatically, helps people act on them (transfers, purchase-order drafts, backorders) and explains the situation in plain English from the company\'s own data.', { y: 5.2, h: 1.1, size: 13.5 });

  s = content('Goals and success metrics', 'PRD §3 · GOALS', 'Seven product goals from the charter, each with a measurable target. All seven are met in release 1.5.0 on the demo data. Business outcomes need real data and an Operations baseline after rollout.');
  d.table(s, ['#', 'Goal', 'Success metric', 'Target', 'Result in 1.5.0'], [
    ['O1', 'One view of stock across all locations', 'Locations and SKUs visible in one dashboard', '18 / 18 locations, 180 / 180 SKUs', 'Met (demo data)'],
    ['O2', 'Detect shortages and overstock automatically', 'Items whose status triggers an alert, checked against the rules', '100%', 'Met: verified by automated tests'],
    ['O3', 'Numbers everyone can trust', 'Dashboard totals vs direct database queries', '0% variance', 'Met: 29 / 29 checks, 0 variance'],
    ['O4', 'Role-appropriate access', 'Store Managers see only their own location', '0 leaks in tests', 'Met: the server checks every request'],
    ['O5', 'Faster reporting', 'Time to produce a filtered stock report', 'Under 1 minute', 'Met: Excel / CSV export; one-page report'],
    ['O6', 'Plain-English insight', 'AI answers cite only real data', 'Every answer shows the data used', 'Met: "Data used" panel; grounding tests'],
    ['O7', 'Usable by everyone', 'Accessibility and responsiveness', 'WCAG 2.2 AA; desktop, tablet, phone', 'Met: 0 axe violations; 1440 to 375 px'],
  ], { colW: [0.55, 2.85, 3.2, 2.5, 3.03], fontSize: 10.5, rowH: 0.5, statusCols: [4] });
  d.callout(s, 'To measure after rollout (proposed targets): stockout rate −30% in 3 months · stock report from about [2 h] to under 5 min · overstock value −20% in 6 months · "Low" to reorder in under 1 working day.', { y: 5.85, h: 0.75, size: 12 });

  // ---------- Users and scope ----------
  d.section('Users and scope');
  s = content('Users and what each role may do', 'PRD §4 · USERS', 'Three roles. Every rule is checked on the server for every request; the screen only hides what a role cannot do. A request outside the role\'s rights gets 403 FORBIDDEN. The demo sign-ins are in the README, never on the sign-in page.');
  await d.cards(s, [
    { icon: 'FaClipboardList', head: 'Inventory Planner', body: ['Goal: keep every location in stock without over-ordering', 'Pain: finds shortages too late; builds reports by hand', 'Demo user: Sandeep'] },
    { icon: 'FaStore', head: 'Store Manager', color: '1F8FA0', body: ['Goal: know what their own location is about to run out of', 'Pain: can\'t see their stock status at a glance', '18 demo users, one per location (Naruto, Kakashi …)'] },
    { icon: 'FaUserTie', head: 'Operations Head', color: H.dk2, body: ['Goal: overall health, trends and the cash tied up in stock', 'Pain: no single, trusted set of numbers', 'Demo user: Hinata'] },
  ], { cols: 3, h: 2.2, headSize: 15, bodySize: 11, iconSize: 0.5 });
  d.table(s, ['Capability', 'Planner', 'Store Manager', 'Operations Head'], [
    ['See stock, KPIs, alerts and AI answers', 'All locations', 'Own location only', 'All locations'],
    ['Location and region filters', 'Yes', 'Locked to own location; no region filter', 'Yes'],
    ['Export, reports, purchase-order drafts', 'Yes', 'Own location', 'Yes'],
    ['Acknowledge an alert', 'Yes', 'Yes (own location)', 'Yes'],
    ['Resolve an alert', 'Yes', 'No', 'Yes'],
    ['Approve a transfer, fulfil a backorder, apply suggested levels', 'Yes', 'No', 'Yes'],
    ['Admin pages: Import stock, Notifications, Data sync, Activity log', 'Yes', 'No (not in the menu)', 'Yes'],
  ], { y: 4.0, colW: [5.2, 1.9, 3.13, 1.9], fontSize: 10.5, rowH: 0.33, statusCols: [1, 2, 3] });

  s = content('Delivered scope, by release', 'PRD §5.1 · IN SCOPE', 'Fifteen feature areas, delivered in three releases. Releases 1.1 to 1.3 grew the catalogue and the data and completed the documentation; they added no new feature area.');
  await d.cards(s, [
    { icon: 'FaRocket', head: '1.0.0 · 9 Dec: the MVP', color: H.dk2, body: ['Sign-in with three roles, checked on the server', 'Dashboard: KPI cards, 90-day trend, charts, top 5 at-risk items', 'Inventory explorer: search, filter, sort, CSV export', 'Product detail: stock per location, days of cover, reorder suggestion', 'Alerts every 5 minutes: acknowledge, resolve, 24 h cooldown', 'AI Insights: daily summary and questions'] },
    { icon: 'FaExchangeAlt', head: '1.4.0 · 15 Dec: acting on problems', color: T, body: ['Home with "Needs action today"', 'Transfer suggestions, approved in one click', 'Purchase-order drafts by supplier', 'Reports: one page, print or save as PDF', 'Import stock from CSV or Excel with a preview', 'Notifications by email or chat webhook; activity log', 'Region filter, Excel export, stock ageing, regions'] },
    { icon: 'FaSync', head: '1.5.0 · 18 Dec: Phase 2', color: '2E9E6B', body: ['Backorders, fulfilled oldest first', 'ERP / WMS data sync every 15 min (off by default) and a stale-data banner', 'Demand forecast with a suggested reorder point and max stock', 'Stockout-rate KPI and a custom date range', 'Production setup: PostgreSQL 16, Docker, HTTPS, nightly backups, health check'] },
  ], { cols: 3, h: 4.3, headSize: 14, bodySize: 12.5 });
  d.callout(s, 'In the demo data, "Needs action today" lists 308 suggested transfers, a ₹99,15,005 purchase-order draft across 12 suppliers and 158 open high-severity alerts. 64 customer orders (1,009 units, ₹10.1 L) are waiting for stock.', { y: 6.08, h: 0.72, size: 12 });

  s = content('Out of scope for now', 'PRD §5.2 · OUT OF SCOPE', 'Each item has a reason and a next step. The User Stories document turns them into backlog stories BL-01 to BL-13; going live is tracked as work, not as a story.');
  d.table(s, ['Item', 'Why not now', 'Next step'], [
    ['The real ERP / WMS feed', 'The sync is built, but there is no access to the real ERP; tested with a simulated feed and a fake HTTP endpoint (R-01)', 'Test in an ERP test environment and reconcile'],
    ['A company server and domain', 'None provided yet; the Docker stack ran end to end on a test machine', 'Provision a server; follow DEPLOYMENT.md'],
    ['Single sign-on and user administration', 'Needs the company\'s identity provider; users come from the seed', 'Decide how real accounts are managed'],
    ['Inventory Accuracy KPI', 'Needs physical stock counts', 'Record cycle counts'],
    ['Live purchase orders', 'Drafts only; sending needs a supplier or ERP integration', 'Later phase'],
    ['SMS / WhatsApp alerts', 'Email and chat webhook are built', 'Later phase'],
    ['Real customer orders as backorders', 'Demo backorders come from the seed', 'Import orders from the order system'],
    ['Supplier lead times and seasonality', 'Lead times are fixed (7 days for a warehouse, 3 for a store); only 90 days of history', 'Record lead times; add seasonality after a year'],
    ['Longer AI conversations', 'A follow-up ("and in Pune?") reuses only the previous question', 'Later phase'],
  ], { colW: [3.0, 5.6, 3.53], fontSize: 10.5, rowH: 0.47 });

  // ---------- Requirements ----------
  d.section('Requirements');
  s = content('Functional requirements and business rules', 'PRD §6 · FUNCTIONAL REQUIREMENTS', 'All 34 functional requirements are built and tested. The full wording is in SRS §3 and the acceptance criteria are in the User Stories. Known gaps: FR-25 does not notify alerts raised by an action, and FR-29 skips sync rows past 5,000 in one run (NFR document §13).');
  d.stats(s, [{ value: '34 / 34', label: 'functional requirements built and tested' }], { x: 0.6, y: 1.6, w: 4.3, h: 1.2, valueSize: 30 });
  s.addChart(pres.charts.BAR, [{ name: 'Requirements', labels: ['1.0.0', '1.4.0', '1.5.0'], values: [15, 11, 8] }], {
    x: 0.6, y: 2.95, w: 4.3, h: 2.85, barDir: 'col', barGapWidthPct: 55, chartColors: [T], showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 11, dataLabelColor: '1A1F3C',
    catAxisLabelColor: MUTED, catAxisLabelFontSize: 11, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    showTitle: true, title: 'Requirements by first release', titleFontSize: 12, titleColor: '1E2761', showLegend: false, ...chartText,
  });
  text(s, 'Known gaps: FR-25 does not notify alerts raised by an action; FR-29 skips sync rows past 5,000 in one run. 13 of 13 agreed NFRs met (NFR deck).', { x: 0.6, y: 5.9, w: 4.3, h: 0.9, fontSize: 10.5, color: MUTED });
  d.table(s, ['#', 'Business rule', 'Summary'], [
    ['1', 'Status priority', 'Out of stock → Low → Overstock → Healthy; the first match wins'],
    ['2', 'One alert per item', 'A changed problem closes the old alert and opens a new one; a cleared one resolves itself'],
    ['3', 'Cooldown', 'After a person resolves an alert, the same problem isn\'t raised again for 24 h'],
    ['4', 'Money', 'INR at cost price, in Indian format (₹1,23,456 / ₹5.30 Cr)'],
    ['5', 'Transfers before purchases', 'Donors keep their reorder point + 14 days of sales; overstocked donors first; packs of 5'],
    ['6', 'Purchase-order draft', 'Suggested reorder quantity minus what a transfer already covers'],
    ['7', 'Import', 'Any error blocks the whole file'],
    ['8', 'Backorders', 'Oldest open order first; fulfilling writes an Outbound movement (BO-<id>)'],
    ['9', 'Sync rows', 'A bad row is rejected with the reason and never stops the others'],
    ['10', 'Suggested levels', 'Reorder point = lead-time demand + 1.65 × σ × √lead time; max = reorder point + 14 days'],
  ], { x: 5.2, w: 7.53, colW: [0.45, 2.1, 4.98], fontSize: 10, rowH: 0.47 });

  s = content('KPIs', 'PRD §8 · KPIs', 'Formulas and data sources are in SRS §5. Every threshold is a proposal until Finance and Operations confirm it; that sign-off is UAT criterion 6.');
  d.stats(s, [
    { value: '₹5.30 Cr', label: 'total stock value (₹5,29,56,461)', color: H.dk2 },
    { value: '5.3%', label: 'stockout rate (120 ÷ 2,253 positions)', color: 'C0453B' },
    { value: '17.1×', label: 'inventory turnover a year', color: T },
    { value: '19.9 days', label: 'days of inventory (DIO)', color: '2E9E6B' },
  ], { y: 1.6, h: 1.3, valueSize: 28 });
  d.table(s, ['KPI', 'Formula (short)', 'Demo value', 'Proposed threshold'], [
    ['Low-stock items', '0 < available ≤ reorder point', '279', 'High if available ≤ ½ the reorder point, else Medium'],
    ['Out-of-stock items', 'Available = 0', '120', 'Always High'],
    ['Overstock items', 'On hand > max stock', '281', 'Medium if above 1.5 × max stock, else Low'],
    ['Stockout rate', 'Out-of-stock positions ÷ stocked positions', '5.3%', 'Investigate if above 3%'],
    ['Inventory turnover', 'Cost of goods sold (30 days) ÷ average stock value, annualised', '17.1× a year', 'Investigate if below 8× a year'],
    ['Days of inventory', 'Stock value ÷ average daily cost of goods sold (30 days)', '19.9 days', 'Investigate if above 45 days'],
    ['Value in slow stock', 'Items with over 90 days of cover or no sales in 30 days', '₹73,26,131 (13.8%)', 'Review the top slow movers'],
    ['Inventory Accuracy', 'Items where counted = system ÷ items counted', 'Not built: no counts', 'Target ≥ 98%'],
  ], { y: 3.1, colW: [2.2, 4.5, 2.1, 3.33], fontSize: 10.5, rowH: 0.37, statusCols: [2] });
  d.callout(s, 'All thresholds are proposals for Finance and Operations to confirm.', { y: 6.5, h: 0.38, size: 11.5, color: 'D98A2B' });

  // ---------- Experience and releases ----------
  d.section('Experience and releases');
  s = content('User experience', 'PRD §9 · USER EXPERIENCE', 'The Home page as the Planner sees it, captured on 17 Dec 2026. Release 1.5.0 adds a seventh KPI card (stockout rate), Backorders in the Act group and Data sync in the Admin group. Screen-by-screen layouts and states are in the UI spec (deliverable 04).');
  await d.shot(s, 'dashboard.png', 0.64, 1.64, 7.0, 4.75, 'Home page of the dashboard: KPI cards, Needs action today and charts');
  text(s, 'Home, captured 17 Dec 2026. Release 1.5.0 adds the stockout-rate card, Backorders and Data sync.', { x: 0.64, y: 6.5, w: 7.0, h: 0.3, fontSize: 10, italic: true, color: MUTED });
  d.card(s, 7.95, 1.6, 4.78, 5.05, { name: 'Experience principles card' });
  await d.iconCircle(s, 'FaDesktop', 8.2, 1.82, 0.5, T, 'FFFFFF', 'Experience');
  text(s, 'How it works for users', { x: 8.85, y: 1.86, w: 3.7, h: 0.45, fontSize: 15, bold: true, color: H.dk2, fontFace: 'Century Schoolbook' });
  const ux = [
    'Menu in three groups: Overview, Act, and Admin (Planner and Ops Head only)',
    'Top bar: data freshness, search, location and region filters, user menu',
    'Filters live in the URL, so a view can be bookmarked or shared',
    'Calm, data-first design; colour always comes with an icon and a label',
    'Money in Indian format: ₹1,23,456 / ₹5.30 Cr',
    'Loading, empty and error states; an amber banner when synced data is out of date',
    'On phones the menu becomes a drawer (checked at 375 px)',
  ];
  text(s, ux.map((t, i) => ({ text: t, options: { bullet: { indent: 14 }, breakLine: i < ux.length - 1 } })), { x: 8.2, y: 2.5, w: 4.35, h: 4.0, fontSize: 12, color: H.dk1, paraSpaceAfter: 6 });

  s = content('Releases and roadmap', 'PRD §10 · RELEASES AND ROADMAP', 'Six releases in ten days, then a proposed roadmap in priority order (from the final report §8). The roadmap is not committed.');
  const rel = [
    ['1.0.0', '9 Dec', 'First complete MVP'],
    ['1.1.0', '11 Dec', '120 products; a smarter AI assistant'],
    ['1.2.0', '13 Dec', 'OpenAPI spec, test report, decision log'],
    ['1.3.0', '15 Dec', '18 locations, 180 products'],
    ['1.4.0', '15 Dec', 'From seeing problems to acting on them'],
    ['1.5.0', '18 Dec', 'Phase 2: live data, forecast, production setup'],
  ];
  const tx0 = 1.6, tstep = 2.02, ty = 2.2;
  s.addShape(d.S.LINE, { x: tx0, y: ty + 0.13, w: tstep * 5, h: 0, line: { color: 'B8C3DD', width: 2 }, objectName: 'Timeline' });
  rel.forEach(([v, date, theme], i) => {
    const cx = tx0 + i * tstep;
    const last = i === rel.length - 1;
    s.addShape(d.S.OVAL, { x: cx - 0.13, y: ty, w: 0.26, h: 0.26, fill: { color: last ? '2E9E6B' : T }, line: { color: 'FFFFFF', width: 1.5 }, objectName: `Release ${v}` });
    text(s, v, { x: cx - 0.95, y: 1.62, w: 1.9, h: 0.42, fontSize: 17, bold: true, align: 'center', color: last ? '2E9E6B' : H.dk2, fontFace: 'Century Schoolbook' });
    text(s, date, { x: cx - 0.95, y: 2.52, w: 1.9, h: 0.26, fontSize: 10.5, align: 'center', color: MUTED, bold: true });
    text(s, theme, { x: cx - 0.95, y: 2.8, w: 1.9, h: 0.62, fontSize: 10.5, align: 'center', color: H.dk1 });
  });
  d.table(s, ['Priority', 'Roadmap item (proposed)', 'Value', 'Effort'], [
    ['1', 'Connect the real ERP / WMS: test the sync, confirm the row format and names, reconcile', 'Real, current data', 'M'],
    ['2', 'Go live: server and domain, Docker Compose, a tested restore, an uptime monitor', 'Real users', 'M'],
    ['3', 'Finance sign-off of the KPI formulas; live Claude (API key)', 'Trusted KPIs; better AI wording', 'S'],
    ['4', 'Supplier lead times in the forecast; yearly seasonality', 'Better suggested levels', 'S–M'],
    ['5', 'Inventory Accuracy (physical counts); real customer orders as backorders', 'Complete KPI set', 'M'],
    ['6', 'Send purchase orders to suppliers or the ERP; SMS or WhatsApp alerts', 'Less manual work', 'M'],
    ['7', 'AI: the LLM picks the intent; it remembers more than the previous question', 'Better understanding', 'M'],
  ], { y: 3.7, colW: [0.95, 7.3, 2.88, 1.0], fontSize: 10.5, rowH: 0.375 });

  // ---------- Risks and release ----------
  d.section('Risks and release');
  s = content('Open risks and dependencies', 'PRD §11-12 · RISKS', 'The open risks from the risk log (deliverable 05), which also holds the mitigated and closed ones. Most of them wait on people outside the project.');
  d.table(s, ['ID', 'Risk', 'Mitigation so far', 'Status'], [
    ['R-01', 'No access to real ERP / WMS data', 'Sync built; tested with a simulated feed and a fake HTTP endpoint', 'Open'],
    ['R-02', 'The real feed doesn\'t match (SKU codes, units, location names)', 'Every row is checked; bad rows are kept with the reason. A mapping table may be needed', 'Open'],
    ['R-03', 'KPI definitions disputed', 'KPI Dictionary with formulas and worked examples', 'Open'],
    ['R-12', 'The demo fails on presentation day', 'Present from the laptop; rehearse; screenshots as a backup', 'Open'],
    ['R-13', 'Only one person knows the system', 'README, architecture, API, runbook and user manual; a handover session', 'Mitigating'],
    ['R-16', 'Alert notifications not delivered', 'Failures stored, never stop the alert job; in-app outbox; a test button', 'Open: needs SMTP or a webhook'],
    ['R-18', 'The forecast uses fixed lead times', 'Nothing changes until a Planner presses Apply; every Apply is audited', 'Open'],
  ], { colW: [0.8, 3.9, 5.13, 2.3], fontSize: 10.5, rowH: 0.47, statusCols: [3] });
  d.callout(s, 'Dependencies: the ERP owner (feed, test environment) · IT (server, domain, ports 80 and 443) · Finance and Operations (KPI sign-off) · Operations (SMTP or webhook) · the sponsor (API key, budget) · Purchasing (lead times).', { y: 5.65, h: 0.95, size: 12.5 });

  s = content('Release criteria and open questions', 'PRD §13-14 · RELEASE', 'Five of the eight UAT sign-off criteria are met; the other three wait on the UAT session, Finance and the real ERP. The open questions need decisions from people outside the project.');
  d.table(s, ['#', 'UAT sign-off criterion', 'Status'], [
    ['1', 'All automated tests pass', 'Met: 368 / 368'],
    ['2', '0 open P0 and P1 bugs', 'Met'],
    ['3', 'Reconciliation within the variance rules', 'Met: 29 / 29'],
    ['4', 'Each role completes its key tasks unaided', 'Pending: UAT session'],
    ['5', 'Accessibility: 0 axe violations', 'Met'],
    ['6', 'KPI formulas signed off by Finance', 'Pending'],
    ['7', 'Data sync checked against the real ERP', 'Pending (R-01)'],
    ['8', 'Production stack run, with a backup restore', 'Met: test machine, 18 Dec'],
  ], { w: 6.6, colW: [0.45, 3.85, 2.3], fontSize: 10.5, rowH: 0.52, statusCols: [2] });
  d.card(s, 7.45, 1.6, 5.28, 5.15, { name: 'Open questions card' });
  await d.iconCircle(s, 'FaQuestionCircle', 7.7, 1.82, 0.5, T, 'FFFFFF', 'Open questions');
  text(s, 'Open questions', { x: 8.35, y: 1.86, w: 4.2, h: 0.45, fontSize: 15, bold: true, color: H.dk2, fontFace: 'Century Schoolbook' });
  const qs = [
    'Are the KPI formulas and thresholds right? (Finance, Operations)',
    'Which ERP feed, row format and test environment? (ERP owner)',
    'Which server and domain, and who runs them? (IT, sponsor)',
    'Email or chat webhook for alerts, and who gets them? (Operations)',
    'Switch on live Claude? Budget and reviewer (sponsor, product owner)',
    'Where do supplier lead times come from? (Purchasing)',
    'When is UAT, and who attends for each role? (product owner)',
    'How are real accounts created and removed at go-live? (IT, product owner)',
  ];
  text(s, qs.map((t, i) => ({ text: t, options: { bullet: { type: 'number' }, breakLine: i < qs.length - 1 } })), { x: 7.7, y: 2.45, w: 4.85, h: 4.2, fontSize: 11.5, color: H.dk1, paraSpaceAfter: 5 });

  await d.signoff({
    statement: 'Approving this PRD confirms the problem, the users, the goals and the scope of release 1.5.0, and the open items still to resolve. Finance signs off the KPI formulas.',
    rows: [['[Manager Name]', 'Sponsor'], ['Meera', 'Product owner'], ['Harish', 'Mentor'], ['[Name]', 'Finance (KPI formulas)'], ['Sandeep Godugu', 'Author']],
    notes: 'The same sign-off table is in §16 of the PRD.',
  });

  return d.saveDeck();
};
