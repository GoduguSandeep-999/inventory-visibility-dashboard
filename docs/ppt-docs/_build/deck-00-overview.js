// SDLC pack overview: cover deck and index for the 8 phase documents.
const { createDeck, PHASES, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 0, docId: 'IVD-SDLC-00', docTitle: 'SDLC Document Pack Overview' });
  const { content, text } = d;

  await d.titleSlide({
    title: 'SDLC Document Pack',
    subtitle: 'Eight phase documents that take the Inventory Visibility Dashboard from business problem to project closure',
    notes: 'This cover deck introduces the submission pack: one professional document per SDLC phase, all in the same format, all traceable to each other.',
  });

  d.section('The pack');
  let s = content('The project in one slide', null, 'Context for anyone opening the pack for the first time.');
  await d.cards(s, [
    { icon: 'FaExclamationTriangle', head: 'Problem', color: 'C0453B', body: 'No single, trusted view of stock across warehouses and stores: stockouts found late, overstock unnoticed, reports built by hand.' },
    { icon: 'FaDesktop', head: 'Solution', color: '3E7CD8', body: 'A secure web dashboard for 18 locations and 180 SKUs: KPIs, inventory explorer, product drill-down, automatic alerts, transfers, purchase-order drafts, backorders, a demand forecast, an ERP / WMS data sync, role-based access and a grounded GenAI assistant.' },
    { icon: 'FaCheckCircle', head: 'Result', color: '2E9E6B', body: '7 / 7 objectives met · all 28 requirements built (v1.5) · 368 / 368 tests pass · 29 / 29 reconciliation checks at 0 variance · 0 accessibility violations.' },
  ], { cols: 3, h: 2.7, bodySize: 13.5 });
  d.stats(s, [
    { value: '8', label: 'SDLC phase documents' },
    { value: '105', label: 'slides in one consistent format (whole pack)' },
    { value: '9 + 1', label: 'source deliverables + user stories', color: H.dk2 },
    { value: '1', label: 'traceable thread: FR to story to test', color: '2E9E6B' },
  ], { y: 4.6, h: 1.4, valueSize: 30 });

  s = content('SDLC phases and documents', null, 'Each document has document control, the phase content, entry and exit criteria, and an approval page.');
  const docs = [
    ['Project Charter and Project Plan', 'Problem, objectives, scope, timeline, stakeholders, risks'],
    ['Software Requirements Specification', 'Personas, FR / NFR, KPI dictionary, user stories, traceability'],
    ['System and Solution Design', 'Architecture, data model, API, security, GenAI and UI design'],
    ['Implementation Report', 'Build plan, code structure, standards, features, configuration'],
    ['Test Summary and QA Report', 'Strategy, test cases, RBAC, reconciliation, defects, UAT'],
    ['Deployment and Release Plan', 'Target architecture, environments, procedure, go-live, rollback'],
    ['Operations, Support and Handover', 'Scheduled job, monitoring, runbook, user support, backlog'],
    ['Project Closure Report', 'Objectives vs results, deliverables, impact, lessons, roadmap'],
  ];
  PHASES.forEach((ph, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 0.6 + col * 6.19, y = 1.6 + row * 1.3;
    d.card(s, x, y, 5.94, 1.12, { name: `${ph.name} document` });
    s.addShape(d.S.OVAL, { x: x + 0.2, y: y + 0.24, w: 0.64, h: 0.64, fill: { color: ph.color }, line: { type: 'none' }, objectName: `Phase ${ph.n}` });
    text(s, String(ph.n), { x: x + 0.2, y: y + 0.24, w: 0.64, h: 0.64, fontSize: 20, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', fontFace: 'Century Schoolbook' });
    text(s, [
      { text: `${ph.name.toUpperCase()}  ·  IVD-SDLC-0${ph.n}`, options: { fontSize: 9.5, bold: true, color: ph.color, charSpacing: 1, breakLine: true } },
      { text: docs[i][0], options: { fontSize: 14, bold: true, color: H.dk2, breakLine: true } },
      { text: docs[i][1], options: { fontSize: 11, color: MUTED } },
    ], { x: x + 1.0, y: y + 0.1, w: 4.8, h: 0.95, valign: 'middle', paraSpaceAfter: 1 });
  });

  s = content('How the documents connect', null, 'Every phase builds on an approved output of the one before it.');
  d.flow(s, [
    { head: 'Plan', body: 'Approved charter is the baseline' },
    { head: 'Require', body: 'Objectives become FR / NFR and stories' },
    { head: 'Design', body: 'Each FR gets a screen, endpoint or service' },
    { head: 'Build', body: 'Code follows the design and standards' },
    { head: 'Test', body: 'Acceptance criteria become tests' },
    { head: 'Deploy', body: 'Accepted build is released' },
    { head: 'Operate', body: 'Runbook keeps it healthy' },
    { head: 'Close', body: 'Results checked against the charter' },
  ], { bodyH: 1.3, bodySize: 12, headH: 0.65 });
  d.table(s, ['Thread', 'Starts in', 'Ends in'], [
    ['Objectives O1 to O7', 'Charter (01)', 'Closure: planned vs achieved (08)'],
    ['Requirements FR-01 to FR-28', 'SRS (02)', 'Traceability to tests (02, 05)'],
    ['Risks R-01 to R-14', 'Charter and risk log (01)', 'Risk closure (08)'],
    ['Phase 2 items', 'Scope (01)', 'Delivered in v1.5; what is open: backlog (07, 08)'],
  ], { y: 4.05, colW: [3.6, 3.6, 4.93], rowH: 0.52, fontSize: 12.5 });

  s = content('Where everything is', null, 'All paths are inside the project repository.');
  d.table(s, ['Folder / file', 'Contents'], [
    ['docs/ppt-docs/', 'This SDLC document pack (00 to 08) and its build scripts (_build/)'],
    ['docs/deliverables/', 'The 9 written deliverables plus 02a user stories (Markdown)'],
    ['docs/ARCHITECTURE.md, API.md, AI_FEATURE.md, DEPLOYMENT.md', 'Technical reference for maintainers; production setup (v1.5)'],
    ['docs/presentation/', 'Final presentation, project walkthrough and run guide decks'],
    ['docs/screenshots/', 'Screens of the running application'],
    ['README.md', 'Overview, setup, demo logins, tests, scripts, troubleshooting'],
  ], { colW: [4.6, 7.53], rowH: 0.6, fontSize: 13 });
  d.callout(s, 'To rebuild the pack after changing a document: node docs/ppt-docs/_build/build-all.js (see the README in docs/ppt-docs).', { y: 5.95, h: 0.65 });

  return d.save('00-SDLC-Document-Pack-Overview.pptx');
};
