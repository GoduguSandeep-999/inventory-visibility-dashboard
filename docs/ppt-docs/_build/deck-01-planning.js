// SDLC phase 1: Planning. Source: docs/deliverables/01-project-charter.md, 05 (risk log).
const { createDeck, H, MUTED } = require('./sdlc-kit');

module.exports = async function build() {
  const d = createDeck({ phase: 1, docId: 'IVD-SDLC-01', docTitle: 'Project Charter and Project Plan' });
  const { content, text } = d;

  await d.titleSlide({
    title: 'Project Charter and Project Plan',
    subtitle: 'Why we are building the Inventory Visibility Dashboard, what is in scope, and how it will be delivered in 4 weeks',
    notes: 'This is the planning-phase document. It sets the problem, objectives, scope, timeline, stakeholders and the main risks, and asks the sponsor to approve the plan.',
  });

  await d.docControl({
    purpose: 'Agree the business problem, objectives, scope, schedule and responsibilities before any build work starts, so that every later phase can be checked against an approved baseline.',
    audience: 'Sponsor, mentor, operations and planning leads, finance',
    sources: ['01 Project Charter (deliverables)', '05 Risk Log (Part C)'],
    related: ['IVD-SDLC-02 Requirements Specification', 'IVD-SDLC-08 Project Closure Report'],
  });

  d.section('Business case');
  let s = content('Business problem: no single view of stock', null,
    'Stock data sits in separate location records and spreadsheets. Four consequences drive the project.');
  await d.cards(s, [
    { icon: 'FaExclamationTriangle', head: 'Stockouts found late', body: 'An item runs out before anyone notices it was low, causing lost sales.', color: 'C0453B' },
    { icon: 'FaBoxes', head: 'Overstock unnoticed', body: 'Excess units tie up cash and shelf space, and nobody is prompted to stop reordering.', color: '7B5CC4' },
    { icon: 'FaUsers', head: 'No shared view', body: 'Planners, store managers and leadership each work from different numbers.', color: 'C9801F' },
    { icon: 'FaFileExcel', head: 'Manual reporting', body: 'Compiling stock status takes hours of spreadsheet work and is out of date when sent.', color: '1F8FA0' },
  ], { h: 2.9, cols: 4, bodySize: 14 });
  d.callout(s, 'Proposed solution: one web dashboard that shows stock for every location, raises alerts automatically, and uses a GenAI assistant to explain the situation in plain English.', { y: 4.85, h: 0.9, size: 15 });

  s = content('Objectives and success metrics', null, 'Each objective has a measurable target. The closure report checks every one of these.');
  d.table(s, ['#', 'Objective', 'Success metric', 'Target'], [
    ['O1', 'One view of stock across all locations', 'Locations and SKUs visible in one dashboard', '18 / 18 locations, 180 / 180 SKUs'],
    ['O2', 'Detect shortages and overstock automatically', 'Items whose status triggers an alert, checked against the rules', '100% (automated tests)'],
    ['O3', 'Numbers everyone can trust', 'Dashboard totals vs direct database queries', '0% variance'],
    ['O4', 'Role-appropriate access', 'Store Managers see only their own location', 'Enforced by the API; 0 leaks in tests'],
    ['O5', 'Faster reporting', 'Time to produce a filtered stock report', 'Under 1 minute (CSV export)'],
    ['O6', 'Plain-English insight (GenAI)', 'AI answers cite only real data', 'Every answer shows the data used'],
    ['O7', 'Usable by everyone', 'Accessibility and responsiveness', 'WCAG 2.2 AA: 0 violations; desktop to phone'],
  ], { colW: [0.6, 3.6, 4.3, 3.63], rowH: 0.62, fontSize: 12.5 });

  d.section('Scope');
  s = content('Scope: what is in and what is out', null, 'Out-of-scope items are not dropped: they are recorded as Phase 2 candidates. Status as of release 1.5 (18 Dec 2026): most were delivered in v1.4 and v1.5; still open are the connection to the real ERP feed, sending orders to suppliers, single sign-on and user administration, and running the production stack on a server.');
  await d.twoLists(s,
    { head: 'In scope (this release)', icon: 'FaCheckCircle', color: '2E9E6B', size: 12.5, items: [
      'Web dashboard: KPIs, trends, stock by category and location',
      'Inventory explorer: search, filter, sort, paginate, CSV export',
      'Product detail: stock per location, days of cover, suggested reorder, 90-day history',
      'Alerts center: automatic low / out-of-stock / overstock alerts; acknowledge and resolve',
      'AI Insights: daily summary and "Ask your inventory", grounded in app data',
      'Role-based access: Planner, Store Manager, Operations Head',
      'Demo data, automated tests, accessibility checks, documentation',
    ] },
    { head: 'Out of scope (Phase 2): status at v1.5', icon: 'FaMinusCircle', color: '6B7A99', size: 12.5, items: [
      'Live ERP / WMS integration: sync built in v1.5; real feed not yet connected',
      'PDF export: built in v1.4',
      'Backorder tracking (v1.5) and purchase-order drafts (v1.4); orders are not sent',
      'Alert notifications by email or chat webhook: built in v1.4',
      'Demand forecasting: built in v1.5',
      'Single sign-on and user administration screens: still open',
      'Production hosting and backups: Docker stack run and tested on a test machine (18 Dec 2026); no company server yet',
    ] });

  s = content('Deliverables', null, 'Six deliverable groups map onto the nine project documents and this SDLC pack.');
  d.table(s, ['#', 'Deliverable', 'SDLC phase', 'Where'], [
    ['1', 'Working application (client, API, database, AI)', 'Development', 'Git repository (GitHub, private)'],
    ['2', 'Charter, SRS, KPI dictionary, user stories', 'Planning, Requirements', 'deliverables 01, 02, 02a'],
    ['3', 'Architecture, data dictionary, API, UI specification', 'Design', 'ARCHITECTURE.md, API.md, deliverables 03, 04'],
    ['4', 'QA test plan with reconciliation proof', 'Testing', 'deliverables 06'],
    ['5', 'README, runbook, user manual', 'Deployment, Maintenance', 'README.md, deliverables 07, 08'],
    ['6', 'Final report and demo presentation', 'Closure', 'deliverables 09, presentation folder'],
    ['7', 'Weekly status reports and risk log', 'All phases', 'deliverables 05'],
  ], { colW: [0.5, 4.6, 2.6, 4.43], rowH: 0.6, fontSize: 12.5 });

  d.section('Schedule');
  s = content('Milestone timeline (4 weeks)', null, 'Two milestones a week, each with a clear exit check. The second half of Week 4 is reserved for QA, handover and the presentation.');
  const weeks = [
    ['Kick-off and requirements', 'Charter and SRS reviewed; repo runs dev and test'],
    ['Database and seed data', '2,253 stock lines and 90 days of movements load in one command'],
    ['API, login, roles', 'All endpoints documented and tested'],
    ['Design system and app shell', 'Reusable components; desktop and mobile'],
    ['Dashboard, Inventory, Product', 'Pages on real data; CSV export'],
    ['Alerts and AI (offline)', 'Alerts actionable; AI shows its data'],
    ['Claude provider and polish', '0 accessibility violations; fallback tested'],
    ['QA, docs, handover', 'Reconciliation 0%; all deliverables in'],
  ];
  const x0 = 0.75, step = 1.53, ly = 3.35;
  s.addShape(d.S.LINE, { x: x0, y: ly, w: step * 7 + 0.3, h: 0, line: { color: 'B8C3DD', width: 2 }, objectName: 'Timeline' });
  weeks.forEach(([head, exit], i) => {
    const x = x0 + i * step;
    const up = i % 2 === 0;
    s.addShape(d.S.OVAL, { x: x + 0.0, y: ly - 0.22, w: 0.44, h: 0.44, fill: { color: i === 7 ? H.dk2 : d.P.color }, line: { color: 'FFFFFF', width: 2 }, objectName: `Week ${i + 1}` });
    text(s, `W${Math.floor(i / 2) + 1}`, { x, y: ly - 0.22, w: 0.44, h: 0.44, fontSize: 10, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
    const by = up ? 1.6 : 3.85;
    d.card(s, x - 0.35, by, 1.45, 1.55, { name: `Week ${i + 1} card`, noShadow: true, fill: 'F6F8FD' });
    text(s, [{ text: head, options: { bold: true, color: H.dk2, fontSize: 11.5, breakLine: true } }, { text: exit, options: { color: MUTED, fontSize: 10 } }],
      { x: x - 0.28, y: by + 0.08, w: 1.31, h: 1.4, paraSpaceAfter: 3 });
  });
  d.callout(s, 'Method: iterative delivery, two milestones a week. Each week closes with a status report (green / amber / red), updated risk log and a working build.', { y: 5.85, h: 0.7 });

  d.section('Organisation');
  s = content('Stakeholders and responsibilities', null, 'R = responsible, A = accountable, C = consulted, I = informed.');
  d.table(s, ['Stakeholder', 'Role in the project', 'Uses the dashboard as', 'Scope', 'Build', 'Test / UAT', 'Sign-off'], [
    ['[Manager name]', 'Sponsor; approves scope and delivery', 'Operations Head', 'A', 'I', 'I', 'A'],
    ['Harish', 'Technical guidance; code and design reviews', '-', 'C', 'C', 'C', 'R'],
    ['Inventory planning team', 'Requirements, UAT, KPI validation', 'Inventory Planner', 'C', 'I', 'R', 'C'],
    ['Store managers', 'Store-view requirements, UAT', 'Store Manager', 'C', 'I', 'R', 'I'],
    ['Finance', 'Validates KPI formulas', 'Report consumer', 'C', 'I', 'C', 'R'],
    [`Sandeep Godugu`, 'Builds, tests and documents the system', '-', 'R', 'A / R', 'R', 'R'],
  ], { colW: [2.2, 3.45, 2.0, 1.1, 1.1, 1.18, 1.1], rowH: 0.6, fontSize: 12 });

  d.section('Risks and assumptions');
  s = content('Assumptions, constraints and top risks', null, 'Full register of 14 risks is in the Risk Log (deliverable 05).');
  await d.cards(s, [
    { icon: 'FaDatabase', head: 'Assumption: data', body: 'A simulated, deterministic dataset is used. The v1.5 sync is tested on a simulated feed; the real ERP is not yet connected.', color: '1F8FA0' },
    { icon: 'FaRobot', head: 'Constraint: AI', body: 'Works offline by default. Claude needs an API key, costs per request, and answers must be reviewed.', color: '7B5CC4' },
    { icon: 'FaServer', head: 'Constraint: hosting', body: 'Runs locally. A Docker production setup exists (v1.5), but no server is provisioned yet.', color: '6B7A99' },
  ], { y: 1.6, h: 1.85, cols: 3, bodySize: 12 });
  d.table(s, ['ID', 'Top risk', 'Likelihood / impact', 'Mitigation', 'Status'], [
    ['R-01', 'No access to real ERP / WMS data', 'H / M', 'Realistic simulation; sync built in v1.5, tested on a simulated feed only', 'Open'],
    ['R-03', 'KPI definitions disputed by Finance / Ops', 'M / H', 'KPI dictionary with formulas; sign-off before presenting', 'Open'],
    ['R-04', 'AI assistant invents numbers', 'M / H', 'Server picks the facts; "data used" panel; grounding tests', 'Mitigated'],
    ['R-12', 'Demo fails on presentation day', 'M / H', 'Rehearse; present from the laptop; screenshots as backup', 'Open'],
  ], { y: 3.7, colW: [0.8, 3.6, 1.8, 4.53, 1.4], rowH: 0.55, fontSize: 12, statusCols: [4] });

  await d.criteria({
    entry: [
      'Business problem raised by operations and planning teams',
      'Sponsor and mentor assigned',
      'Internship length confirmed (4 weeks)',
      'Access to a development laptop and a Git repository',
    ],
    exit: [
      'Charter reviewed: problem, objectives, scope, timeline',
      'Objectives O1 to O7 have measurable targets',
      'In / out of scope agreed, with Phase 2 list recorded',
      'Risk log opened and owners named',
      'Repository runs npm run dev and npm test (week 1 milestone)',
      'Sponsor approval to start requirements',
    ],
  });

  await d.signoff({
    statement: 'By approving, reviewers confirm the problem, objectives, scope, milestones and responsibilities above form the baseline for the project.',
    rows: [['[Manager name]', 'Sponsor'], ['Harish', 'Technical mentor'], ['Meera', 'Product owner'], ['Sandeep Godugu', 'Author']],
  });

  return d.save('01-Planning-Project-Charter.pptx');
};
