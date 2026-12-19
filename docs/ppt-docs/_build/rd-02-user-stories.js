// Required Docs deck 2: User Stories and Acceptance Criteria (docs/Required Docs/02-User-Stories.md).
const { rdDeck, H, MUTED } = require('./rd-common');

const R10 = '1E2761', R15 = '2E9E6B';

module.exports = async function build() {
  const d = rdDeck(2);
  const { content, text, pres, chartText } = d;
  const T = d.P.color; // release 1.4 colour too

  await d.titleSlide({
    title: 'User Stories and Acceptance Criteria',
    subtitle: 'What each role needs from the dashboard, how we know it works, and what comes next',
    notes: 'The 31 stories, their acceptance criteria and their tests are the same as in deliverable 02a. This document adds each story\'s main role and release, a story map, the NFRs a story checks, a backlog and a Definition of Ready and of Done.',
  });

  await d.docControl({
    purpose: 'Says what each user needs and how we know it works, as user stories with testable acceptance criteria. Arranged for planning and review: a story map, each story\'s release, and a backlog.',
    audience: 'Product owner, mentor, Operations, the delivery team and testers',
    sources: ['User stories, deliverable 02a (same IDs, criteria and tests)', 'SRS, risk log, QA test plan, final report, CHANGELOG'],
    related: ['This pack: 01 PRD, 03 HLD, 04 LLD, 05 NFR', 'Test names in server/tests and client/src'],
    notes: 'When a story changes, update both this document and deliverable 02a.',
  });

  await d.packSlide();

  // ---------- Reading the stories ----------
  d.section('Reading the stories');
  let s = content('Anatomy of a story', 'STORIES §1 · HOW TO READ A STORY', 'US-22 shows every part of a story. A story is done only when every criterion passes and the Definition of Done is met.');
  d.card(s, 0.6, 1.6, 7.5, 5.15, { name: 'Example story card' });
  s.addShape(d.S.ROUNDED_RECTANGLE, { x: 0.85, y: 1.82, w: 0.95, h: 0.42, rectRadius: 0.08, fill: { color: T }, line: { type: 'none' }, objectName: 'Story ID' });
  text(s, 'US-22', { x: 0.85, y: 1.82, w: 0.95, h: 0.42, fontSize: 13, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
  text(s, 'Move stock from surplus to shortage before buying', { x: 1.95, y: 1.8, w: 6.0, h: 0.46, fontSize: 15, bold: true, color: H.dk2, valign: 'middle', fontFace: 'Century Schoolbook' });
  text(s, [
    { text: 'As an ', options: { color: MUTED } }, { text: 'Inventory Planner', options: { bold: true } },
    { text: ', I want ', options: { color: MUTED } }, { text: 'the app to suggest moving stock from a location with too much to one that is short, and to approve it in one click', options: {} },
    { text: ', so that ', options: { color: MUTED } }, { text: 'I don\'t buy stock the business already owns.', options: {} },
  ], { x: 0.85, y: 2.38, w: 7.0, h: 0.85, fontSize: 12.5, color: H.dk1 });
  const meta = [['Role', 'Planner'], ['Priority', 'Must'], ['Release', '1.4'], ['Requirement', 'FR-21'], ['Status', 'Built']];
  meta.forEach(([k, v], i) => {
    const x = 0.85 + i * 1.4;
    s.addShape(d.S.ROUNDED_RECTANGLE, { x, y: 3.32, w: 1.3, h: 0.62, rectRadius: 0.05, fill: { color: 'F3F6FD' }, line: { color: 'DCE4F5', width: 0.75 }, objectName: `${k} field` });
    text(s, [{ text: k.toUpperCase(), options: { fontSize: 8.5, color: MUTED, bold: true, breakLine: true } }, { text: v, options: { fontSize: 12.5, bold: true, color: i === 4 ? R15 : H.dk2 } }], { x: x + 0.1, y: 3.36, w: 1.15, h: 0.56, valign: 'middle' });
  });
  text(s, 'Acceptance criteria (3 of 7)', { x: 0.85, y: 4.08, w: 7, h: 0.3, fontSize: 12, bold: true, color: H.dk2 });
  const ac = [
    'Given an item that is out of stock or low, then the Transfers page suggests one move from the best donor, with a plain-English reason.',
    'Given I am a Planner or the Ops Head, when I approve, then two Transfer movements are written, stock and alerts update, and the activity log records it, in one transaction.',
    'Worked example: Sugar 1kg is out of stock at Lucknow Amausi Warehouse; Mumbai Central Warehouse holds 554 above max. The page suggests 535 units Mumbai → Lucknow.',
  ];
  text(s, ac.map((t, i) => ({ text: t, options: { bullet: { type: 'number' }, breakLine: i < ac.length - 1 } })), { x: 0.85, y: 4.4, w: 7.05, h: 1.85, fontSize: 11, color: H.dk1, paraSpaceAfter: 4 });
  text(s, [{ text: 'Tests: ', options: { bold: true, color: H.dk2 } }, { text: '13 named tests (9 server in transfers.api.test.ts, 4 client in transfers.test.tsx)', options: { color: MUTED } }], { x: 0.85, y: 6.3, w: 7.05, h: 0.32, fontSize: 11 });
  d.card(s, 8.35, 1.6, 4.38, 5.15, { name: 'Parts of a story card' });
  await d.iconCircle(s, 'FaListOl', 8.58, 1.82, 0.5, T, 'FFFFFF', 'Parts');
  text(s, 'Parts of a story', { x: 9.22, y: 1.86, w: 3.3, h: 0.45, fontSize: 15, bold: true, color: H.dk2, fontFace: 'Century Schoolbook' });
  const parts = [
    ['Story: ', 'As a role, I want something, so that a benefit'],
    ['Priority (MoSCoW): ', 'Must for the MVP; Should if time allows; Could for Phase 2'],
    ['Release: ', 'the version that first built it (1.0, 1.4 or 1.5); later criteria are marked'],
    ['Requirements: ', 'the FR and NFR IDs in the SRS it delivers'],
    ['Acceptance criteria: ', 'numbered Given / When / Then checks'],
    ['Status: ', 'built and tested, partly built, or not built'],
    ['Tests: ', 'file › test name; checks done by hand are marked'],
  ];
  text(s, parts.map(([k, v], i) => [
    { text: k, options: { bold: true, color: H.dk2, bullet: { indent: 12 } } },
    { text: v, options: { color: H.dk1, breakLine: i < parts.length - 1 } },
  ]).flat(), { x: 8.58, y: 2.45, w: 3.95, h: 4.2, fontSize: 11.5, paraSpaceAfter: 6 });

  s = content('Who the stories are for', 'STORIES §2 · PERSONAS AND ROLES', 'One Inventory Planner, one Operations Head and one Store Manager for each of the 18 locations: 20 demo users. Their sign-ins are in the README under "Demo logins", never on the sign-in page.');
  await d.cards(s, [
    { icon: 'FaClipboardList', head: 'Inventory Planner', body: ['Keep every location in stock without over-ordering', 'Home, Inventory, Product page with the forecast, Transfers, Backorders, Purchase orders, Import stock, Data sync, Alerts, AI Insights', 'Demo user: Sandeep'] },
    { icon: 'FaStore', head: 'Store Manager', color: '1F8FA0', body: ['Know what their own location is about to run out of', 'Home (own location), Alerts (acknowledge), Transfers (to or from their location)', '18 demo users: Naruto at Bengaluru Indiranagar Store, Kakashi at Mumbai Central Warehouse …'] },
    { icon: 'FaUserTie', head: 'Operations Head', color: H.dk2, body: ['See overall health, trends and the cash tied up in stock', 'Home (KPIs, stock ageing, regions), Reports, Activity log, AI daily summary', 'Demo user: Hinata'] },
  ], { cols: 3, h: 3.55, headSize: 15, bodySize: 12.5 });
  d.callout(s, 'The server checks every rule on every request; the screens only hide what a role cannot use. resolveLocationScope keeps a Store Manager to their own location and assertMayAct keeps the actions to the Planner and the Ops Head: 403 FORBIDDEN, or 404 for a single record outside the location.', { y: 5.4, h: 1.25, size: 12.5 });

  // ---------- The stories ----------
  d.section('The stories');
  s = content('Story map', 'STORIES §3 · STORY MAP', 'Epics down the side, roles across the top. Each story sits under its main user, the "As a" role. Store Managers use most pages within their own location (US-02), so only two stories name them as the main user.');
  d.table(s, ['Epic', 'Inventory Planner', 'Store Manager', 'Operations Head', 'All roles', 'Built in'], [
    ['A. Access and security', '—', 'US-02', '—', 'US-01', '1.0'],
    ['B. Home', 'US-05', '—', 'US-03, US-04', '—', '1.0'],
    ['C. Inventory and products', 'US-06, 07, 08, 13', '—', '—', 'US-09', '1.0'],
    ['D. Alerts', 'US-10, US-12', 'US-11', '—', '—', '1.0'],
    ['E. AI Insights', 'US-15', '—', 'US-14', 'US-16', '1.0'],
    ['F. Quality for every user', '—', '—', '—', 'US-17', '1.0'],
    ['G. Phase 2', 'US-19', '—', 'US-20', '—', '1.4, 1.5'],
    ['H. Acting on problems', 'US-21, 22, 23, 24', '—', 'US-18, 25, 26, 27, 28', '—', '1.4'],
    ['I. Live data and forecasting', 'US-29, US-31', '—', '—', 'US-30', '1.5'],
    ['Backlog (not built)', 'BL-01, 02, 03, 05, 06, 08', '—', 'BL-04, 07, 09, 12, 13', 'BL-10, BL-11', '—'],
  ], { colW: [2.75, 2.3, 1.45, 2.4, 1.75, 1.48], fontSize: 11, rowH: [0.42, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4] });
  d.callout(s, 'Within each epic the stories are in ID order. The epics are those of deliverable 02a, so US-18 (PDF report) sits with the 1.4 work in epic H.', { y: 6.2, h: 0.55, size: 12 });

  s = content('31 stories, all built and tested', 'STORIES §3-4 · RELEASES AND PRIORITIES', 'Releases 1.1 to 1.3 added no stories: they doubled the catalogue and the AI question types, completed the documentation, and grew the demo data to 18 locations and 180 products. A story keeps the priority it was given when written, so several Could stories are now built.');
  d.stats(s, [{ value: '31 / 31', label: 'stories built and tested in release 1.5.0' }], { x: 0.6, y: 1.6, w: 4.0, h: 1.25, valueSize: 30 });
  text(s, [
    { text: 'Built so far, by release', options: { bold: true, color: H.dk2, breakLine: true } },
    { text: '1.0.0: 17 of 20 (US-18 to US-20 were written as Phase 2)', options: { bullet: { indent: 12 }, breakLine: true } },
    { text: '1.4.0: 26 of 28', options: { bullet: { indent: 12 }, breakLine: true } },
    { text: '1.5.0: 31 of 31', options: { bullet: { indent: 12 } } },
  ], { x: 0.6, y: 3.1, w: 4.0, h: 1.6, fontSize: 12, color: H.dk1, paraSpaceAfter: 4 });
  d.callout(s, 'US-29 is tested against a simulated feed and a fake HTTP endpoint only: the real ERP is not connected yet (R-01).', { x: 0.6, y: 5.0, w: 4.0, h: 1.1, size: 12 });
  s.addChart(pres.charts.BAR, [{ name: 'Stories', labels: ['1.0.0', '1.4.0', '1.5.0'], values: [17, 9, 5] }], {
    x: 4.85, y: 1.6, w: 4.0, h: 5.15, barDir: 'col', barGapWidthPct: 50, chartColors: [R10, T, R15],
    showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 12, dataLabelColor: '1A1F3C',
    catAxisLabelColor: MUTED, catAxisLabelFontSize: 11, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    showTitle: true, title: 'Stories first built, by release', titleFontSize: 12, titleColor: '1E2761', showLegend: false, ...chartText,
  });
  s.addChart(pres.charts.DOUGHNUT, [{ name: 'Priority', labels: ['Must', 'Should', 'Could'], values: [16, 8, 7] }], {
    x: 9.0, y: 1.6, w: 3.73, h: 5.15, holeSize: 55, chartColors: [H.dk2, T, '1F8FA0'],
    showPercent: false, showValue: true, dataLabelColor: 'FFFFFF', dataLabelFontSize: 13, dataLabelFontBold: true,
    showLegend: true, legendPos: 'b', legendFontSize: 11, showTitle: true, title: 'Stories by priority (MoSCoW)', titleFontSize: 12, titleColor: '1E2761', ...chartText,
  });

  s = content('The 31 stories', 'STORIES §4-5 · SUMMARY', 'Colour shows the release that first built each story. US-20 counts as 1.5: its region filter came in 1.4 and its custom date range in 1.5. Every story is built and tested; each one lists its tests in the document.');
  const stories = [
    ['01', 'Sign in securely', R10], ['02', 'See only the data my role allows', R10], ['03', 'See stock health at a glance', R10], ['04', 'See trends over 90 days', R10],
    ['05', 'See the items most at risk', R10], ['06', 'Find a product quickly', R10], ['07', 'Filter, sort and page through stock', R10], ['08', 'Know how long stock will last', R10],
    ['09', 'Stock status worked out the same everywhere', R10], ['10', 'Be alerted automatically', R10], ['11', 'Acknowledge an alert I am working on', R10], ['12', 'Resolve an alert without it bouncing back', R10],
    ['13', 'Export the current view to Excel', R10], ['14', 'Read a daily summary in plain English', R10], ['15', 'Ask questions in plain English', R10], ['16', 'Get an answer even if the AI fails', R10],
    ['17', 'Use it with a keyboard or screen reader', R10], ['18', 'Export a report as PDF', T], ['19', 'Track backorders', R15], ['20', 'Filter by region and custom dates', R15],
    ['21', 'Know what needs action today', T], ['22', 'Move surplus stock before buying', T], ['23', 'Draft purchase orders by supplier', T], ['24', 'Import a stock file safely', T],
    ['25', 'Hear about urgent alerts', T], ['26', 'See who did what, and when', T], ['27', 'See the cash tied up in slow stock', T], ['28', 'Compare regions', T],
    ['29', 'Get ERP / WMS movements automatically', R15], ['30', 'Know when numbers may be out of date', R15], ['31', 'Set reorder points from demand', R15],
  ];
  const cw = (12.13 - 3 * 0.12) / 4, ch = 0.52;
  stories.forEach(([id, t, col], i) => {
    const x = 0.6 + (i % 4) * (cw + 0.12), y = 1.55 + Math.floor(i / 4) * (ch + 0.08);
    s.addShape(d.S.ROUNDED_RECTANGLE, { x, y, w: cw, h: ch, rectRadius: 0.06, fill: { color: col }, line: { type: 'none' }, objectName: `US-${id} chip` });
    text(s, [{ text: `US-${id}  `, options: { bold: true, color: 'FFFFFF' } }, { text: t, options: { color: 'FFFFFF' } }], { x: x + 0.12, y, w: cw - 0.2, h: ch, fontSize: 10.5, valign: 'middle' });
  });
  [['1.0.0 · 17 stories', R10], ['1.4.0 · 9 stories', T], ['1.5.0 · 5 stories', R15]].forEach(([label, col], i) => {
    const x = 8.0 + i * 1.6;
    if (i === 0) text(s, 'First built in', { x: 6.45, y: 6.4, w: 1.5, h: 0.3, fontSize: 11, color: MUTED, valign: 'middle', align: 'right' });
    s.addShape(d.S.ROUNDED_RECTANGLE, { x, y: 6.42, w: 0.26, h: 0.26, rectRadius: 0.04, fill: { color: col }, line: { type: 'none' }, objectName: `Legend ${label}` });
    text(s, label, { x: x + 0.33, y: 6.4, w: 1.25, h: 0.3, fontSize: 10.5, color: MUTED, valign: 'middle' });
  });

  // ---------- Backlog and traceability ----------
  d.section('Backlog and traceability');
  s = content('Backlog: stories not built yet', 'STORIES §6 · BACKLOG', 'The PRD\'s out-of-scope items as user stories, plus three from the risk log and the NFR document. None is built; the criteria are drafts and the priority is for the product owner to agree. Not stories: a company server and domain, Finance sign-off of the KPIs, an API key for live Claude, and a shared AI rate limiter before running several servers.');
  d.table(s, ['ID', 'Backlog story', 'Role', 'Source', 'Roadmap'], [
    ['BL-01', 'Load stock from the real ERP / WMS', 'Planner', 'PRD §5.2; R-01, R-02, R-06', '1'],
    ['BL-02', 'Use real supplier lead times in the forecast', 'Planner', 'PRD §5.2; R-18', '4'],
    ['BL-03', 'Allow for the time of year in the forecast', 'Planner', 'PRD §5.2; D-23', '4'],
    ['BL-04', 'Measure inventory accuracy from physical counts', 'Ops Head', 'PRD §5.2; KPI dictionary', '5'],
    ['BL-05', 'Track real customer orders as backorders', 'Planner', 'PRD §5.2', '5'],
    ['BL-06', 'Send purchase orders to suppliers', 'Planner', 'PRD §5.2; FR-22', '6'],
    ['BL-07', 'Get urgent alerts by SMS or WhatsApp', 'Ops Head', 'PRD §5.2; FR-25', '6'],
    ['BL-08', 'Ask the AI in my own words, in a longer conversation', 'Planner', 'PRD §5.2; AI_FEATURE.md', '7'],
    ['BL-09', 'Tell support when the data sync fails', 'Ops Head', 'R-07; NFR-23', '—'],
    ['BL-10', 'Limit failed sign-in attempts', 'All', 'NFR-16', '—'],
    ['BL-11', 'Sign in with a company account', 'All', 'PRD §5.2; Charter §3', '—'],
    ['BL-12', 'Manage user accounts in the app', 'Ops Head', 'PRD §5.2 and §14', '—'],
    ['BL-13', 'Compare with exact past figures', 'Ops Head', 'R-05', '—'],
  ], { colW: [0.9, 5.3, 1.35, 3.38, 1.2], fontSize: 10.5, rowH: [0.4, 0.36, 0.36, 0.36, 0.36, 0.36, 0.36, 0.36, 0.36, 0.36, 0.36, 0.36, 0.36, 0.36] });

  s = content('Traceability: requirement to test', 'STORIES §7 · TRACEABILITY', 'Every functional requirement in the SRS, the stories that deliver it and the tests that check it are listed in §7 of the document. FR-33 (health check) and FR-34 (production setup) serve the people who run the system, so they have no story; DEPLOYMENT.md describes them.');
  d.flow(s, [
    { head: 'Requirement', body: ['34 FRs in the SRS', 'Plus the access matrix and the stockout-rate KPI'] },
    { head: 'Story', body: ['31 stories', 'FR-33 and FR-34 have none: they serve operations'] },
    { head: 'Criteria', body: ['Numbered Given / When / Then checks', 'Done when every one passes'] },
    { head: 'Test', body: ['Each criterion names its tests', 'Checks by hand become test cases (TC-xx)'] },
    { head: 'Release', body: ['All 31 built by 1.5.0', '13 backlog stories wait for a priority'] },
  ], { bodyH: 1.65, bodySize: 12 });
  d.stats(s, [
    { value: '34', label: 'functional requirements traced', color: H.dk2 },
    { value: '235', label: 'test references, each a real test name', color: T },
    { value: '368', label: 'automated tests (262 server, 106 client)', color: R15 },
    { value: '13', label: 'agreed NFRs traced to stories or measures', color: '1F8FA0' },
  ], { y: 4.35, h: 1.2, valueSize: 28 });
  d.callout(s, 'Known gap: US-25 criterion 1 holds for the 5-minute alert check only. An alert raised straight after an action, such as a transfer or a sync run, is not sent (NFR open item 12).', { y: 5.8, h: 0.9, size: 12.5, color: 'C9801F' });

  // ---------- Ready and done ----------
  d.section('Ready and done');
  s = content('Definition of Ready and Definition of Done', 'STORIES §8 · DoR AND DoD', 'A release is ready when the UAT sign-off criteria in deliverable 06 §5 are met, including each role completing its key tasks unaided in UAT (NFR-27, proposed).');
  await d.twoLists(s,
    { head: 'Ready: a story can start when', icon: 'FaSignInAlt', color: H.dk2, size: 14, items: [
      'It is written as As a / I want / so that, for one of the three roles',
      'Its criteria are numbered Given / When / Then checks a test can prove',
      'It names the FR or NFR it delivers; a new one goes into the SRS first',
      'It says who may see the data and who may act',
      'A new KPI formula or rule is in the SRS and sent to Finance or Operations',
      'Outside needs are named and available: an ERP test environment, an SMTP account, an API key',
      'The product owner (Meera) has agreed its priority',
    ] },
    { head: 'Done: a story is finished when', icon: 'FaFlagCheckered', color: R15, size: 13, items: [
      'Every criterion has an automated test, or a recorded check by hand',
      'npm test, npm run typecheck and npm run build pass',
      'The server enforces role and location; a test checks the refusal (403 or 404)',
      'axe finds 0 accessibility violations on each new page',
      'Input validated with Zod; errors in the standard shape',
      'Each data change writes one activity-log row; a refused change writes none',
      'OpenAPI, API.md and the example settings files are updated',
      'Reads stay within the NFR-04 response times',
      'Documents and decks updated; reseed and reconcile if the demo data changes',
      'The product owner accepts it',
    ] });

  await d.signoff({
    statement: 'Approving this document confirms the 31 stories and their acceptance criteria, and agrees the backlog stories and their priorities.',
    rows: [['Meera', 'Product owner'], ['Harish', 'Mentor'], ['[Name]', 'Operations'], ['Sandeep Godugu', 'Author']],
    notes: 'The same sign-off table is in §9 of the User Stories document.',
  });

  return d.saveDeck();
};
