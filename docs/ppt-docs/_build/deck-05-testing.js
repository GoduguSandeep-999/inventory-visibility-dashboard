// SDLC phase 5: Testing. Source: deliverables 06 (QA test plan, reconciliation, bug report); live test run 17 Dec 2026.
const { createDeck, H, MUTED, THEME } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 5, docId: 'IVD-SDLC-05', docTitle: 'Test Summary and QA Report' });
  const { content, text, pres } = d;
  const T = d.P.color;
  const chartText = { catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', dataLabelFontFace: '+mn-lt', titleFontFace: '+mn-lt', legendFontFace: '+mn-lt' };

  await d.titleSlide({
    title: 'Test Summary and QA Report',
    subtitle: 'Test strategy, test cases, role-based access tests, data reconciliation, defects and acceptance status',
    notes: 'The testing phase proves the system meets the requirements. Headline: 316 of 316 automated tests pass, 29 of 29 reconciliation checks show zero variance, and there are no open P0 or P1 bugs.',
  });

  await d.docControl({
    purpose: 'Show how the system was tested, what was found and fixed, and whether it meets the acceptance criteria, so that the business can decide to accept the release.',
    audience: 'QA lead, business owner, mentor, sponsor',
    sources: ['06 QA Test Plan, Reconciliation and Bug Report', 'npm test run on 17 Dec 2026', 'Reconciliation SQL run on 17 Dec 2026'],
    related: ['IVD-SDLC-02 Requirements (acceptance criteria)', 'IVD-SDLC-06 Deployment Plan'],
  });

  d.section('Summary');
  let s = content('Test results at a glance', null, 'Tests re-run and data figures checked on 17 Dec 2026 (v1.4 data). Security first: every role restriction has a test that tries to break it (403 / 404 expected). Numbers proven: dashboard values match independent SQL written separately from the app.');
  d.stats(s, [
    { value: '316 / 316', label: 'automated tests pass (222 server, 94 client)', color: '2E9E6B' },
    { value: '29 / 29', label: 'reconciliation checks at 0% variance', color: '2E9E6B' },
    { value: '0', label: 'accessibility violations (axe, WCAG 2.2 AA)', color: '2E9E6B' },
    { value: '0', label: 'open P0 / P1 bugs (11 logged, 10 fixed)', color: H.dk2 },
  ], { h: 1.55, valueSize: 32 });
  // Tests per file, 17 Dec 2026 run: 19 server files (222 tests) and 17 client files (94 tests), one chart each.
  const testChart = (labels, values, color, x, w, title) => s.addChart(pres.charts.BAR, [{ name: 'Tests', labels, values }], {
    x, y: 3.4, w, h: 3.45, barDir: 'col', barGapWidthPct: 40, chartColors: [color], showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 8, dataLabelColor: '1A1F3C',
    catAxisLabelColor: MUTED, catAxisLabelFontSize: 8, catAxisLabelRotate: 270, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    showTitle: true, title, titleFontSize: 12, titleColor: '1E2761', showLegend: false, ...chartText,
  });
  testChart(
    ['AI unit', 'OpenAPI', 'calcs', 'stock rules', 'AI API', 'inventory', 'auth', 'alerts', 'import', 'transfers', 'dashboard', 'seed data', 'products', 'analytics', 'app', 'notify', 'POs', 'audit', 'status'],
    [29, 23, 20, 20, 17, 16, 15, 10, 10, 10, 9, 8, 7, 6, 5, 5, 5, 4, 3],
    '1E2761', 0.6, 6.55, 'Server tests by file (222 in 19 files)');
  testChart(
    ['home pg', 'layout', 'components', 'transfers pg', 'a11y', 'alerts pg', 'AI page', 'login', 'URL params', 'auth', 'format', 'import pg', 'activity', 'POs pg', 'inventory pg', 'notify pg', 'reports'],
    [9, 9, 8, 8, 7, 7, 7, 6, 6, 5, 5, 5, 3, 3, 2, 2, 2],
    T, 7.35, 5.38, 'Client tests by file (94 in 17 files)');

  d.section('Strategy');
  s = content('Test strategy: levels, tools and coverage', null, 'API tests run against a separate test database that is rebuilt before every run, never the development database.');
  d.table(s, ['Level', 'Tool', 'What it covers', 'How it runs'], [
    ['Unit', 'Vitest', 'Stock rules, KPI maths, alert planning, AI interpretation, formatting', 'npm test'],
    ['API / integration', 'Vitest + Supertest', 'Every endpoint, role rules, validation, errors', 'npm test'],
    ['UI component', 'Vitest + Testing Library', 'Pages, components, login, alerts actions, AI chat', 'npm test'],
    ['Accessibility', 'axe-core', 'WCAG 2.2 AA on every page and interaction state', 'npm test + browser'],
    ['Manual / exploratory', 'Browser at 4 widths', 'Layout, responsiveness, end-to-end flows per role', 'By hand'],
    ['Data reconciliation', 'SQL vs API', 'Dashboard numbers equal the source data', 'Scripted queries'],
    ['Fresh-machine test', 'Clean copy', 'install, seed, test, build, run from scratch', 'By hand'],
  ], { colW: [2.4, 2.4, 5.5, 1.83], rowH: 0.52, fontSize: 12.5 });
  d.callout(s, 'Test data: the deterministic seed (18 locations, 180 products, 2,253 items, 214,034 movements), so every run sees exactly the same numbers.', { y: 6.2, h: 0.55 });

  d.section('Test cases');
  s = content('Functional test cases (37 cases, all pass)', null, 'TC-01 to TC-29 and TC-40 to TC-47. Selected cases shown here and on the next slide (v1.4 features); the full table with preconditions and steps is in deliverable 06.');
  d.table(s, ['ID', 'Scenario', 'Expected result', 'Result'], [
    ['TC-01', 'Successful login', 'Home opens with a welcome message; session in an httpOnly cookie', 'Pass'],
    ['TC-03', 'Wrong password', 'Same generic message for wrong password and unknown email', 'Pass'],
    ['TC-04', 'Expired or forged token', '401; app returns to login with "session expired"', 'Pass'],
    ['TC-05', 'Home KPIs', '6 cards with change vs 30 days; counts equal inventory filters', 'Pass'],
    ['TC-09', 'Filters, sort and paging', 'Only Low items, sorted, correct totals per page', 'Pass'],
    ['TC-10', 'CSV export', 'Grocery filter gives header + 386 rows; opens in Excel', 'Pass'],
    ['TC-11', 'Product drill-down', 'Sugar 1kg: 14 of 18 locations; days of cover 19.1 (0 at Lucknow Amausi Warehouse)', 'Pass'],
    ['TC-14', 'Resolve alert', 'Resolved; resolving again returns 409', 'Pass'],
    ['TC-15', 'Resolved alert not re-raised', 'No new alert for 24 h unless the problem gets worse', 'Pass'],
    ['TC-17', 'AI question grounded', 'Every item named is in the data shown', 'Pass'],
    ['TC-19', 'AI service failure', 'Offline assistant answers; notice explains the fallback', 'Pass'],
    ['TC-21', 'Accessibility', '0 axe violations on every page and state', 'Pass'],
  ], { colW: [0.9, 3.3, 6.73, 1.2], rowH: 0.42, fontSize: 12, statusCols: [3] });

  s = content('Functional test cases: v1.4 features (all pass)', null, 'Cases added for v1.4. Also passing: TC-22 logo returns Home from every layout, TC-44 one alert digest per sync with failures recorded. Full steps in deliverable 06.');
  d.table(s, ['ID', 'Scenario', 'Expected result', 'Result'], [
    ['TC-23', 'Menu groups by role', 'Planner: Overview, Act, Admin; Manager: no Admin group, no region filter', 'Pass'],
    ['TC-24', 'Needs action today', 'Suggested transfers, reorders and high-severity alerts on Home', 'Pass'],
    ['TC-25', 'Region filter', 'Region West: inventory, KPIs, trends, transfers, POs, analytics show West only', 'Pass'],
    ['TC-26', 'Excel export', '.xlsx of the filtered view; activity log row', 'Pass'],
    ['TC-27', 'Transfer suggestions', 'Out of stock first; quantity capped by max, multiple of 5; reason shown', 'Pass'],
    ['TC-28', 'Approve transfer (Sugar 1kg)', '535 units Mumbai Central Warehouse to Lucknow Amausi Warehouse: two TRF- movements; stock, alerts, log update', 'Pass'],
    ['TC-29', 'Purchase-order draft', 'Minus transfer cover, by supplier (Sugar 1kg at Lucknow: 520, not 1,055); Excel and CSV', 'Pass'],
    ['TC-40', 'Reports print', 'One-page report for the current scope; Print / Save as PDF', 'Pass'],
    ['TC-41', 'Import preview with errors', 'Each bad row marked with a message; no Apply; nothing saved', 'Pass'],
    ['TC-42', 'Import apply', 'Stock updated; IMP- adjustment per changed row; alerts re-synced; logged', 'Pass'],
    ['TC-43', 'Notifications', 'Channel status without secrets; with no SMTP / webhook the test goes to the outbox', 'Pass'],
    ['TC-45', 'Activity log', 'One readable row per action (who, when, what); filter by action', 'Pass'],
    ['TC-46', 'Logout (cookie session)', 'POST /auth/logout clears the cookie; next request goes to login', 'Pass'],
    ['TC-47', 'Data freshness', '"Data updated N min ago", amber when older than 24 h', 'Pass'],
  ], { colW: [0.9, 3.0, 7.03, 1.2], rowH: 0.35, fontSize: 11, statusCols: [3] });

  s = content('Role-based access tests (13 cases, all pass)', null, 'These protect the most serious risk: a Store Manager seeing another store\'s data. TC-60 and TC-61 were added for the v1.4 features.');
  d.table(s, ['ID', 'Role', 'Attempt', 'Expected', 'Result'], [
    ['TC-30', 'Manager', 'Open inventory', 'Only own location (150 of 2,253 items)', 'Pass'],
    ['TC-31', 'Manager', 'Request ?locationId=1 (another location)', '403 FORBIDDEN', 'Pass'],
    ['TC-32', 'Manager', 'Export CSV and Excel', 'Only own location rows (150)', 'Pass'],
    ['TC-33', 'Manager', 'Dashboard and trends', 'Own store figures only', 'Pass'],
    ['TC-34', 'Manager', 'Product page', 'Own location stock only; 404 if not stocked there', 'Pass'],
    ['TC-35', 'Manager', 'Resolve an alert', '403; button not shown in the UI', 'Pass'],
    ['TC-36', 'Manager', "Acknowledge another store's alert", '404 (existence not revealed)', 'Pass'],
    ['TC-37', 'Manager', 'Ask the AI about another city', 'Answer uses own store data only', 'Pass'],
    ['TC-38', 'Planner / OpsHead', 'Inventory, resolve, approve, import', 'All 2,253 items; can resolve, approve transfers, import', 'Pass'],
    ['TC-39', 'No token or cookie', 'Call any endpoint except login and logout', '401', 'Pass'],
    ['TC-60', 'Manager', 'Approve transfer, import, notifications, activity log', '403; Admin menu hidden; own-store suggestions only, no Approve', 'Pass'],
    ['TC-61', 'Manager', 'PO draft, ageing, regions for another store', 'Own store only; another store returns 403', 'Pass'],
    ['TC-65', 'All 18 managers', 'Sign in as each location\'s manager', 'Each sees exactly their own location\'s stock', 'Pass'],
  ], { colW: [0.9, 1.9, 3.9, 4.23, 1.2], rowH: 0.37, fontSize: 11, statusCols: [4] });

  s = content('Edge cases and negative tests', null, 'Data-quality and boundary cases requested for this project.');
  d.table(s, ['ID', 'Case', 'Expected behaviour', 'Result'], [
    ['TC-50', 'Negative stock adjustments', 'On hand never below 0 (1,748 negative adjustments, 0 negative balances)', 'Pass'],
    ['TC-51', 'Zero-quantity SKUs', 'Out of stock; cover 0 or "No recent sales" (120 items)', 'Pass'],
    ['TC-52', 'Reserved >= on hand', 'Treated as Out of stock', 'Pass'],
    ['TC-53', 'Boundary values', 'Reorder point = Low; max = Healthy; max + 1 = Overstock', 'Pass'],
    ['TC-54', 'Duplicate records', 'Database refuses a second product + location row', 'Pass'],
    ['TC-55', 'Null supplier dates', 'Not applicable: no supplier date fields; supplier is required', 'N/A'],
    ['TC-56', 'Stale sync job', 'Failure logged and retried; stale-data banner is Phase 2', 'Partial'],
    ['TC-57', 'Invalid input', 'status=Banana, page=0, pageSize=1000, bad JSON: 400', 'Pass'],
    ['TC-58', 'Transfers balance', '4,390 transfers, 0 unbalanced (including transfers approved in the app)', 'Pass'],
    ['TC-59', 'CSV formula injection', 'Text starting = + - @ is neutralised', 'Pass'],
    ['TC-62', 'Transfer too large or same location', '400 VALIDATION_ERROR; nothing saved', 'Pass'],
    ['TC-63', 'Bad import file', 'Missing columns, wrong type or over 2 MB refused; any error row blocks Apply', 'Pass'],
    ['TC-64', 'Notification channel down', 'Stored as Failed with the error; the alert job carries on; webhook URL never shown', 'Pass'],
  ], { colW: [0.9, 3.0, 7.03, 1.2], rowH: 0.37, fontSize: 11.5, statusCols: [3] });

  d.section('Reconciliation');
  s = content('Reconciliation: dashboard vs independent SQL', null, 'Status rules were re-written in SQL, so a bug in the app logic would show as a variance. Money tolerance: 1 rupee per row and 0.01% of total; counts and units: 0.');
  d.table(s, ['#', 'Check', 'Dashboard', 'SQL', 'Variance'], [
    ['1', 'Total stock value', 'Rs 5,29,56,461', 'Rs 5,29,56,461', '0'],
    ['2', 'SKUs in stock', '180', '180', '0'],
    ['3-6', 'Low / Out of stock / Overstock / Healthy', '279 / 120 / 281 / 1,573', '279 / 120 / 281 / 1,573', '0'],
    ['7', 'Bengaluru stock value (Manager view)', 'Rs 33,27,551', 'Rs 33,27,551', '0'],
    ['8-10', 'Open / Acknowledged / Resolved alerts', '468 / 212 / 30', '468 / 212 / 30', '0'],
    ['11', 'Almonds 500g units, all locations', '1,239', '1,239', '0'],
    ['12-29', 'Value and units for each of 18 locations', 'match', 'match', '0'],
  ], { w: 7.4, colW: [0.7, 2.75, 1.6, 1.6, 0.75], rowH: 0.55, fontSize: 11.5 });
  // Top 10 of 18 locations by value (Rs lakh, from the 17 Dec 2026 reconciliation re-run on v1.4 data); all 18 match (rows 12-29).
  const reconLabels = ['Mumbai WH', 'Hyderabad WH', 'Delhi WH', 'Ahmedabad WH', 'Lucknow WH', 'Bengaluru', 'Pune', 'Chennai', 'Jaipur', 'Kolkata'];
  const reconValues = [82.29, 72.57, 71.41, 55.35, 49.51, 33.28, 23.03, 19.86, 15.27, 14.92];
  s.addChart(pres.charts.BAR, [
    { name: 'Dashboard', labels: reconLabels, values: reconValues },
    { name: 'SQL', labels: reconLabels, values: reconValues },
  ], {
    x: 8.2, y: 1.9, w: 4.53, h: 4.25, barDir: 'bar', barGapWidthPct: 45, chartColors: ['1E2761', T],
    catAxisLabelColor: MUTED, catAxisLabelFontSize: 9, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    showValue: true, dataLabelFontSize: 7.5, dataLabelColor: '1A1F3C', dataLabelFormatCode: '0.0',
    showLegend: true, legendPos: 'b', legendFontSize: 10, showTitle: true, title: 'Stock value by location, top 10 of 18 (Rs lakh)', titleFontSize: 12, titleColor: '1E2761', catAxisOrientation: 'maxMin', ...chartText,
  });
  d.callout(s, 'Integrity: 0 duplicate rows · 0 negative or over-reserved quantities · 4,390 / 4,390 transfers balanced. Conclusion: 29 / 29 checks reconcile with 0 variance (re-run on v1.4 data).', { y: 6.2, h: 0.6, color: '2E9E6B' });

  d.section('Defects');
  s = content('Defect summary', null, 'Bugs found during development and testing. Severity: P0 critical, P1 high, P2 medium, P3 low.');
  d.table(s, ['ID', 'Summary', 'Sev.', 'Status'], [
    ['BUG-05', 'Resolved alerts re-appeared within 5 minutes', 'P1', 'Fixed'],
    ['BUG-10', 'Sign-in failed for seeded emails with capital letters', 'P1', 'Fixed'],
    ['BUG-01', 'API started on the wrong port when PORT was set', 'P2', 'Fixed'],
    ['BUG-02', 'Login page scrolled sideways on narrow screens', 'P2', 'Fixed'],
    ['BUG-03', 'Blank area below the dashboard', 'P2', 'Fixed'],
    ['BUG-06', 'Off-topic AI question answered as a stock question', 'P2', 'Fixed'],
    ['BUG-07', 'Crash on malformed session data', 'P2', 'Fixed'],
    ['BUG-08', 'Button names did not match visible text', 'P2', 'Fixed'],
    ['BUG-04', 'Category labels overlapped on a chart', 'P3', 'Fixed'],
    ['BUG-09', 'KPI labels broke heading order', 'P3', 'Fixed'],
    ['BUG-11', 'Phone cannot reach the app on public Wi-Fi (environment)', 'P3', 'Open'],
  ], { w: 7.6, colW: [1.0, 4.9, 0.7, 1.0], rowH: 0.43, fontSize: 11.5, statusCols: [3] });
  s.addChart(pres.charts.DOUGHNUT, [{ name: 'Bugs', labels: ['P1 high', 'P2 medium', 'P3 low'], values: [2, 6, 3] }], {
    x: 8.5, y: 1.6, w: 4.2, h: 3.4, holeSize: 55, chartColors: ['C0453B', 'C9801F', '6B7A99'],
    showPercent: false, showValue: true, dataLabelColor: 'FFFFFF', dataLabelFontSize: 12, dataLabelFontBold: true,
    showLegend: true, legendPos: 'b', legendFontSize: 11, showTitle: true, title: '11 bugs by severity', titleFontSize: 12, titleColor: '1E2761', ...chartText,
  });
  d.callout(s, 'No P0 bugs were found. Both P1 bugs were fixed and covered by new tests. The one open item is a network setting, not a code defect.', { x: 8.5, y: 5.2, w: 4.23, h: 1.4, size: 12 });

  d.section('Acceptance');
  s = content('UAT exit criteria and readiness', null, 'Two items need business action before final acceptance.');
  d.table(s, ['#', 'Criterion', 'Evidence', 'Status'], [
    ['1', 'All automated tests pass', 'npm test: 316 / 316', 'Met'],
    ['2', '0 open P0 and P1 bugs', 'Defect log above', 'Met'],
    ['3', 'Reconciliation within variance rules', '29 / 29 at 0 variance', 'Met'],
    ['4', 'Accessibility: 0 axe violations', 'a11y.test.tsx + browser audit', 'Met'],
    ['5', 'Each role completes key tasks unaided in UAT', 'UAT session with planner, manager, ops head', 'Pending'],
    ['6', 'KPI formulas signed off by Finance', 'KPI dictionary review (IVD-SDLC-02)', 'Pending'],
  ], { colW: [0.6, 4.6, 5.33, 1.6], rowH: 0.6, fontSize: 13, statusCols: [3] });
  d.callout(s, 'Recommendation: accept for deployment to a demo / pilot environment now; complete UAT and the Finance KPI review before real users rely on the numbers.', { y: 5.95, h: 0.75, size: 13.5, color: H.dk2 });

  await d.criteria({
    entry: [
      'Implementation complete and reviewed (IVD-SDLC-04)',
      'Acceptance criteria written for every story',
      'Deterministic test data available (npm run seed)',
      'Separate test database configured',
    ],
    exit: [
      '100% of automated tests pass',
      'Reconciliation at 0 variance',
      'No open P0 / P1 defects',
      'Accessibility audit clean',
      'Test summary reviewed by QA and business owner',
    ],
  });

  await d.signoff({
    statement: 'By accepting, reviewers confirm the test evidence is sufficient and the release may proceed to deployment, subject to the two pending UAT items.',
    rows: [['[Name]', 'QA / engineering lead'], ['[Name]', 'Business owner'], ['[Mentor name]', 'Technical mentor'], ['Sandeep Godugu', 'Tester and author']],
  });

  return d.save('05-Testing-Test-Summary-Report.pptx');
};
