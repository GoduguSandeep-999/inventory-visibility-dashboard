// Builds the complete project-walkthrough deck for the Inventory Visibility Dashboard.
// Rebuild: in a folder with pptxgenjs, sharp, react@18, react-dom@18 and react-icons installed, run
//   NODE_PATH=<that folder>/node_modules PPTX_SKILL=<pptx skill folder> node docs/presentation/build-walkthrough.js
const path = require('path');
const fs = require('fs');
const pptxgen = require('pptxgenjs');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const sharp = require('sharp');
const Lu = require('react-icons/lu');
const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');

const PROJECT = path.resolve(__dirname, '../..');
const SHOTS = `${PROJECT}/docs/screenshots`;
const OUT_DIR = `${PROJECT}/docs/presentation`;
const OUT = process.env.DECK_OUT ?? `${OUT_DIR}/Inventory-Visibility-Dashboard-Project-Walkthrough.pptx`;

const THEME = {
  name: 'Inventory Visibility',
  headFontFace: 'Calibri',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '0F172A', lt1: 'FFFFFF', dk2: '1E3A8A', lt2: 'F1F5F9',
    accent1: '1E3A8A', // brand navy
    accent2: 'F59E0B', // amber: highlight / low stock
    accent3: '15803D', // green: healthy
    accent4: 'C81E1E', // red: out of stock
    accent5: '9333EA', // purple: overstock
    accent6: '0D9488', // teal: supporting
    hlink: '2A78D6', folHlink: '6D28D9',
  },
};
const HEX = THEME.colors;
const MUTED = '475569';
const BORDER = 'E2E8F0';

// ---------- icons ----------
function pickIcon(...names) {
  for (const n of names) if (Lu[n]) return Lu[n];
  throw new Error(`None of these icons exist: ${names.join(', ')}`);
}
async function iconData(Icon, hex, px = 256) {
  const svg = renderToStaticMarkup(React.createElement(Icon, { color: `#${hex}`, size: px }));
  const buf = await sharp(Buffer.from(svg)).resize(px, px).png().toBuffer();
  return 'image/png;base64,' + buf.toString('base64');
}
const I = {
  layers: pickIcon('LuLayers'),
  packageX: pickIcon('LuPackageX'),
  packagePlus: pickIcon('LuPackagePlus', 'LuArchive'),
  sheet: pickIcon('LuFileSpreadsheet', 'LuSheet', 'LuTable'),
  target: pickIcon('LuTarget', 'LuCrosshair'),
  clipboard: pickIcon('LuClipboardList', 'LuClipboard'),
  store: pickIcon('LuStore'),
  trend: pickIcon('LuChartLine', 'LuLineChart', 'LuTrendingUp'),
  shield: pickIcon('LuShieldCheck', 'LuShield'),
  dashboard: pickIcon('LuLayoutDashboard'),
  boxes: pickIcon('LuBoxes', 'LuPackage'),
  search: pickIcon('LuPackageSearch', 'LuSearch'),
  bell: pickIcon('LuBell'),
  sparkles: pickIcon('LuSparkles'),
  monitor: pickIcon('LuMonitor', 'LuLaptop'),
  server: pickIcon('LuServer'),
  cog: pickIcon('LuCog', 'LuSettings'),
  database: pickIcon('LuDatabase'),
  clock: pickIcon('LuClock'),
  bot: pickIcon('LuBot'),
  scan: pickIcon('LuScanSearch', 'LuSearch'),
  calendar: pickIcon('LuCalendarClock', 'LuCalendar'),
  cart: pickIcon('LuShoppingCart'),
  check: pickIcon('LuCircleCheck', 'LuCheckCircle2', 'LuCheck'),
  checkPlain: pickIcon('LuCheck'),
  test: pickIcon('LuFlaskConical', 'LuTestTube'),
  scale: pickIcon('LuScale'),
  access: pickIcon('LuAccessibility', 'LuPersonStanding'),
  zap: pickIcon('LuZap'),
  bug: pickIcon('LuBug'),
  rocket: pickIcon('LuRocket'),
  message: pickIcon('LuMessageSquare', 'LuMessageCircle'),
  wifiOff: pickIcon('LuWifiOff', 'LuCloudOff'),
  undo: pickIcon('LuUndo2', 'LuRotateCcw'),
  ban: pickIcon('LuBan', 'LuCircleSlash'),
  gauge: pickIcon('LuGauge'),
  info: pickIcon('LuInfo'),
  play: pickIcon('LuCirclePlay', 'LuPlayCircle', 'LuPlay'),
  logIn: pickIcon('LuLogIn'),
  download: pickIcon('LuDownload'),
  key: pickIcon('LuKeyRound', 'LuKey'),
  link: pickIcon('LuLink'),
  calc: pickIcon('LuCalculator'),
  code: pickIcon('LuCode', 'LuCodeXml'),
  folder: pickIcon('LuFolderTree', 'LuFolder'),
  lock: pickIcon('LuLock', 'LuLockKeyhole'),
  file: pickIcon('LuFileText'),
  book: pickIcon('LuBookOpen', 'LuBook'),
  terminal: pickIcon('LuTerminal', 'LuSquareTerminal'),
  mapPin: pickIcon('LuMapPin'),
  truck: pickIcon('LuTruck'),
  bulb: pickIcon('LuLightbulb'),
  listChecks: pickIcon('LuListChecks'),
  users: pickIcon('LuUsers'),
  phone: pickIcon('LuSmartphone'),
  refresh: pickIcon('LuRefreshCw'),
  table: pickIcon('LuTable', 'LuTable2'),
  route: pickIcon('LuRoute', 'LuWorkflow'),
  user: pickIcon('LuUserRound', 'LuUser'),
  arrowsLR: pickIcon('LuArrowLeftRight'),
  badge: pickIcon('LuBadgeCheck', 'LuAward'),
};

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.title = 'Inventory Visibility Dashboard: Complete Project Walkthrough';
  pres.subject = 'GenAI internship final presentation';
  pres.author = 'Sandeep Godugu';
  const C = pres.SchemeColor;
  const S = pres.shapes;
  const W = 13.333;

  // ---------- layouts ----------
  pres.defineSlideMaster({
    title: 'TITLE_DARK',
    background: { color: C.text2 },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 1.55, w: 8.6, h: 1.7, fontSize: 48, bold: true, color: C.background1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 3.3, w: 8.0, h: 1.0, fontSize: 20, color: C.background2, valign: 'top', margin: 0 }, text: '' } },
    ],
  });
  pres.defineSlideMaster({
    title: 'SECTION',
    background: { color: C.text2 },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 3.05, w: 8.6, h: 1.0, fontSize: 44, bold: true, color: C.background1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 4.15, w: 8.4, h: 0.9, fontSize: 20, color: C.background2, valign: 'top', margin: 0 }, text: '' } },
    ],
  });
  pres.defineSlideMaster({
    title: 'CONTENT',
    background: { color: 'F8FAFC' },
    margin: [0.5, 0.6, 0.6, 0.6],
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.35, w: 12.15, h: 0.85, fontSize: 32, bold: true, color: C.text2, valign: 'middle', margin: 0 }, text: '' } },
      { text: { text: 'Inventory Visibility Dashboard  ·  Project walkthrough', options: { x: 0.6, y: 7.02, w: 8, h: 0.3, fontSize: 10, color: MUTED, margin: 0, isTextBox: true } } },
    ],
    slideNumber: { x: 12.15, y: 7.02, w: 0.6, h: 0.3, fontSize: 10, color: MUTED, align: 'right' },
  });

  // ---------- helpers ----------
  const shadow = () => ({ type: 'outer', color: '0F172A', opacity: 0.1, blur: 6, offset: 2, angle: 90 });
  const card = (slide, x, y, w, h, opts = {}) =>
    slide.addShape(S.ROUNDED_RECTANGLE, {
      x, y, w, h, rectRadius: 0.12,
      fill: { color: opts.fill ?? C.background1, transparency: opts.transparency ?? 0 },
      line: opts.noLine ? { type: 'none' } : { color: BORDER, width: 0.75 },
      shadow: opts.noShadow ? undefined : shadow(),
      objectName: opts.name ?? 'Card',
    });
  const iconCache = new Map();
  const icon = async (Icon, hex) => {
    const key = `${Icon.name}-${hex}`;
    if (!iconCache.has(key)) iconCache.set(key, await iconData(Icon, hex));
    return iconCache.get(key);
  };
  // Icon in a filled circle (the deck's visual motif).
  const iconCircle = async (slide, Icon, x, y, d, fillScheme, iconHex = 'FFFFFF', name = 'Icon') => {
    slide.addShape(S.OVAL, { x, y, w: d, h: d, fill: { color: fillScheme }, line: { type: 'none' }, objectName: `${name} circle` });
    const pad = d * 0.24;
    slide.addImage({ data: await icon(Icon, iconHex), x: x + pad, y: y + pad, w: d - 2 * pad, h: d - 2 * pad, altText: name, objectName: `${name} icon` });
  };
  const text = (slide, t, o) => slide.addText(t, { isTextBox: true, margin: 0, valign: 'top', color: C.text1, fontSize: 14, ...o });
  // Arrow from (x, y) by (w, h). PowerPoint rejects negative sizes, so an upward arrow is
  // drawn with a positive height and flipped vertically instead.
  const arrow = (slide, x, y, w, h, hex = MUTED, name = 'Arrow') =>
    slide.addShape(S.LINE, {
      x, y: h < 0 ? y + h : y, w, h: Math.abs(h), flipV: h < 0,
      line: { color: hex, width: 2, endArrowType: 'triangle' }, objectName: name,
    });

  // ---------- sections ----------
  const AGENDA = [
    [I.target, 'Why it matters', 'The problem, the goals and the three user roles'],
    [I.dashboard, 'The product', 'Capabilities, the screens and the live demo'],
    [I.server, 'Architecture', 'Tech stack, code layout and how every request is secured'],
    [I.database, 'Data and rules', 'Data model, simulated data, stock rules, KPIs and alerts'],
    [I.sparkles, 'GenAI assistant', 'How answers stay grounded in real data'],
    [I.badge, 'Quality and delivery', 'API, tests, reconciliation, running it, docs and timeline'],
    [I.bulb, 'Wrap-up', 'Lessons learned, impact and next steps'],
  ];
  let SEC = 'Introduction';
  pres.addSection({ title: SEC });
  const divider = async (n, notes) => {
    const [Icon, name, sub] = AGENDA[n - 1];
    SEC = name;
    pres.addSection({ title: SEC });
    const d = pres.addSlide({ masterName: 'SECTION', sectionTitle: SEC });
    text(d, String(n).padStart(2, '0'), { x: 0.8, y: 1.45, w: 3, h: 1.5, fontSize: 96, bold: true, color: C.accent2, objectName: 'Section number' });
    d.addText(name, { placeholder: 'title' });
    d.addText(sub, { placeholder: 'body' });
    d.addShape(S.ROUNDED_RECTANGLE, { x: 9.9, y: 2.1, w: 2.6, h: 2.6, rectRadius: 0.3, fill: { color: C.background1, transparency: 88 }, line: { type: 'none' }, objectName: 'Section tile' });
    d.addImage({ data: await icon(Icon, 'FFFFFF'), x: 10.55, y: 2.75, w: 1.3, h: 1.3, altText: name, objectName: 'Section icon' });
    AGENDA.forEach((_, i) => {
      d.addShape(S.OVAL, { x: 0.8 + i * 0.45, y: 6.2, w: 0.22, h: 0.22, fill: { color: i === n - 1 ? C.accent2 : C.background1, transparency: i === n - 1 ? 0 : 70 }, line: { type: 'none' }, objectName: `Progress dot ${i + 1}` });
    });
    text(d, `Part ${n} of ${AGENDA.length}`, { x: 4.15, y: 6.12, w: 3, h: 0.38, fontSize: 13, color: C.background2, valign: 'middle' });
    d.addNotes(notes);
  };

  const hdrCell = (t) => ({ text: t, options: { bold: true, color: HEX.lt1, fill: { color: HEX.dk2 } } });

  // ================= 1. Title =================
  let s = pres.addSlide({ masterName: 'TITLE_DARK', sectionTitle: SEC });
  text(s, 'GENAI INTERNSHIP  ·  COMPLETE PROJECT WALKTHROUGH', { x: 0.8, y: 1.0, w: 8, h: 0.4, fontSize: 14, bold: true, color: C.accent2, charSpacing: 2, objectName: 'Eyebrow' });
  s.addText('Inventory Visibility Dashboard', { placeholder: 'title' });
  s.addText('One trusted view of stock across every warehouse and store, with AI that explains it in plain English', { placeholder: 'body' });
  text(s, 'Sandeep Godugu   ·   Mentor: Harish   ·   17 December 2026', { x: 0.8, y: 4.45, w: 8, h: 0.4, fontSize: 14, color: C.background2, objectName: 'Presenter' });
  // logo motif: rising bars
  s.addShape(S.ROUNDED_RECTANGLE, { x: 9.9, y: 1.2, w: 2.6, h: 2.6, rectRadius: 0.3, fill: { color: C.background1, transparency: 88 }, line: { type: 'none' }, objectName: 'Logo tile' });
  [[0.55, 1.0, C.background1], [0.55, 1.55, C.background1], [0.55, 0.75, C.accent2], [0.55, 1.95, C.background1]].forEach(([bw, bh, col], i) => {
    s.addShape(S.ROUNDED_RECTANGLE, { x: 10.2 + i * 0.52, y: 3.45 - bh, w: 0.32, h: bh, rectRadius: 0.08, fill: { color: col }, line: { type: 'none' }, objectName: `Logo bar ${i + 1}` });
  });
  const titleStats = [['18', 'locations in one view'], ['2,253', 'stock positions tracked'], ['368', 'automated tests passing'], ['0%', 'variance vs database']];
  titleStats.forEach(([big, label], i) => {
    const x = 0.8 + i * 3.0;
    s.addShape(S.ROUNDED_RECTANGLE, { x, y: 5.45, w: 2.75, h: 1.25, rectRadius: 0.12, fill: { color: C.background1, transparency: 88 }, line: { type: 'none' }, objectName: `Stat chip ${i + 1}` });
    text(s, big, { x: x + 0.25, y: 5.58, w: 2.3, h: 0.6, fontSize: 30, bold: true, color: C.background1 });
    text(s, label, { x: x + 0.25, y: 6.18, w: 2.4, h: 0.35, fontSize: 13, color: C.background2 });
  });
  s.addNotes('Good [morning]. This is a complete walkthrough of my internship project, from the business problem to the code, the data, the AI and how it was tested. I will show how operations teams can see stock across every location in one place, spot shortages and overstock before they cost money, act on them with one-click transfers and draft purchase orders, and get plain-English insight from a GenAI assistant that only uses our own data. These four numbers frame the talk: eighteen locations in one view, 2,253 stock positions, 368 automated tests, and dashboard numbers that match the database exactly.');

  // ================= Agenda =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('What this walkthrough covers', { placeholder: 'title' });
  for (const [i, [ic, name, sub]] of AGENDA.entries()) {
    const row = i < 4 ? 0 : 1;
    const col = row === 0 ? i : i - 4;
    const x = 0.6 + col * 3.1 + (row === 1 ? 1.55 : 0);
    const y = 1.55 + row * 2.6;
    card(s, x, y, 2.85, 2.35, { name: `Agenda item ${i + 1}` });
    text(s, String(i + 1).padStart(2, '0'), { x: x + 0.3, y: y + 0.25, w: 1.2, h: 0.7, fontSize: 32, bold: true, color: i === 6 ? C.accent2 : C.accent1 });
    await iconCircle(s, ic, x + 2.0, y + 0.28, 0.6, i === 6 ? C.accent2 : C.accent1, 'FFFFFF', name);
    text(s, name, { x: x + 0.3, y: y + 1.0, w: 2.4, h: 0.4, fontSize: 18, bold: true, color: C.text2 });
    text(s, sub, { x: x + 0.3, y: y + 1.42, w: 2.4, h: 0.8, fontSize: 13, color: MUTED });
  }
  s.addNotes('The walkthrough has seven parts. First why the project matters, then the product itself, including a live demo. Then how it is built: the architecture, the data and the business rules, and the GenAI assistant. Then how I proved it works and how it is delivered and documented, and finally lessons learned and next steps.');

  await divider(1, 'Part one: why this project matters, what it set out to do, and who it is for.');

  // ================= 2. Problem =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Scattered stock data meant problems were found too late', { placeholder: 'title' });
  const problems = [
    [I.layers, C.accent1, '18', 'separate locations', 'Each warehouse and store tracked on its own; no shared picture'],
    [I.packageX, C.accent4, '120', 'items out of stock', 'Shortages discovered after customers ask, meaning lost sales'],
    [I.packagePlus, C.accent5, '281', 'items overstocked', 'Cash and shelf space tied up; nobody prompted to stop ordering'],
    [I.sheet, C.accent2, 'Hours', 'of manual reporting', 'Spreadsheets compiled by hand, out of date when sent'],
  ];
  for (const [i, [ic, col, big, label, desc]] of problems.entries()) {
    const x = 0.6 + i * 3.1;
    card(s, x, 1.55, 2.85, 3.75, { name: `Problem card ${i + 1}` });
    await iconCircle(s, ic, x + 0.3, 1.85, 0.85, col, 'FFFFFF', label);
    text(s, big, { x: x + 0.3, y: 2.9, w: 2.3, h: 0.75, fontSize: 40, bold: true, color: col });
    text(s, label, { x: x + 0.3, y: 3.62, w: 2.4, h: 0.4, fontSize: 16, bold: true });
    text(s, desc, { x: x + 0.3, y: 4.1, w: 2.3, h: 1.0, fontSize: 14, color: MUTED });
  }
  card(s, 0.6, 5.6, 12.15, 1.05, { fill: C.accent1, transparency: 90, noLine: true, noShadow: true, name: 'Goal box' });
  await iconCircle(s, I.target, 0.85, 5.75, 0.75, C.accent1, 'FFFFFF', 'Goal');
  text(s, [
    { text: 'Goal: ', options: { bold: true, color: C.text2 } },
    { text: 'one trusted view that flags shortages and overstock early, so teams act before it costs money', options: { color: C.text1 } },
  ], { x: 1.85, y: 5.6, w: 10.6, h: 1.05, fontSize: 18, valign: 'middle' });
  s.addNotes('Before this project, each location tracked stock separately, so nobody had the full picture. In our data right now 120 items are completely out of stock and 281 are overstocked. Out of stock means lost sales; overstock means cash and space tied up. And reporting was manual spreadsheet work that was out of date as soon as it was sent. The goal was simple: one trusted view that flags these problems early.');

  // ================= Goals and scope =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Goals, scope and how success is measured', { placeholder: 'title' });
  const scopeCols = [
    ['In scope (delivered)', I.check, HEX.accent3, ['One view across 18 locations and 5 regions', 'Automatic alerts, sent by email or chat', 'Three roles with server-enforced access', 'AI summary and Q&A grounded in data', 'Transfers, PO drafts, Excel/PDF, import']],
    ['Phase 2 (v1.5) and what is still open', I.ban, MUTED, [
      ['ERP / WMS data sync, off by default', I.check, HEX.accent3],
      ['Backorders and a 28-day demand forecast', I.check, HEX.accent3],
      ['PostgreSQL 16 and a Docker Compose setup', I.check, HEX.accent3],
      ['Open: real ERP feed, a production server', I.ban, MUTED],
      ['Out of scope: sending orders to suppliers', I.ban, MUTED],
    ]],
  ];
  for (const [i, [head, ic, hex, items]] of scopeCols.entries()) {
    const x = 0.6 + i * 6.2;
    card(s, x, 1.5, 5.95, 3.55, { name: `${head} card` });
    text(s, head, { x: x + 0.3, y: 1.7, w: 5.3, h: 0.45, fontSize: 20, bold: true, color: C.text2 });
    for (const [j, entry] of items.entries()) {
      const y = 2.3 + j * 0.52;
      // An entry is a label, or [label, icon, colour] when one list mixes done and open items.
      const [item, eic, ehex] = Array.isArray(entry) ? entry : [entry, ic, hex];
      s.addImage({ data: await icon(eic, ehex), x: x + 0.32, y: y + 0.05, w: 0.32, h: 0.32, altText: head, objectName: 'Scope icon' });
      text(s, item, { x: x + 0.8, y, w: 4.9, h: 0.42, fontSize: 15, valign: 'middle', color: ehex === MUTED ? MUTED : C.text1 });
    }
  }
  text(s, 'SUCCESS CRITERIA', { x: 0.6, y: 5.28, w: 6, h: 0.32, fontSize: 13, bold: true, color: C.accent2, charSpacing: 2 });
  const criteria = [
    [I.scale, 'Numbers match the database exactly'],
    [I.access, 'Usable by keyboard and screen reader'],
    [I.shield, 'AI never invents a number'],
    [I.terminal, 'Runs on a fresh PC in 3 commands'],
  ];
  for (const [i, [ic, label]] of criteria.entries()) {
    const x = 0.6 + i * 3.1;
    card(s, x, 5.7, 2.85, 0.95, { name: `Criterion ${i + 1}` });
    s.addImage({ data: await icon(ic, HEX.accent1), x: x + 0.2, y: 5.97, w: 0.42, h: 0.42, altText: label, objectName: 'Criterion icon' });
    text(s, label, { x: x + 0.78, y: 5.7, w: 1.95, h: 0.95, fontSize: 13, bold: true, valign: 'middle' });
  }
  s.addNotes('The goals were agreed at the start in the project charter. In scope: one view across eighteen locations, automatic alerts, three roles enforced by the server, an AI assistant grounded in our data, and CSV export. Version 1.4 went further: one-click transfers, draft purchase orders, Excel and PDF output, stock import, email or chat notifications and a region filter. Release 1.5 then delivered Phase 2: an ERP and WMS data sync that is off by default, backorders, a 28-day demand forecast, PostgreSQL and a Docker Compose setup. Still open: the sync has only been tested against a simulated feed, not the real ERP; the Docker stack has been run and tested on a test machine, but there is no production server yet; and sending orders to suppliers stays out of scope, the app only drafts them. Success was defined in measurable terms: dashboard numbers must match the database exactly, the app must be accessible, the AI must never invent numbers, and a new developer must be able to run it in three commands.');

  // ================= 3. Users =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Built for three roles, each seeing exactly what they need', { placeholder: 'title' });
  const roles = [
    [I.clipboard, C.accent1, 'Inventory Planner', 'Plans reorders and keeps every location in stock', 'All locations', ['Export and import stock', 'Approve transfers', 'Resolve alerts, ask AI']],
    [I.store, C.accent6, 'Store Manager', "Watches their own store's stock day to day", 'Own location only (18 managers)', ['View and export own store', 'Acknowledge alerts', 'Transfer ideas for own store']],
    [I.trend, C.accent2, 'Operations Head', 'Tracks KPIs, trends and cash tied up in stock', 'All locations', ['KPIs, ageing, regions', 'Approve transfers', 'Activity log, AI summary']],
  ];
  for (const [i, [ic, col, name, goal, sees, can]] of roles.entries()) {
    const x = 0.6 + i * 4.125;
    card(s, x, 1.5, 3.9, 4.45, { name: `Role card ${i + 1}` });
    await iconCircle(s, ic, x + 0.3, 1.8, 0.85, col, 'FFFFFF', name);
    text(s, name, { x: x + 1.3, y: 1.85, w: 2.45, h: 0.45, fontSize: 20, bold: true, color: C.text2 });
    text(s, goal, { x: x + 1.3, y: 2.3, w: 2.45, h: 0.75, fontSize: 14, color: MUTED });
    s.addShape(S.ROUNDED_RECTANGLE, { x: x + 0.3, y: 3.25, w: 3.3, h: 0.5, rectRadius: 0.1, fill: { color: col, transparency: 88 }, line: { type: 'none' }, objectName: 'Sees chip' });
    text(s, [{ text: 'Sees: ', options: { bold: true } }, { text: sees }], { x: x + 0.45, y: 3.25, w: 3.1, h: 0.5, fontSize: 14, valign: 'middle' });
    for (const [j, item] of can.entries()) {
      const y = 3.98 + j * 0.6;
      s.addImage({ data: await icon(I.checkPlain, HEX.accent3), x: x + 0.32, y: y + 0.04, w: 0.3, h: 0.3, altText: 'Allowed', objectName: 'Check icon' });
      text(s, item, { x: x + 0.75, y, w: 2.95, h: 0.4, fontSize: 14, valign: 'middle' });
    }
  }
  await iconCircle(s, I.shield, 0.6, 6.15, 0.6, C.accent3, 'FFFFFF', 'Security');
  text(s, 'Every rule is enforced by the server on every request; the screen only hides what a role cannot do.', { x: 1.4, y: 6.15, w: 11.3, h: 0.6, fontSize: 16, valign: 'middle', color: C.text1 });
  s.addNotes('There are three roles. The Inventory Planner sees every location, plans reorders, approves transfers and imports stock counts. The Store Manager sees only their own store; the location selector is locked, there is no region filter or Admin menu, and transfer suggestions are for their store only. The Operations Head watches KPIs, stock ageing and regions, and can read the activity log. The important point is that these rules are enforced by the server on every request, so a store manager cannot see another store even by editing the web address.');

  await divider(2, 'Part two: the product. What it does, what users see, and a short live demo.');

  // ================= 4. Solution =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Six capability areas, from seeing to acting', { placeholder: 'title' });
  const feats = [
    [I.dashboard, C.accent1, 'Home', '7 KPIs, "Needs action today", any date range, stock ageing and regions'],
    [I.boxes, C.accent6, 'Inventory and product', 'Filter and export; days of cover, reorder and a 28-day demand forecast'],
    [I.cart, C.accent1, 'Transfers and POs', 'One-click transfers, PO drafts by supplier, and backorders filled oldest first'],
    [I.bell, C.accent4, 'Alerts and notifications', 'Automatic alerts by severity; high ones by email, chat or in-app outbox'],
    [I.sparkles, C.accent2, 'AI Insights', 'Plain-English summary and Q&A that always shows the data used'],
    [I.shield, C.accent3, 'Admin and access', 'Roles, Import stock, ERP / WMS data sync, Activity log, Reports and PDF'],
  ];
  for (const [i, [ic, col, name, desc]] of feats.entries()) {
    const x = 0.6 + (i % 3) * 4.125;
    const y = 1.55 + Math.floor(i / 3) * 2.6;
    card(s, x, y, 3.9, 2.35, { name: `Feature tile ${i + 1}` });
    await iconCircle(s, ic, x + 0.3, y + 0.3, 0.8, col, 'FFFFFF', name);
    text(s, name, { x: x + 1.3, y: y + 0.3, w: 2.45, h: 0.8, fontSize: 19, bold: true, color: C.text2, valign: 'middle' });
    text(s, desc, { x: x + 0.3, y: y + 1.3, w: 3.35, h: 0.9, fontSize: 14, color: MUTED });
  }
  s.addNotes('Here is what I built, in six areas. Home, where the logo always takes you, shows the KPIs and a "Needs action today" panel with suggested transfers, reorders to place and high-severity alerts, plus a 30, 60 or 90-day value trend, stock ageing and a regions summary. The inventory explorer filters by region and exports any view to CSV or Excel; the product drill-down tells you how many days stock will last and how much to reorder. Version 1.4 turns alerts into action: the Transfers page suggests moving surplus stock to where it is short and approves it in one click, and Purchase orders drafts orders by supplier for whatever transfers cannot cover. Alerts are created automatically, and new high-severity ones can go out by email or chat webhook, or wait in an in-app outbox. The AI Insights assistant answers in plain English. Finally, the Admin pages: import stock counts from CSV or Excel, an activity log of who did what, a printable one-page report, and secure cookie sign-in with role-based access across all of it. Version 1.5 completed Phase 2: a stockout-rate KPI and custom date ranges on Home, backorders, a demand forecast with suggested reorder points on the product page, and an ERP and WMS data sync under Admin.');

  // ================= 5. Product tour =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('What users see', { placeholder: 'title' });
  const dashCrop = path.join(require('os').tmpdir(), 'ivd-dashboard-top.png');
  await sharp(`${SHOTS}/dashboard.png`).extract({ left: 0, top: 0, width: 1440, height: 900 }).toFile(dashCrop);
  const shots = [
    [dashCrop, 0.6, 1.5, 7.77, 4.86, 'Home'],
    [`${SHOTS}/transfers.png`, 8.67, 1.5, 4.08, 2.55, 'Transfers'],
    [`${SHOTS}/ai-insights.png`, 8.67, 4.25, 4.08, 2.55, 'AI Insights'],
  ];
  for (const [file, x, y, w, h, label] of shots) {
    s.addShape(S.RECTANGLE, { x: x - 0.04, y: y - 0.04, w: w + 0.08, h: h + 0.08, fill: { color: C.background1 }, line: { color: BORDER, width: 0.75 }, shadow: shadow(), objectName: `${label} frame` });
    s.addImage({ path: file, x, y, w, h, altText: `${label} screenshot`, objectName: `${label} screenshot` });
    const pw = 0.25 + label.length * 0.11;
    s.addShape(S.ROUNDED_RECTANGLE, { x: x + 0.15, y: y + h - 0.55, w: pw, h: 0.4, rectRadius: 0.1, fill: { color: C.text2 }, line: { type: 'none' }, objectName: `${label} label` });
    text(s, label, { x: x + 0.15, y: y + h - 0.55, w: pw, h: 0.4, fontSize: 12, bold: true, color: C.background1, align: 'center', valign: 'middle' });
  }
  s.addNotes('These are the real screens. Home on the left shows the KPI cards, the "Needs action today" panel, the value trend with its 30, 60 and 90-day switch, and the at-risk list. Top right is the new Transfers page: each suggestion says why, and one click approves it. Bottom right is AI Insights. I will show all of these live in a moment; these screenshots are also my backup if the demo network fails.');

  // ================= More screens =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Explore, drill down, and use it on a phone', { placeholder: 'title' });
  const tmp = require('os').tmpdir();
  const invCrop = path.join(tmp, 'ivd-inventory.png');
  const prodCrop = path.join(tmp, 'ivd-product-top.png');
  const mobCrop = path.join(tmp, 'ivd-mobile-top.png');
  await sharp(`${SHOTS}/inventory.png`).toFile(invCrop);
  await sharp(`${SHOTS}/product.png`).extract({ left: 0, top: 0, width: 1440, height: 900 }).toFile(prodCrop);
  await sharp(`${SHOTS}/mobile-dashboard.png`).extract({ left: 0, top: 0, width: 780, height: 1560 }).toFile(mobCrop);
  const screens = [
    [invCrop, 0.6, 1.55, 4.6, 2.875, 'Inventory explorer', 'Filter by region, location, category, status; export CSV or Excel; filters live in the web address, so a view can be bookmarked'],
    [prodCrop, 5.5, 1.55, 4.6, 2.875, 'Product drill-down', 'Stock at every location, days of cover, reorder, a 28-day forecast and movements'],
    [mobCrop, 10.95, 1.55, 1.6, 3.2, 'Phone', 'Responsive layout; the sidebar becomes a menu'],
  ];
  for (const [file, x, y, w, h, label, desc] of screens) {
    s.addShape(S.RECTANGLE, { x: x - 0.04, y: y - 0.04, w: w + 0.08, h: h + 0.08, fill: { color: C.background1 }, line: { color: BORDER, width: 0.75 }, shadow: shadow(), objectName: `${label} frame` });
    s.addImage({ path: file, x, y, w, h, altText: `${label} screenshot`, objectName: `${label} screenshot` });
    const isPhone = label === 'Phone';
    const tx = isPhone ? 10.45 : x;
    const tw = isPhone ? 2.3 : w;
    text(s, label, { x: tx, y: 4.95, w: tw, h: 0.4, fontSize: 17, bold: true, color: C.text2 });
    text(s, desc, { x: tx, y: 5.37, w: tw, h: 1.1, fontSize: 13, color: MUTED });
  }
  s.addNotes('Two more key screens. The inventory explorer lets you filter by region, location, category and status, sort any column and export to CSV or Excel; because the filters live in the web address, a planner can bookmark "low stock in Mumbai" or send it to a colleague. The product page shows one product everywhere: stock per location, how many days it will last, how much to reorder and its 90-day movement history, and since version 1.5 a 28-day demand forecast with suggested reorder points that a planner can apply. Everything also works on a phone.');

  // ================= 6. Live demo =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Live demo: three minutes, six stops', { placeholder: 'title' });
  const steps = [
    ['0:00', 'Sign in', 'Planner demo account'],
    ['0:20', 'Home', 'KPIs and "Needs action today"'],
    ['0:50', 'Product', 'Sugar 1kg: out of stock in Lucknow'],
    ['1:20', 'Transfers', 'Approve 535 units in one click'],
    ['1:45', 'POs + log', 'Order only the remaining 520'],
    ['2:10', 'AI + roles', 'Ask a question; sign in as a manager'],
  ];
  s.addShape(S.LINE, { x: 1.6, y: 2.43, w: 10.15, h: 0, line: { color: BORDER, width: 3 }, objectName: 'Demo path' });
  steps.forEach(([time, name, desc], i) => {
    const cx = 1.6 + i * 2.03;
    s.addShape(S.OVAL, { x: cx - 0.45, y: 1.98, w: 0.9, h: 0.9, fill: { color: i === 5 ? C.accent2 : C.accent1 }, line: { color: 'F8FAFC', width: 3 }, objectName: `Step ${i + 1} circle` });
    text(s, String(i + 1), { x: cx - 0.45, y: 1.98, w: 0.9, h: 0.9, fontSize: 24, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, time, { x: cx - 0.95, y: 3.05, w: 1.9, h: 0.35, fontSize: 12, bold: true, color: C.accent2, align: 'center' });
    text(s, name, { x: cx - 0.95, y: 3.4, w: 1.9, h: 0.45, fontSize: 18, bold: true, color: C.text2, align: 'center' });
    text(s, desc, { x: cx - 0.95, y: 3.85, w: 1.9, h: 0.9, fontSize: 14, color: MUTED, align: 'center' });
  });
  card(s, 0.6, 5.25, 12.15, 1.35, { fill: C.accent2, transparency: 88, noLine: true, noShadow: true, name: 'Backup box' });
  await iconCircle(s, I.play, 0.9, 5.5, 0.85, C.accent2, 'FFFFFF', 'Demo tip');
  text(s, [
    { text: 'Message of the demo: ', options: { bold: true } },
    { text: 'the same app adapts to each role, and every number traces back to real data. Backup: the screenshots on the previous slide.' },
  ], { x: 2.0, y: 5.25, w: 10.5, h: 1.35, fontSize: 16, valign: 'middle' });
  s.addNotes('DEMO SCRIPT (about 3 minutes). Run the app beforehand: npm.cmd run dev, open http://localhost:5173.\n0:00 Sign in as the Inventory Planner by typing sandeep@demo.local / Sandeep@123 (demo logins are not shown on the page).\n0:20 Home: point at the KPI cards and their change vs 30 days ago, and the "Needs action today" panel (suggested transfers, reorders to place, high-severity alerts).\n0:50 Open Sugar 1kg: 19.1 days of cover overall, but out of stock at Lucknow Amausi Warehouse (about 19.6 sold a day), while Mumbai Central Warehouse holds 2,314, 554 above its max.\n1:20 Transfers: the app suggests moving 535 units from Mumbai to Lucknow and says why. Approve it in one click: stock moves, the alert closes.\n1:45 Purchase orders: the draft now orders only the remaining 520 for Lucknow instead of 1,055. Then open the Activity log: the transfer is recorded.\n2:10 AI Insights: ask "Which items will run out this week?" and expand "Based on N items". Then sign out and sign in as the Store Manager (naruto@demo.local): the location is locked and there is no Resolve button or Admin menu.\nThe transfer changes the data: run npm.cmd run seed before rehearsing and again before presenting.\nPresent from the laptop itself, not over Wi-Fi to another device.');

  await divider(3, 'Part three: how it is built. The tools, how the code is organised, and how every request is secured.');

  // ================= Tech stack =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Tech stack: proven, free tools, one language end to end', { placeholder: 'title' });
  const stack = [
    [I.monitor, C.accent1, 'Frontend', ['React 18', 'TypeScript', 'Vite', 'Tailwind CSS', 'TanStack Query', 'React Router', 'Recharts']],
    [I.server, C.accent6, 'Backend', ['Node.js 20+', 'Express', 'Zod validation', 'JWT in a cookie', 'bcrypt passwords', 'exceljs (Excel)', 'nodemailer (email)']],
    [I.database, C.accent3, 'Data', ['SQLite (development)', 'PostgreSQL 16 (production)', 'Prisma ORM', 'Migrations', 'Seeded 90-day simulation']],
    [I.sparkles, C.accent2, 'AI', ['Offline assistant', 'Claude (Anthropic SDK)', 'Automatic fallback']],
    [I.test, C.accent5, 'Quality', ['Vitest', 'Supertest', 'Testing Library', 'axe-core', 'Prettier', 'Playwright screenshots']],
  ];
  for (const [i, [ic, col, name, items]] of stack.entries()) {
    const x = 0.6 + i * 2.47;
    card(s, x, 1.5, 2.3, 4.35, { name: `${name} stack card` });
    await iconCircle(s, ic, x + 0.25, 1.75, 0.7, col, 'FFFFFF', name);
    text(s, name, { x: x + 0.25, y: 2.6, w: 1.9, h: 0.42, fontSize: 19, bold: true, color: C.text2 });
    text(s, items.map((t, j) => ({ text: t, options: { breakLine: j < items.length - 1 } })), { x: x + 0.25, y: 3.08, w: 1.95, h: 2.65, fontSize: 14, color: C.text1, paraSpaceAfter: 4 });
  }
  card(s, 0.6, 6.05, 12.15, 0.65, { fill: C.accent1, transparency: 90, noLine: true, noShadow: true, name: 'Why box' });
  text(s, [{ text: 'Why these: ', options: { bold: true, color: C.text2 } }, { text: 'TypeScript on both sides, no paid service needed to run it, and widely used tools the next developer already knows.' }], { x: 0.85, y: 6.05, w: 11.7, h: 0.65, fontSize: 14, valign: 'middle' });
  s.addNotes('The stack is deliberately mainstream. The front end is React with TypeScript, built with Vite and styled with Tailwind; TanStack Query handles loading and caching data and Recharts draws the charts. The back end is Node and Express, with Zod validating every input and a JWT for sign-in, held in a secure httpOnly cookie since version 1.4; exceljs reads and writes Excel files and nodemailer sends alert emails. Data lives in SQLite during development and, since version 1.5, in PostgreSQL 16 in production, both through Prisma, which also manages the schema; production runs in Docker Compose behind Caddy for HTTPS. The AI has a built-in offline writer and an optional Claude provider. Quality tools are Vitest, Supertest, Testing Library and axe for accessibility. Everything is free and TypeScript end to end.');

  // ================= Code layout =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Code layout: one repository, two apps, clear layers', { placeholder: 'title' });
  card(s, 0.6, 1.5, 6.3, 5.2, { fill: '0F172A', noLine: true, name: 'Folder tree card' });
  const tree = [
    ['inventory-visibility-dashboard/', ''],
    ['├─ client/', 'React web app'],
    ['│  └─ src/pages/', 'one folder per screen'],
    ['│  └─ src/components/', 'ui, charts, layout'],
    ['│  └─ src/api/', 'typed calls to the API'],
    ['├─ server/', 'Express API'],
    ['│  └─ prisma/', 'schema, migrations, seed'],
    ['│  └─ src/routes/', 'HTTP + validation'],
    ['│  └─ src/services/', 'business logic + AI'],
    ['│  └─ tests/', 'unit + API tests'],
    ['├─ deploy/', 'Caddy, nightly backups'],
    ['├─ docs/', 'architecture, API, deliverables'],
    ['└─ scripts/', 'setup, screenshots'],
  ];
  text(s, tree.map(([p, c], j) => [
    { text: p.padEnd(23, ' '), options: { color: 'E2E8F0' } },
    { text: c, options: { color: HEX.accent2, breakLine: j < tree.length - 1 } },
  ]).flat(), { x: 0.9, y: 1.7, w: 5.85, h: 4.8, fontSize: 14, fontFace: 'Consolas', lineSpacingMultiple: 1.4, valign: 'middle' });
  const principles = [
    [I.route, C.accent1, 'Routes stay thin', 'Each route validates input with Zod, checks the role, then calls one service.'],
    [I.cog, C.accent6, 'Services hold the logic', 'Stock rules, KPIs, alerts, transfers, sync, forecast and AI live here, unit-tested.'],
    [I.target, C.accent2, 'One source of truth', 'One stock-rules module feeds Home, alerts, transfers and AI, so they never disagree.'],
  ];
  for (const [i, [ic, col, head, desc]] of principles.entries()) {
    const y = 1.5 + i * 1.78;
    card(s, 7.2, y, 5.55, 1.6, { name: `${head} card` });
    await iconCircle(s, ic, 7.45, y + 0.3, 0.7, col, 'FFFFFF', head);
    text(s, head, { x: 8.4, y: y + 0.22, w: 4.2, h: 0.42, fontSize: 18, bold: true, color: C.text2 });
    text(s, desc, { x: 8.4, y: y + 0.66, w: 4.2, h: 0.8, fontSize: 14, color: MUTED });
  }
  s.addNotes('The code is one repository with two apps, the client and the server, run together with npm workspaces. On the server there are clear layers: routes only handle HTTP, validate the input and check the role; services hold all the business logic; Prisma talks to the database. The most important design decision is a single stock-rules module: the dashboard, the alerts and the AI all use it, so they can never disagree about whether an item is low. Version 1.4 added services in the same style for transfers, purchase-order drafts, stock import, notifications, the activity log and the ageing and regions analytics, and version 1.5 added the data sync, backorders and the forecast. The deploy folder holds the Caddy and backup set-up for the Docker Compose stack.');

  // ================= 7. How it works =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('How it works: four layers and one smart helper', { placeholder: 'title' });
  const layers = [
    [I.monitor, C.accent1, 'Browser', 'React app; pages load on demand', 0.6, 2.75],
    [I.server, C.accent1, 'API', 'Express: login, validation, role checks', 3.75, 2.9],
    [I.cog, C.accent6, 'Services', 'KPIs, alerts, transfers, sync, forecast', 7.1, 2.75],
    [I.database, C.accent3, 'Database', 'PostgreSQL or SQLite, 11 tables', 10.2, 2.55],
  ];
  for (const [ic, col, name, sub, x, w] of layers) {
    card(s, x, 1.65, w, 1.35, { name: `${name} box` });
    await iconCircle(s, ic, x + 0.22, 1.9, 0.75, col, 'FFFFFF', name);
    text(s, name, { x: x + 1.12, y: 1.83, w: w - 1.25, h: 0.42, fontSize: 18, bold: true, color: C.text2 });
    text(s, sub, { x: x + 1.12, y: 2.25, w: w - 1.25, h: 0.65, fontSize: 13, color: MUTED });
  }
  arrow(s, 3.38, 2.32, 0.34, 0, MUTED, 'Browser to API');
  arrow(s, 6.68, 2.32, 0.39, 0, MUTED, 'API to services');
  arrow(s, 9.88, 2.32, 0.29, 0, MUTED, 'Services to database');
  // alert job under services
  card(s, 7.1, 3.6, 2.75, 0.85, { fill: C.accent2, transparency: 85, noLine: true, noShadow: true, name: 'Alert job box' });
  s.addImage({ data: await icon(I.clock, 'B45309'), x: 7.3, y: 3.8, w: 0.45, h: 0.45, altText: 'Schedule', objectName: 'Clock icon' });
  text(s, [{ text: 'Alert sync', options: { bold: true } }, { text: '  every 5 min', options: { color: MUTED } }], { x: 7.9, y: 3.6, w: 1.9, h: 0.85, fontSize: 14, valign: 'middle' });
  arrow(s, 8.47, 3.58, 0, -0.55, 'B45309', 'Job to services');
  // AI under API
  card(s, 3.75, 4.85, 2.9, 1.6, { fill: C.accent2, transparency: 0, noLine: true, name: 'AI service box' });
  await iconCircle(s, I.sparkles, 3.97, 5.1, 0.75, C.background1, HEX.accent2, 'AI service');
  text(s, 'AI service', { x: 4.87, y: 5.05, w: 1.7, h: 0.42, fontSize: 18, bold: true, color: C.text1 });
  text(s, 'Picks the facts first, then asks a writer', { x: 4.87, y: 5.47, w: 1.7, h: 0.85, fontSize: 13, color: C.text1 });
  arrow(s, 5.2, 3.03, 0, 1.78, MUTED, 'API to AI');
  const writers = [[I.bot, 'Offline assistant', 'Free, works with no key', 4.85], [I.sparkles, 'Claude (optional)', 'Falls back if it fails', 5.7]];
  for (const [ic, name, sub, y] of writers) {
    card(s, 7.1, y, 2.75, 0.75, { name: `${name} box` });
    s.addImage({ data: await icon(ic, HEX.accent1), x: 7.28, y: y + 0.17, w: 0.4, h: 0.4, altText: name, objectName: `${name} icon` });
    text(s, [{ text: name, options: { bold: true, breakLine: true } }, { text: sub, options: { color: MUTED, fontSize: 12 } }], { x: 7.8, y: y + 0.06, w: 2.0, h: 0.65, fontSize: 14, valign: 'middle' });
  }
  arrow(s, 6.68, 5.3, 0.39, -0.08, MUTED, 'AI to offline');
  arrow(s, 6.68, 5.55, 0.39, 0.45, MUTED, 'AI to Claude');
  const chips = [[I.link, '40 API endpoints'], [I.key, 'httpOnly cookie + roles'], [I.zap, '86 kB first load']];
  for (const [i, [ic, label]] of chips.entries()) {
    const y = 3.6 + i * 0.95;
    card(s, 10.2, y, 2.55, 0.75, { name: `Fact chip ${i + 1}` });
    s.addImage({ data: await icon(ic, HEX.accent1), x: 10.38, y: y + 0.17, w: 0.4, h: 0.4, altText: label, objectName: 'Chip icon' });
    text(s, label, { x: 10.9, y, w: 1.8, h: 0.75, fontSize: 14, bold: true, valign: 'middle' });
  }
  s.addNotes('The architecture is four simple layers. The browser runs a React app; it talks to an Express API that checks who you are, validates every input and applies the role rules; the API calls services where all the business logic lives (stock rules, KPIs, alerts, and since version 1.4 transfers, purchase-order drafts, import, notifications and the activity log); and the services read a database of eleven tables through Prisma: SQLite for development and PostgreSQL 16 in production. Version 1.4 added the AuditLog and Notification tables, and version 1.5 three more for the data sync and backorders. Sign-in now uses a secure httpOnly cookie, so the browser never stores the token. A scheduled job re-checks every item every five minutes to create or close alerts, and new high-severity alerts are sent as notifications. When it is switched on, a second job loads stock movements from the ERP or WMS every fifteen minutes. The AI service sits beside the API: it first picks the facts from the same services, then asks a writer, either the free offline assistant or Claude, to put them into words.');

  // ================= Security =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Security: every request is checked on the server', { placeholder: 'title' });
  const flow = [
    [I.logIn, C.accent1, 'Sign in', 'Email + password checked against a bcrypt hash'],
    [I.key, C.accent1, 'Cookie', 'Signed JWT in an httpOnly, SameSite cookie, 8 hours'],
    [I.lock, C.accent6, 'Verify', 'Middleware checks the cookie on every call'],
    [I.mapPin, C.accent6, 'Scope', 'Data limited to the locations this role may see'],
    [I.checkPlain, C.accent3, 'Respond', 'Validated input; errors in one safe format'],
  ];
  for (const [i, [ic, col, name, desc]] of flow.entries()) {
    const x = 0.6 + i * 2.47;
    await iconCircle(s, ic, x + 0.7, 1.55, 0.9, col, 'FFFFFF', name);
    text(s, `${i + 1}  ${name}`, { x, y: 2.6, w: 2.3, h: 0.42, fontSize: 18, bold: true, color: C.text2, align: 'center' });
    text(s, desc, { x: x + 0.1, y: 3.02, w: 2.1, h: 0.8, fontSize: 13, color: MUTED, align: 'center' });
    if (i < 4) arrow(s, x + 1.75, 2.0, 0.6, 0, MUTED, `Flow arrow ${i + 1}`);
  }
  const defences = [
    [I.shield, 'Passwords are stored only as bcrypt hashes'],
    [I.listChecks, 'Every input validated with Zod; bad input gets a clear 400'],
    [I.store, 'A manager who edits the URL still sees only their store (tested)'],
    [I.gauge, 'AI limited to 20 requests per user per minute'],
    [I.key, 'Page scripts cannot read the token; secrets live in .env'],
    [I.users, 'Only planners and the ops head resolve alerts, approve transfers, import'],
  ];
  for (const [i, [ic, label]] of defences.entries()) {
    const x = 0.6 + (i % 2) * 6.2;
    const y = 4.2 + Math.floor(i / 2) * 0.85;
    card(s, x, y, 5.95, 0.7, { name: `Defence ${i + 1}` });
    s.addImage({ data: await icon(ic, HEX.accent1), x: x + 0.2, y: y + 0.17, w: 0.36, h: 0.36, altText: label, objectName: 'Defence icon' });
    text(s, label, { x: x + 0.75, y, w: 5.05, h: 0.7, fontSize: 14, valign: 'middle' });
  }
  s.addNotes('Security is handled entirely on the server. When you sign in, your password is checked against a bcrypt hash; we never store plain passwords. You get a signed token valid for eight hours. Since version 1.4 it travels in an httpOnly, SameSite=Strict cookie, so it is never stored in the browser where page scripts could read it, and a new sign-out endpoint clears it; API clients and tests can still send it as a Bearer header. Every API call checks that token, then a scope function limits the data to the locations your role allows. So even if a store manager edits the web address to ask for another store, the server returns only their own; there is an automated test for exactly that. Inputs are validated, the AI is rate-limited, secrets live only in the environment file, and sign-ins, transfers, imports and exports are recorded in the activity log.');

  await divider(4, 'Part four: the data. How it is modelled, how the demo data was generated, and the rules that turn numbers into actions.');

  // ================= Data model =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Data model: eleven tables, one clear chain', { placeholder: 'title' });
  const BW = 3.65, BH = 1.95;
  const colX = [0.6, 4.85, 9.1];
  const rowY = [1.45, 3.75];
  const tables = [
    [0, 0, I.boxes, C.accent1, 'Product', 'sku · name · category · unit cost · unit price · supplier', '180 products in 6 categories'],
    [1, 0, I.layers, C.accent2, 'InventoryItem', 'on hand · reserved · reorder point · max stock', '2,253 rows; each store its own range'],
    [2, 0, I.bell, C.accent4, 'Alert', 'type · severity · status · resolved at', 'linked to one inventory item'],
    [0, 1, I.arrowsLR, C.accent6, 'StockMovement', 'type · signed quantity · date · reference', '+ in, − out: 2,14,034 rows'],
    [1, 1, I.mapPin, C.accent3, 'Location', 'name · type · city · region', '5 warehouses + 13 stores'],
    [2, 1, I.user, C.accent5, 'User', 'name · email · password hash · role', 'managers tied to one location'],
  ];
  for (const [c, r, ic, col, name, fields, count] of tables) {
    const x = colX[c], y = rowY[r];
    card(s, x, y, BW, BH, { name: `${name} table` });
    await iconCircle(s, ic, x + 0.25, y + 0.22, 0.55, col, 'FFFFFF', name);
    text(s, name, { x: x + 0.95, y: y + 0.22, w: 2.6, h: 0.55, fontSize: 18, bold: true, color: C.text2, valign: 'middle' });
    text(s, fields, { x: x + 0.25, y: y + 0.88, w: BW - 0.5, h: 0.6, fontSize: 13, color: MUTED });
    text(s, count, { x: x + 0.25, y: y + 1.5, w: BW - 0.5, h: 0.32, fontSize: 13, bold: true, color: col });
  }
  const link = (x, y, w, h, name) => s.addShape(S.LINE, { x, y, w, h, line: { color: HEX.dk2, width: 2, endArrowType: 'oval', beginArrowType: 'oval' }, objectName: name });
  link(4.25, 2.425, 0.6, 0, 'Product to InventoryItem');
  link(8.5, 2.425, 0.6, 0, 'InventoryItem to Alert');
  link(2.425, 3.4, 0, 0.35, 'Product to StockMovement');
  link(6.675, 3.4, 0, 0.35, 'Location to InventoryItem');
  link(4.25, 4.725, 0.6, 0, 'Location to StockMovement');
  link(8.5, 4.725, 0.6, 0, 'Location to User');
  // Supporting tables: two added in v1.4, three in v1.5
  const newTables = [
    [I.listChecks, C.accent1, 'v1.4', 'AuditLog · Notification', 'activity log; alert messages sent or kept in the outbox'],
    [I.refresh, C.accent6, 'v1.5', 'Backorder · SyncRun · SyncRejection', 'orders waiting for stock; sync history; refused rows'],
  ];
  for (const [i, [ic, col, rel, name, desc]] of newTables.entries()) {
    const x = 0.6 + i * 6.2;
    card(s, x, 5.95, 5.95, 0.75, { name: `${rel} tables` });
    await iconCircle(s, ic, x + 0.2, 6.08, 0.5, col, 'FFFFFF', name);
    text(s, [
      { text: rel + '  ', options: { bold: true, color: col, fontSize: 13 } },
      { text: name, options: { bold: true, color: C.text2, fontSize: 14, breakLine: true } },
      { text: desc, options: { color: MUTED } },
    ], { x: x + 0.85, y: 5.95, w: 4.95, h: 0.75, fontSize: 12, valign: 'middle' });
  }
  s.addNotes('The data model has eleven tables. Products and locations are the reference data. InventoryItem joins them: one row for each product a location stocks. The 5 warehouses stock all 180 products and each of the 13 stores carries its own range of 79 to 150, so there are 2,253 rows, holding on-hand, reserved, the reorder point and the maximum. Every change in stock is a StockMovement with a signed quantity, positive for stock in and negative for stock out, which lets me rebuild the stock level on any past day for the trend charts; approved transfers and stock imports are written as movements too, with TRF- and IMP- references. Alerts hang off an inventory item, and users carry a role, with store managers tied to one location. Version 1.4 added two supporting tables: AuditLog, the activity log of who did what and when, and Notification, which records every alert message sent by email or webhook or kept in the in-app outbox. Version 1.5 added three more: Backorder, for customer orders waiting for stock, and SyncRun and SyncRejection, which record every ERP or WMS sync run and every row it refused, with the reason.');

  // ================= Simulated data =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Realistic simulated data: 90 days of business', { placeholder: 'title' });
  const simStats = [['18', 'locations', C.accent3, I.mapPin], ['180', 'products', C.accent1, I.boxes], ['2,253', 'stock positions', C.accent2, I.layers], ['2,14,034', 'stock movements', C.accent6, I.arrowsLR]];
  for (const [i, [big, label, col, ic]] of simStats.entries()) {
    const x = 0.6 + (i % 2) * 3.05;
    const y = 1.5 + Math.floor(i / 2) * 1.95;
    card(s, x, y, 2.85, 1.8, { name: `${label} stat` });
    await iconCircle(s, ic, x + 0.25, y + 0.25, 0.55, col, 'FFFFFF', label);
    text(s, big, { x: x + 0.25, y: y + 0.85, w: 2.5, h: 0.55, fontSize: 30, bold: true, color: col });
    text(s, label, { x: x + 0.25, y: y + 1.35, w: 2.5, h: 0.32, fontSize: 14, bold: true });
  }
  card(s, 6.85, 1.5, 5.9, 3.7, { name: 'Movement chart card' });
  s.addChart(pres.charts.BAR, [{ name: 'Movements', labels: ['Outbound (sales)', 'Inbound (supplier)', 'Transfer', 'Adjustment'], values: [194192, 8818, 8780, 2244] }], {
    x: 7.0, y: 1.6, w: 5.6, h: 3.5, barDir: 'bar', barGapWidthPct: 50,
    chartColors: [HEX.accent1], showLegend: false,
    showTitle: true, title: 'Movements by type (90 days)', titleFontSize: 14, titleColor: HEX.dk1, titleFontFace: '+mn-lt',
    showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 12, dataLabelColor: HEX.dk1, dataLabelFontFace: '+mn-lt', dataLabelFormatCode: '#,##0',
    catAxisLabelColor: MUTED, catAxisLabelFontSize: 12, catAxisLabelFontFace: '+mn-lt', catAxisOrientation: 'maxMin',
    valAxisHidden: true, valAxisMaxVal: 240000, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
  });
  const simHow = [
    [I.refresh, 'Same data every run', 'A fixed random seed makes demos and tests repeatable'],
    [I.truck, 'Demand differs by place', 'Mumbai sells 2.0× the base rate, Kolkata 0.8×'],
    [I.calendar, 'Real-life patterns', 'Weekend peaks in stores, restocking, transfers and stock counts'],
  ];
  for (const [i, [ic, head, desc]] of simHow.entries()) {
    const x = 0.6 + i * 4.1;
    card(s, x, 5.45, 3.9, 1.25, { name: `${head} card` });
    s.addImage({ data: await icon(ic, HEX.accent1), x: x + 0.2, y: 5.7, w: 0.42, h: 0.42, altText: head, objectName: 'Sim icon' });
    text(s, [{ text: head, options: { bold: true, breakLine: true } }, { text: desc, options: { color: MUTED, fontSize: 12 } }], { x: x + 0.8, y: 5.5, w: 3.0, h: 1.15, fontSize: 14, valign: 'middle' });
  }
  s.addNotes('Since there was no live ERP connection, I wrote a simulation that generates 90 days of realistic business: 18 locations, 180 products and about 2.1 lakh stock movements, mostly daily sales, plus supplier deliveries, transfers between sites and stock-count adjustments. It uses a fixed seed, so every run gives the same data, which makes demos and tests repeatable. Demand varies by location and stores sell more at weekends, so the charts and alerts look like a real business. In version 1.4 the simulation also runs 30 unsaved warm-up days first and spreads stock-count corrections over the last 45 days, so the 90-day value trend runs smoothly from about 3.87 crore to 5.30 crore today, peaking near 5.99 crore on 4 December, with no crash at the start and no jump on the last day.');

  // ================= 8. Business rules =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Clear rules turn raw numbers into actions', { placeholder: 'title' });
  text(s, 'Read left to right: available stock (on hand minus reserved) rising  →', { x: 0.6, y: 3.68, w: 12.15, h: 0.3, fontSize: 12, italic: true, color: MUTED, align: 'center' });
  const segs = [
    ['Out of stock', C.accent4, 1.8, 'Nothing to sell · High severity'],
    ['Low', C.accent2, 3.1, 'At or below the reorder point · reorder now'],
    ['Healthy', C.accent3, 4.1, 'Between reorder point and max'],
    ['Overstock', C.accent5, 3.15, 'Above max stock · pause orders'],
  ];
  let sx = 0.6;
  segs.forEach(([name, col, w, rule], i) => {
    s.addShape(S.RECTANGLE, { x: sx, y: 1.9, w, h: 0.8, fill: { color: col }, line: { color: 'F8FAFC', width: 2 }, objectName: `${name} band` });
    text(s, name, { x: sx, y: 1.9, w, h: 0.8, fontSize: 18, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, rule, { x: sx + 0.1, y: 2.95, w: w - 0.2, h: 0.75, fontSize: 13, color: C.text1, align: 'center' });
    sx += w;
  });
  [[2.4, '0 available'], [5.5, 'reorder point'], [9.6, 'max stock']].forEach(([x, label]) => {
    s.addShape(S.LINE, { x, y: 1.8, w: 0, h: 1.0, line: { color: C.text1, width: 1.5, dashType: 'dash' }, objectName: `${label} marker` });
  });
  [[2.4, '0 available'], [5.5, 'reorder point'], [9.6, 'max stock']].forEach(([x, label]) => {
    s.addShape(S.ROUNDED_RECTANGLE, { x: x - 0.7, y: 1.52, w: 1.4, h: 0.3, rectRadius: 0.08, fill: { color: C.text1 }, line: { type: 'none' }, objectName: `${label} tag` });
    text(s, label, { x: x - 0.7, y: 1.52, w: 1.4, h: 0.3, fontSize: 11, bold: true, color: C.background1, align: 'center', valign: 'middle' });
  });
  const formulas = [
    [I.calendar, C.accent1, 'Days of cover', 'available ÷ average units sold per day (last 30 days)', '5,990 ÷ 313.0 = 19.1 days', 'Sugar 1kg, all 14 locations (but 0 at Lucknow Amausi)'],
    [I.cart, C.accent6, 'Suggested reorder', 'when at or below reorder point: refill to max, in packs of 5', '1,055 → 520 units', 'Sugar 1kg at Lucknow; only 520 after a 535-unit transfer'],
  ];
  for (const [i, [ic, col, name, formula, example, caption]] of formulas.entries()) {
    const x = 0.6 + i * 6.2;
    card(s, x, 4.0, 5.95, 2.65, { name: `${name} card` });
    await iconCircle(s, ic, x + 0.3, 4.3, 0.8, col, 'FFFFFF', name);
    text(s, name, { x: x + 1.3, y: 4.3, w: 4.4, h: 0.42, fontSize: 20, bold: true, color: C.text2 });
    text(s, formula, { x: x + 1.3, y: 4.75, w: 4.4, h: 0.6, fontSize: 14, color: MUTED, italic: true });
    text(s, example, { x: x + 0.3, y: 5.45, w: 5.4, h: 0.65, fontSize: 30, bold: true, color: col });
    text(s, caption, { x: x + 0.3, y: 6.12, w: 5.4, h: 0.35, fontSize: 12, color: MUTED });
  }
  s.addNotes('Every item gets one status from a simple scale. If nothing is available it is out of stock, which is always high severity. At or below its reorder point it is low. Above its maximum it is overstock. Alerts follow these rules automatically, and close themselves when the problem goes away. Two planning numbers help people act: days of cover, which is available stock divided by average daily sales, and a suggested reorder that refills to the maximum in supplier packs of five. For Sugar 1kg that is 19.1 days of cover overall, but the overall figure hides a stock-out at Lucknow Amausi Warehouse, which sells about 19.6 a day; that is why the product page also shows every location. The suggested order for Lucknow is 1,055 units. But Mumbai Central Warehouse holds 554 above its maximum, so the Transfers page suggests moving 535 units from Mumbai to Lucknow first, and the purchase-order draft then orders only the remaining 520.');

  // ================= KPIs and alerts =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Seven KPIs and an alert lifecycle that runs itself', { placeholder: 'title' });
  card(s, 0.6, 1.5, 5.95, 5.2, { name: 'KPI card' });
  text(s, 'Home KPIs (each vs 30 days ago)', { x: 0.9, y: 1.7, w: 5.4, h: 0.42, fontSize: 18, bold: true, color: C.text2 });
  const kpis = [
    ['SKUs in stock', 'products with stock on hand anywhere'],
    ['Total stock value', 'on hand × unit cost, in ₹'],
    ['Low-stock items', 'available at or below reorder point'],
    ['Out-of-stock items', 'nothing available to sell'],
    ['Overstock items', 'on hand above max stock'],
    ['Inventory turnover', 'cost of goods sold ÷ average stock value, per year'],
    ['Stockout rate (v1.5)', 'out-of-stock positions ÷ stocked positions: 5.3% today'],
  ];
  for (const [i, [head, def]] of kpis.entries()) {
    const y = 2.3 + i * 0.6;
    s.addShape(S.OVAL, { x: 0.9, y: y + 0.08, w: 0.42, h: 0.42, fill: { color: C.accent1 }, line: { type: 'none' }, objectName: `KPI ${i + 1} dot` });
    text(s, String(i + 1), { x: 0.9, y: y + 0.08, w: 0.42, h: 0.42, fontSize: 13, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, [{ text: head, options: { bold: true, breakLine: true } }, { text: def, options: { color: MUTED, fontSize: 12 } }], { x: 1.5, y, w: 4.9, h: 0.58, fontSize: 14 });
  }
  card(s, 6.85, 1.5, 5.9, 5.2, { name: 'Alert lifecycle card' });
  text(s, 'Alert lifecycle', { x: 7.15, y: 1.7, w: 5.3, h: 0.42, fontSize: 18, bold: true, color: C.text2 });
  const states = [['Open', C.accent4, 'created by the sync job'], ['Acknowledged', C.accent2, 'any role: "I\'m on it"'], ['Resolved', C.accent3, 'planner or ops head']];
  states.forEach(([name, col, who], i) => {
    const x = 7.15 + i * 1.85;
    s.addShape(S.ROUNDED_RECTANGLE, { x, y: 2.35, w: 1.6, h: 0.55, rectRadius: 0.12, fill: { color: col }, line: { type: 'none' }, objectName: `${name} state` });
    text(s, name, { x, y: 2.35, w: 1.6, h: 0.55, fontSize: 13, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, who, { x, y: 2.97, w: 1.6, h: 0.6, fontSize: 11, color: MUTED, align: 'center' });
    if (i < 2) arrow(s, x + 1.6, 2.625, 0.25, 0, MUTED, `State arrow ${i + 1}`);
  });
  const alertFacts = [
    [I.refresh, 'Every 5 minutes', 'the job creates new alerts, updates severity and closes alerts whose problem is gone; new High alerts are sent as notifications'],
    [I.clock, '24-hour cooldown', 'after a manual resolve, so an alert does not bounce back while stock is on its way'],
    [I.gauge, 'Severity', 'Out of stock: High · Low: High at ≤ half the reorder point, else Medium · Overstock: Medium above 1.5× max, else Low'],
  ];
  for (const [i, [ic, head, desc]] of alertFacts.entries()) {
    const y = 3.75 + i * 0.95;
    s.addImage({ data: await icon(ic, HEX.accent1), x: 7.15, y: y + 0.05, w: 0.38, h: 0.38, altText: head, objectName: 'Alert fact icon' });
    text(s, [{ text: head + ': ', options: { bold: true } }, { text: desc, options: { color: MUTED } }], { x: 7.7, y, w: 4.85, h: 0.9, fontSize: 13 });
  }
  s.addNotes('The Home page shows seven KPIs, each compared with 30 days ago so you can see the direction. Most are counts from the same stock rules; stock value is on-hand times unit cost; turnover is how many times a year we sell through our stock; and the stockout rate, added in version 1.5, is out-of-stock positions divided by stocked positions, 5.3 percent today against 0.4 percent 30 days ago. Alerts manage themselves: every five minutes a job checks every item, opens alerts for new problems, updates severity, and closes alerts that are no longer true. New alerts at or above the configured severity, High by default, are sent by email or chat webhook, or kept in an in-app outbox if no channel is set up. People acknowledge an alert to say they are on it, and a planner or the ops head resolves it. After a manual resolve there is a 24-hour cooldown, so the alert does not reappear while the reorder is on its way.');

  await divider(5, 'Part five: the GenAI assistant, and how I made sure it only tells the truth about our data.');

  // ================= 9. GenAI =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText("GenAI that can't make up numbers", { placeholder: 'title' });
  const pipe = [
    [I.scan, C.accent1, '1  Interpret', 'Rules find the intent, category, location and time window'],
    [I.database, C.accent6, '2  Fetch facts', "Only the user's permitted locations; up to 25 rows"],
    [I.bot, C.accent2, '3  Write', 'Offline assistant, or Claude with strict grounding rules'],
    [I.shield, C.accent3, '4  Show evidence', '"Based on N items" panel and a review-before-acting label'],
  ];
  for (const [i, [ic, col, name, desc]] of pipe.entries()) {
    const x = 0.6 + i * 3.1;
    await iconCircle(s, ic, x + 0.95, 1.5, 1.0, col, 'FFFFFF', name);
    text(s, name, { x, y: 2.6, w: 2.9, h: 0.42, fontSize: 18, bold: true, color: C.text2, align: 'center' });
    text(s, desc, { x: x + 0.1, y: 3.02, w: 2.7, h: 0.8, fontSize: 14, color: MUTED, align: 'center' });
    if (i < 3) arrow(s, x + 2.15, 2.0, 0.85, 0, MUTED, `Pipeline arrow ${i + 1}`);
  }
  card(s, 0.6, 4.1, 7.6, 2.6, { name: 'Example answer card' });
  s.addShape(S.ROUNDED_RECTANGLE, { x: 3.6, y: 4.3, w: 4.4, h: 0.5, rectRadius: 0.2, fill: { color: C.text2 }, line: { type: 'none' }, objectName: 'Question bubble' });
  text(s, 'Where do we have excess stock in electronics?', { x: 3.7, y: 4.3, w: 4.2, h: 0.5, fontSize: 13, color: C.background1, valign: 'middle', align: 'right' });
  text(s, [
    { text: '56 items are overstocked, with ₹26,94,520 held above max stock.', options: { bold: true, breakLine: true } },
    { text: 'Bluetooth Earbuds at Mumbai Central Warehouse: 434 on hand vs max 280 (₹2,00,200 above max) …', options: { color: MUTED } },
  ], { x: 0.85, y: 4.95, w: 7.1, h: 1.0, fontSize: 14 });
  s.addShape(S.ROUNDED_RECTANGLE, { x: 0.85, y: 6.05, w: 3.6, h: 0.42, rectRadius: 0.1, fill: { color: C.accent3, transparency: 88 }, line: { type: 'none' }, objectName: 'Evidence chip' });
  text(s, 'Based on 56 items · review before acting', { x: 0.95, y: 6.05, w: 3.45, h: 0.42, fontSize: 12, bold: true, color: C.accent3, valign: 'middle' });
  const aiFacts = [[I.wifiOff, 'Works fully offline: no key, no cost'], [I.undo, 'Falls back automatically if the LLM fails'], [I.ban, 'Off-topic questions politely declined'], [I.gauge, '20 requests per user per minute']];
  for (const [i, [ic, label]] of aiFacts.entries()) {
    const y = 4.1 + i * 0.67;
    card(s, 8.5, y, 4.25, 0.55, { name: `AI fact ${i + 1}` });
    s.addImage({ data: await icon(ic, HEX.accent1), x: 8.65, y: y + 0.11, w: 0.33, h: 0.33, altText: label, objectName: 'AI fact icon' });
    text(s, label, { x: 9.1, y, w: 3.55, h: 0.55, fontSize: 14, valign: 'middle' });
  }
  s.addNotes('The GenAI part is designed so the AI cannot invent numbers. Step one, simple rules work out what the question is about. Step two, the server fetches only the matching facts, and only for locations this user may see. Step three, a writer puts them into words: the free offline assistant, or Claude with strict rules. Step four, every answer shows the exact data it used, plus a review-before-acting label. Here is a real answer: 56 overstocked electronics items, every number traceable to the data panel. It works offline, falls back if the LLM fails, and declines off-topic questions.');

  // ================= AI safety =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Two writers, one set of strict rules', { placeholder: 'title' });
  card(s, 0.6, 1.5, 5.95, 5.2, { name: 'Rules card' });
  text(s, 'Rules the Claude writer must follow', { x: 0.9, y: 1.7, w: 5.4, h: 0.42, fontSize: 18, bold: true, color: C.text2 });
  const aiRules = [
    'Use only the inventory data sent with the question',
    'Never invent products, quantities, dates or amounts',
    'If the data cannot answer it, say so and point to a page',
    'Politely decline questions that are not about inventory',
    'Short answer first, then at most 6 bullets',
    'The question cannot change these rules',
  ];
  for (const [i, rule] of aiRules.entries()) {
    const y = 2.3 + i * 0.7;
    s.addImage({ data: await icon(I.shield, HEX.accent3), x: 0.9, y: y + 0.08, w: 0.36, h: 0.36, altText: 'Rule', objectName: 'Rule icon' });
    text(s, rule, { x: 1.45, y, w: 4.9, h: 0.52, fontSize: 14, valign: 'middle' });
  }
  // provider switch diagram
  card(s, 6.85, 1.5, 5.9, 3.35, { name: 'Provider card' });
  text(s, 'Which writer answers?', { x: 7.15, y: 1.7, w: 5.3, h: 0.42, fontSize: 18, bold: true, color: C.text2 });
  const prov = [
    [I.bot, C.accent1, 'AI_PROVIDER = mock (default)', 'Offline assistant: templates over the facts, free, instant'],
    [I.sparkles, C.accent2, 'AI_PROVIDER = llm + API key', 'Claude (claude-opus-5-5) writes the answer from the same facts'],
  ];
  for (const [i, [ic, col, head, desc]] of prov.entries()) {
    const y = 2.3 + i * 1.12;
    await iconCircle(s, ic, 7.15, y, 0.6, col, 'FFFFFF', head);
    text(s, [{ text: head, options: { bold: true, breakLine: true, fontFace: 'Consolas', fontSize: 13 } }, { text: desc, options: { color: MUTED } }], { x: 7.95, y: y - 0.05, w: 4.6, h: 0.95, fontSize: 13 });
  }
  card(s, 6.85, 5.05, 5.9, 1.65, { fill: C.accent2, transparency: 88, noLine: true, noShadow: true, name: 'Fallback box' });
  s.addImage({ data: await icon(I.undo, 'B45309'), x: 7.1, y: 5.3, w: 0.5, h: 0.5, altText: 'Fallback', objectName: 'Fallback icon' });
  text(s, [{ text: 'Never a dead end: ', options: { bold: true } }, { text: 'if Claude fails or is unavailable, the offline assistant answers instead and the screen says which writer was used.' }], { x: 7.8, y: 5.05, w: 4.8, h: 1.65, fontSize: 14, valign: 'middle' });
  s.addNotes('There are two writers. By default the offline assistant writes answers from templates, which is free and instant and needs no internet. With an API key and AI_PROVIDER set to llm, Claude writes the answer instead, from exactly the same facts, under strict rules: use only the data given, never invent numbers, say when the data is not enough, decline off-topic questions, and treat the question as a question only, so nobody can talk it out of its rules. If Claude fails for any reason, the offline assistant answers and the page shows which writer was used.');

  await divider(6, 'Part six: quality and delivery. The API, the tests, the proof that the numbers are right, and how to run and hand it over.');

  // ================= API =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('40 API endpoints, each with clear access rules', { placeholder: 'title' });
  const api = [
    ['POST', '/auth/login', 'Sign in, set the cookie'],
    ['GET', '/auth/me', 'Restore a session'],
    ['GET', '/dashboard/kpis', 'KPI cards + top 5 at risk'],
    ['GET', '/dashboard/trends', 'Trend and breakdown charts'],
    ['GET', '/inventory', 'Filter, sort, paginate'],
    ['GET', '/inventory/export', 'CSV of the filtered view'],
    ['GET', '/products/:id', 'Product and stock per location'],
    ['GET', '/products/:id/movements', 'Movement history'],
    ['GET', '/alerts', 'Alerts + summary counts'],
    ['PATCH', '/alerts/:id', 'Acknowledge or resolve'],
    ['GET', '/locations', 'Locations you may see'],
    ['GET', '/categories', 'Product categories'],
    ['GET', '/ai/status', 'Active AI writer'],
    ['POST', '/ai/summary', 'Daily inventory summary'],
    ['POST', '/ai/ask', 'Answer a question'],
    ['GET', '/health', 'Database, version, uptime'],
    // added in v1.5 (shaded)
    ['GET', '/products/:id/forecast', '28-day forecast + levels', true],
    ['POST', '/inventory/:id/apply-forecast', 'Apply suggested levels', true],
    ['GET', '/backorders', 'Open backorders + summary', true],
    ['POST', '/backorders/:id/fulfil', 'Fulfil a backorder now', true],
    // added in v1.4
    ['POST', '/auth/logout', 'Sign out, clear the cookie'],
    ['GET', '/inventory/export.xlsx', 'Excel of the filtered view'],
    ['GET', '/transfers/suggestions', 'Suggested transfers'],
    ['POST', '/transfers', 'Approve a transfer'],
    ['GET', '/purchase-orders/draft', 'Draft POs by supplier'],
    ['GET', '/purchase-orders/draft.xlsx', 'Draft POs as Excel'],
    ['GET', '/purchase-orders/draft.csv', 'Draft POs as CSV'],
    ['GET', '/notifications', 'Sent and outbox messages'],
    ['GET', '/notifications/settings', 'Configured channels'],
    ['POST', '/notifications/test', 'Send a test message'],
    ['GET', '/audit', 'Activity log'],
    ['GET', '/import/template.csv', 'Import template'],
    ['POST', '/import/stock', 'Preview or apply an import'],
    ['GET', '/analytics/aging', 'Stock ageing, slow movers'],
    ['GET', '/analytics/regions', 'Value and health by region'],
    ['GET', '/status/freshness', 'When data last changed'],
    // added in v1.5 (shaded)
    ['GET', '/sync/status', 'Sync on or off, last success', true],
    ['GET', '/sync/runs', 'Sync run history', true],
    ['GET', '/sync/rejections', 'Refused rows + reason', true],
    ['POST', '/sync/run', 'Run one sync now', true],
  ];
  const methodColor = { GET: HEX.accent3, POST: HEX.accent1, PATCH: 'B45309' };
  const apiTable = (rows, heading) => [
    [hdrCell('Method'), hdrCell(heading), hdrCell('Purpose')],
    ...rows.map(([m, p, d, v15]) => {
      const fill = v15 ? { fill: { color: 'FEF3C7' } } : {};
      return [
        { text: m, options: { bold: true, color: methodColor[m], ...fill } },
        { text: p, options: { fontFace: 'Consolas', color: HEX.dk1, fontSize: 9, ...fill } },
        { text: d, options: { color: HEX.dk1, ...fill } },
      ];
    }),
  ];
  const tableOpts = (x) => ({ x, y: 1.35, w: 5.95, colW: [0.7, 2.7, 2.55], fontSize: 10.5, rowH: 0.24, border: { type: 'solid', color: BORDER, pt: 0.75 }, fill: { color: HEX.lt1 }, margin: [0, 0.08, 0, 0.08], valign: 'middle', objectName: 'API table' });
  s.addTable(apiTable(api.slice(0, 20), 'Endpoint (core)'), tableOpts(0.6));
  s.addTable(apiTable(api.slice(20), 'Endpoint (new in v1.4)'), tableOpts(6.8));
  text(s, 'Shaded: new in v1.5  ·  all under /api  ·  JSON in and out  ·  errors always { error: { code, message } }  ·  full reference in docs/API.md and docs/openapi.json', { x: 0.6, y: 6.5, w: 12.15, h: 0.35, fontSize: 12, color: MUTED, align: 'center' });
  s.addNotes('The server exposes 40 documented endpoints, all under /api: the 16 core ones on the left; the 16 added in version 1.4 on the right, for sign-out, Excel export, transfers, purchase-order drafts, notifications, the activity log, stock import, the ageing and regions analytics and data freshness; and, shaded, the 8 added in version 1.5 for the forecast, backorders and the data sync. Health now also checks the database. Inventory, export, KPIs and trends also take a region filter, and trends and product movements a 30, 60 or 90-day window or any custom date range. Each endpoint checks the sign-in cookie and applies the location scope, so the same endpoint returns different data to a manager and to a planner. Errors always come back in one format with a code and a message, so the front end can show a helpful message. The full reference is in docs/API.md and docs/openapi.json.');

  // ================= 10. By the numbers =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Live snapshot: ₹5.30 Cr of stock across 18 locations', { placeholder: 'title' });
  const cats = ['Apparel', 'Beverages & Snacks', 'Electronics', 'Grocery', 'Home & Kitchen', 'Personal Care'];
  const health = {
    Healthy: [270, 260, 255, 277, 257, 254], Low: [43, 52, 43, 43, 53, 45], 'Out of stock': [23, 22, 14, 17, 27, 17], Overstock: [35, 54, 56, 49, 44, 43],
  };
  card(s, 0.6, 1.5, 7.75, 5.2, { name: 'Chart card' });
  s.addChart(pres.charts.BAR, Object.entries(health).map(([name, values]) => ({ name, labels: cats, values })), {
    x: 0.8, y: 1.65, w: 7.35, h: 4.95, barDir: 'col', barGrouping: 'stacked', barGapWidthPct: 60,
    chartColors: [HEX.accent3, HEX.accent2, HEX.accent4, HEX.accent5],
    showTitle: true, title: 'Stock health by category (items)', titleFontSize: 14, titleColor: HEX.dk1, titleFontFace: '+mn-lt',
    showLegend: true, legendPos: 'b', legendFontSize: 12, legendFontFace: '+mn-lt', legendColor: MUTED,
    catAxisLabelColor: MUTED, catAxisLabelFontSize: 12, catAxisLabelFontFace: '+mn-lt',
    valAxisLabelColor: MUTED, valAxisLabelFontSize: 11, valAxisLabelFontFace: '+mn-lt', valAxisMaxVal: 400, valAxisMajorUnit: 50,
    valGridLine: { color: BORDER, size: 0.75 }, catGridLine: { style: 'none' },
    showValue: false,
  });
  const tiles = [['1,573', 'Healthy', C.accent3, I.check], ['279', 'Low stock', C.accent2, I.layers], ['120', 'Out of stock', C.accent4, I.packageX], ['281', 'Overstock', C.accent5, I.packagePlus]];
  for (const [i, [big, label, col, ic]] of tiles.entries()) {
    const x = 8.65 + (i % 2) * 2.1;
    const y = 1.5 + Math.floor(i / 2) * 2.35;
    card(s, x, y, 1.95, 2.15, { name: `${label} tile` });
    await iconCircle(s, ic, x + 0.25, y + 0.25, 0.6, col, 'FFFFFF', label);
    text(s, big, { x: x + 0.25, y: y + 0.95, w: 1.6, h: 0.7, fontSize: 36, bold: true, color: col });
    text(s, label, { x: x + 0.25, y: y + 1.62, w: 1.65, h: 0.35, fontSize: 14, bold: true });
  }
  text(s, '2,253 stock positions · data as of 17 Dec 2026 (demo dataset)', { x: 8.65, y: 6.3, w: 4.1, h: 0.35, fontSize: 12, color: MUTED });
  s.addNotes('Here is a live snapshot from the demo data: about 5.30 crore rupees of stock across eighteen locations and 2,253 stock positions. The five warehouses stock all 180 products; each of the 13 stores carries its own range. 1,573 are healthy, 279 low, 120 out of stock and 281 overstocked. The chart shows where the problems sit: Home & Kitchen has the most out-of-stock items, while Electronics carries the most overstock. Home adds two new views on the same data: stock ageing, with 19.9 days of inventory and about 73 lakh rupees tied up in slow stock, and a regions summary. Note: re-check these figures on the day; some KPIs depend on the current date.');

  // ================= Testing =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Testing at every layer: 368 automated tests', { placeholder: 'title' });
  const suites = [
    [I.server, C.accent1, '262', 'server tests', 'Vitest + Supertest: stock rules, KPIs, alerts, AI, sync, backorders, and every endpoint for every role'],
    [I.monitor, C.accent6, '106', 'client tests', 'Testing Library + axe: Home, transfers, backorders, data sync and other pages, and accessibility'],
  ];
  for (const [i, [ic, col, big, label, desc]] of suites.entries()) {
    const y = 1.5 + i * 2.6;
    card(s, 0.6, y, 5.0, 2.35, { name: `${label} card` });
    await iconCircle(s, ic, 0.9, y + 0.3, 0.75, col, 'FFFFFF', label);
    text(s, big, { x: 1.85, y: y + 0.22, w: 1.6, h: 0.9, fontSize: 44, bold: true, color: col, valign: 'middle' });
    text(s, label, { x: 3.05, y: y + 0.22, w: 2.4, h: 0.9, fontSize: 18, bold: true, valign: 'middle' });
    text(s, desc, { x: 0.9, y: y + 1.2, w: 4.5, h: 1.0, fontSize: 14, color: MUTED });
  }
  card(s, 5.9, 1.5, 6.85, 4.95, { name: 'Protects card' });
  text(s, 'What the tests protect', { x: 6.2, y: 1.7, w: 6.3, h: 0.42, fontSize: 18, bold: true, color: C.text2 });
  const protects = [
    'A store manager never sees another store\'s data',
    'Status boundaries: 0, the reorder point and max stock',
    'KPI maths matches hand-calculated values',
    'Alerts open, update, auto-close and respect the cooldown',
    'AI answers use only fetched facts; off-topic declined; fallback works',
    'Every page passes automated accessibility checks',
    'Transfers balance; bad imports and sync rows are never applied',
  ];
  for (const [i, item] of protects.entries()) {
    const y = 2.3 + i * 0.6;
    s.addImage({ data: await icon(I.checkPlain, HEX.accent3), x: 6.2, y: y + 0.07, w: 0.32, h: 0.32, altText: 'Covered', objectName: 'Covered icon' });
    text(s, item, { x: 6.7, y, w: 5.9, h: 0.46, fontSize: 14, valign: 'middle' });
  }
  text(s, [{ text: 'npm run test', options: { fontFace: 'Consolas', bold: true, color: C.text2 } }, { text: '  runs all of them  ·  ', options: { color: MUTED } }, { text: 'npm run typecheck', options: { fontFace: 'Consolas', bold: true, color: C.text2 } }, { text: '  strict TypeScript, 0 errors', options: { color: MUTED } }], { x: 0.6, y: 6.6, w: 12.15, h: 0.3, fontSize: 12, align: 'center' });
  s.addNotes('Testing happens at every layer. On the server, 262 tests cover the business rules, the KPI maths, alerts and the AI, plus API tests that call every endpoint as every role, including transfers, purchase orders, import, notifications, the activity log, and since version 1.5 the data sync, backorders and the forecast, and an OpenAPI contract check. All 262 server tests also pass on PostgreSQL 16.6. On the client, 106 tests cover the pages, including Home, transfers, import, backorders and data sync, the components and accessibility. Most importantly, the tests protect the things that would hurt trust: data leaking between stores, wrong status at the boundaries, wrong KPI maths, transfers that do not balance, a bad import or bad sync rows being applied, and an AI that makes things up. One command runs them all.');

  // ================= 11. Quality =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Proven numbers, tested code', { placeholder: 'title' });
  const qstats = [
    [I.test, C.accent1, '368/368', 'automated tests passing'],
    [I.scale, C.accent3, '29/29', 'reconciliation checks, 0 variance'],
    [I.access, C.accent6, '0', 'accessibility violations (WCAG 2.2 AA)'],
    [I.zap, C.accent2, '−58%', 'smaller first download'],
  ];
  for (const [i, [ic, col, big, label]] of qstats.entries()) {
    const x = 0.6 + i * 3.1;
    card(s, x, 1.5, 2.85, 2.05, { name: `Quality stat ${i + 1}` });
    await iconCircle(s, ic, x + 0.25, 1.75, 0.65, col, 'FFFFFF', label);
    text(s, big, { x: x + 1.0, y: 1.72, w: 1.8, h: 0.75, fontSize: 32, bold: true, color: col, valign: 'middle' });
    text(s, label, { x: x + 0.25, y: 2.6, w: 2.45, h: 0.8, fontSize: 14, color: MUTED });
  }
  const hdr = (t, align = 'left') => ({ text: t, options: { bold: true, color: HEX.lt1, fill: { color: HEX.dk2 }, align } });
  const row = (cells) => cells.map((t, j) => ({ text: t, options: { align: j === 0 ? 'left' : 'right', color: HEX.dk1 } }));
  s.addTable([
    [hdr('Reconciliation check'), hdr('Dashboard', 'right'), hdr('Database (SQL)', 'right'), hdr('Variance', 'right')],
    row(['Total stock value', '₹5,29,56,461', '₹5,29,56,461', '0']),
    row(['Out-of-stock items', '120', '120', '0']),
    row(['Bengaluru value (manager view)', '₹33,27,551', '₹33,27,551', '0']),
    row(['Open alerts', '468', '468', '0']),
  ], { x: 0.6, y: 3.85, w: 7.6, colW: [2.9, 1.6, 1.8, 1.3], fontSize: 14, rowH: 0.48, border: { type: 'solid', color: BORDER, pt: 0.75 }, fill: { color: HEX.lt1 }, margin: [0, 0.12, 0, 0.12], valign: 'middle', objectName: 'Reconciliation table' });
  card(s, 8.5, 3.85, 4.25, 1.25, { name: 'Bugs card' });
  s.addImage({ data: await icon(I.bug, HEX.accent4), x: 8.7, y: 4.07, w: 0.5, h: 0.5, altText: 'Bugs', objectName: 'Bug icon' });
  text(s, [{ text: '11 bugs logged, 10 fixed', options: { bold: true, breakLine: true } }, { text: '0 open critical or high', options: { color: MUTED } }], { x: 9.35, y: 3.95, w: 3.3, h: 1.05, fontSize: 15, valign: 'middle' });
  card(s, 8.5, 5.25, 4.25, 1.25, { name: 'Fresh install card' });
  s.addImage({ data: await icon(I.rocket, HEX.accent1), x: 8.7, y: 5.47, w: 0.5, h: 0.5, altText: 'Fresh install', objectName: 'Rocket icon' });
  text(s, [{ text: 'Fresh-machine test passed', options: { bold: true, breakLine: true } }, { text: 'install → seed → test → build → run', options: { color: MUTED } }], { x: 9.35, y: 5.35, w: 3.3, h: 1.05, fontSize: 15, valign: 'middle' });
  s.addNotes('A dashboard is only useful if people trust its numbers, so I proved them. 368 automated tests pass: 262 on the server and 106 in the browser app, and the server tests also pass on PostgreSQL. I compared what the dashboard reports with independent SQL queries on the database: all 29 checks match with zero variance, including all 18 locations and the manager-only view. Accessibility checks report zero violations, and the first page loads 58 percent less code after optimisation. 11 bugs were logged during the build; 10 are fixed and none of the open ones are critical. Finally, a completely fresh copy installed, seeded, tested, built and ran without problems.');

  // ================= How to run =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Run it on any machine in three commands', { placeholder: 'title' });
  const runSteps = [
    ['1', 'Install', 'npm install', 'Installs both apps and creates server/.env from the example'],
    ['2', 'Seed', 'npm run seed', 'Builds the database with 90 days of simulated data'],
    ['3', 'Start', 'npm run dev', 'API on port 4000, web app on http://localhost:5173'],
  ];
  for (const [i, [n, name, cmd, desc]] of runSteps.entries()) {
    const x = 0.6 + i * 4.125;
    card(s, x, 1.5, 3.9, 2.9, { name: `Run step ${n}` });
    s.addShape(S.OVAL, { x: x + 0.3, y: 1.75, w: 0.6, h: 0.6, fill: { color: C.accent1 }, line: { type: 'none' }, objectName: `Step ${n} circle` });
    text(s, n, { x: x + 0.3, y: 1.75, w: 0.6, h: 0.6, fontSize: 20, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, name, { x: x + 1.1, y: 1.75, w: 2.6, h: 0.6, fontSize: 20, bold: true, color: C.text2, valign: 'middle' });
    s.addShape(S.ROUNDED_RECTANGLE, { x: x + 0.3, y: 2.6, w: 3.3, h: 0.6, rectRadius: 0.08, fill: { color: '0F172A' }, line: { type: 'none' }, objectName: `Step ${n} command` });
    text(s, [{ text: '> ', options: { color: HEX.accent2 } }, { text: cmd, options: { color: 'E2E8F0' } }], { x: x + 0.45, y: 2.6, w: 3.1, h: 0.6, fontSize: 16, fontFace: 'Consolas', valign: 'middle' });
    text(s, desc, { x: x + 0.3, y: 3.35, w: 3.3, h: 0.9, fontSize: 14, color: MUTED });
    if (i < 2) arrow(s, x + 3.92, 2.9, 0.2, 0, MUTED, `Run arrow ${n}`);
  }
  const runTips = [
    [I.users, 'Demo sign-in', 'Type a demo login (listed in the README) for the Planner, the Bengaluru Store Manager or the Ops Head'],
    [I.refresh, 'Upgrading from 1.4', 'npm install, then npm run seed; to watch the data sync, set SYNC_SOURCE=simulated in server/.env'],
    [I.sparkles, 'Turn on Claude', 'Set AI_PROVIDER=llm and ANTHROPIC_API_KEY in server/.env, then restart'],
    [I.terminal, 'On Windows', 'If PowerShell blocks npm, type npm.cmd instead; stop the app before re-seeding'],
  ];
  for (const [i, [ic, head, desc]] of runTips.entries()) {
    const y = 4.6 + i * 0.56;
    s.addImage({ data: await icon(ic, HEX.accent1), x: 0.65, y: y + 0.07, w: 0.36, h: 0.36, altText: head, objectName: 'Tip icon' });
    text(s, [{ text: head + ':  ', options: { bold: true } }, { text: desc, options: { color: MUTED } }], { x: 1.2, y, w: 11.5, h: 0.5, fontSize: 14, valign: 'middle' });
  }
  s.addNotes('Running the project needs Node 20 or later and three commands: npm install, npm run seed, npm run dev. Then open localhost:5173 and sign in with a demo login from the README; they are not shown on the login page. If you already had version 1.4, run npm install and then npm run seed, which applies the version 1.5 migration and adds the demo backorders; all other demo figures stay the same. The data sync is off by default; set SYNC_SOURCE=simulated in server/.env to watch it load a simulated feed, and see docs/DEPLOYMENT.md for PostgreSQL and Docker. To send alert notifications, set SMTP_URL, ALERT_EMAIL_FROM and ALERT_EMAIL_TO, or ALERT_WEBHOOK_URL, in server/.env; without them alerts wait in the in-app outbox. To switch on the real Claude writer, add an API key to server/.env. On Windows, if PowerShell refuses to run npm, use npm.cmd; and stop the app before re-seeding, because Windows locks the database file while it is open. I tested this on a fresh machine from scratch.');

  // ================= Documentation =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Documented for handover: technical docs plus 9 deliverables', { placeholder: 'title' });
  card(s, 0.6, 1.5, 4.3, 5.2, { name: 'Technical docs card' });
  await iconCircle(s, I.code, 0.9, 1.75, 0.65, C.accent1, 'FFFFFF', 'Technical docs');
  text(s, 'For developers', { x: 1.75, y: 1.75, w: 3.0, h: 0.65, fontSize: 18, bold: true, color: C.text2, valign: 'middle' });
  const techDocs = [['README.md', 'setup, scripts, demo accounts'], ['ARCHITECTURE.md', 'layers, decisions, diagrams'], ['API.md', 'every endpoint with examples'], ['AI_FEATURE.md', 'how the assistant works'], ['REVIEW_CHECKLIST.md', 'what to check in a code review'], ['DEPLOYMENT.md', 'PostgreSQL, Docker, HTTPS, backups']];
  for (const [i, [f, d]] of techDocs.entries()) {
    const y = 2.6 + i * 0.67;
    text(s, [{ text: f, options: { bold: true, fontFace: 'Consolas', fontSize: 13, breakLine: true, color: C.text2 } }, { text: d, options: { color: MUTED } }], { x: 0.9, y, w: 3.85, h: 0.7, fontSize: 13 });
  }
  const deliverables = ['Project charter', 'Requirements + KPI dictionary', 'Data dictionary + sync', 'UI dashboard spec', 'Status + risk log', 'QA plan + reconciliation', 'Handover runbook', 'User manual', 'Final report + deck'];
  for (const [i, name] of deliverables.entries()) {
    const x = 5.2 + (i % 3) * 2.55;
    const y = 1.5 + Math.floor(i / 3) * 1.77;
    card(s, x, y, 2.4, 1.6, { name: `Deliverable ${i + 1}` });
    text(s, String(i + 1).padStart(2, '0'), { x: x + 0.22, y: y + 0.18, w: 1, h: 0.5, fontSize: 24, bold: true, color: C.accent2 });
    s.addImage({ data: await icon(I.file, HEX.accent1), x: x + 1.83, y: y + 0.22, w: 0.35, h: 0.35, altText: 'Document', objectName: 'Doc icon' });
    text(s, name, { x: x + 0.22, y: y + 0.75, w: 2.0, h: 0.7, fontSize: 14, bold: true, color: C.text1 });
  }
  s.addNotes('Everything is documented for handover. Developers get the README, an architecture document, a full API reference, an explanation of the AI feature, a review checklist, and since version 1.5 a deployment guide for PostgreSQL and Docker. On top of that are the nine internship deliverables, from the project charter and requirements to the QA plan with the reconciliation, a handover runbook, a user manual, and the final report. They are all in the docs folder of the repository.');

  // ================= 12. Journey =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Four weeks from idea to handover', { placeholder: 'title' });
  const weeks = [
    ['Setup and requirements', 'Charter, SRS, project tooling'],
    ['Data model and simulation', '90 days of realistic movements'],
    ['API, login, role security', 'Secure REST API with tests'],
    ['Design system and shell', 'Reusable, accessible components'],
    ['Core pages', 'Dashboard, inventory, product'],
    ['Alerts and offline AI', 'Automatic alerts; grounded answers'],
    ['Claude provider and polish', 'Fallbacks, speed, accessibility'],
    ['QA, docs and handover', 'Reconciliation, manuals, demo'],
  ];
  // 8 nodes spread so every card (2.5" wide) stays inside the 0.6" margins.
  const CW = 2.5;
  const first = 0.6 + CW / 2;
  const step = (W - 0.6 - CW / 2 - first) / 7;
  s.addShape(S.LINE, { x: first, y: 3.95, w: step * 7, h: 0, line: { color: C.accent1, width: 3 }, objectName: 'Timeline' });
  weeks.forEach(([name, desc], i) => {
    const cx = first + i * step;
    const up = i % 2 === 0;
    s.addShape(S.OVAL, { x: cx - 0.3, y: 3.65, w: 0.6, h: 0.6, fill: { color: i === 7 ? C.accent2 : C.accent1 }, line: { color: 'F8FAFC', width: 3 }, objectName: `Week ${i + 1} node` });
    text(s, `W${Math.floor(i / 2) + 1}`, { x: cx - 0.3, y: 3.65, w: 0.6, h: 0.6, fontSize: 13, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    const y = up ? 1.5 : 4.5;
    card(s, cx - CW / 2, y, CW, 1.85, { name: `Week ${i + 1} card` });
    text(s, `Week ${Math.floor(i / 2) + 1}`, { x: cx - CW / 2 + 0.15, y: y + 0.15, w: CW - 0.3, h: 0.3, fontSize: 12, bold: true, color: i === 7 ? C.accent2 : C.accent1 });
    text(s, name, { x: cx - CW / 2 + 0.15, y: y + 0.45, w: CW - 0.3, h: 0.7, fontSize: 15, bold: true, color: C.text2 });
    text(s, desc, { x: cx - CW / 2 + 0.15, y: y + 1.12, w: CW - 0.3, h: 0.65, fontSize: 13, color: MUTED });
    s.addShape(S.LINE, { x: cx, y: up ? 3.35 : 4.25, w: 0, h: up ? 0.3 : 0.25, line: { color: BORDER, width: 1.5 }, objectName: `Week ${i + 1} connector` });
  });
  s.addNotes('This is how the four weeks went, two milestones a week. Week one set up the project and built a realistic 90-day dataset. Week two delivered the secure API and the design system. Week three built the core pages, the alerts and the offline AI assistant. Week four added the Claude provider and polish, then quality assurance, documentation and handover.');

  await divider(7, 'Part seven: what I learned, the impact so far, and what should come next.');

  // ================= Lessons =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Challenges I hit, and what they taught me', { placeholder: 'title' });
  const lessons = [
    [I.scale, C.accent1, 'Trusting the numbers', 'Dashboard, alerts and AI could each count "low stock" differently.', 'One shared rules module, then a reconciliation against raw SQL.', 'Put each business rule in exactly one place.'],
    [I.sparkles, C.accent2, 'AI that might make things up', 'A language model can sound confident and be wrong.', 'Fetch the facts first, send only those, and show them with the answer.', 'Ground AI in data and let people check it.'],
    [I.logIn, C.accent4, 'Sign-in failed for some users', 'Emails typed with capitals did not match stored ones.', 'Lower-case emails when saving and when signing in.', 'Clean up data at the boundary, once.'],
    [I.terminal, C.accent6, 'Setup broke on Windows', 'PowerShell blocked npm; the open app locked the database file.', 'Used npm.cmd, stopped the app before re-seeding, wrote it in the runbook.', 'Test setup on a fresh machine early.'],
  ];
  for (const [i, [ic, col, head, problem, fix, lesson]] of lessons.entries()) {
    const x = 0.6 + (i % 2) * 6.2;
    const y = 1.5 + Math.floor(i / 2) * 2.65;
    card(s, x, y, 5.95, 2.45, { name: `Lesson ${i + 1}` });
    await iconCircle(s, ic, x + 0.25, y + 0.25, 0.6, col, 'FFFFFF', head);
    text(s, head, { x: x + 1.05, y: y + 0.25, w: 4.7, h: 0.6, fontSize: 18, bold: true, color: C.text2, valign: 'middle' });
    text(s, [
      { text: 'Problem: ', options: { bold: true } }, { text: problem, options: { color: MUTED, breakLine: true } },
      { text: 'Fix: ', options: { bold: true } }, { text: fix, options: { color: MUTED } },
    ], { x: x + 0.25, y: y + 0.95, w: 5.45, h: 0.95, fontSize: 13 });
    s.addShape(S.ROUNDED_RECTANGLE, { x: x + 0.25, y: y + 1.9, w: 5.45, h: 0.4, rectRadius: 0.08, fill: { color: col, transparency: 88 }, line: { type: 'none' }, objectName: 'Lesson chip' });
    text(s, [{ text: 'Lesson: ', options: { bold: true } }, { text: lesson }], { x: x + 0.38, y: y + 1.9, w: 5.25, h: 0.4, fontSize: 13, valign: 'middle' });
  }
  s.addNotes('Four challenges taught me the most. First, trust: if the dashboard, the alerts and the AI each calculated "low stock" separately they would drift apart, so I put the rule in one place and then proved the numbers against raw SQL. Second, AI hallucination: the fix was to fetch facts first and show them with every answer. Third, a real bug: users typing their email with capitals could not sign in, fixed by normalising emails. Fourth, setup problems on Windows, which taught me to test installation on a clean machine early and write the fixes in the runbook.');

  // ================= 13. Impact and next =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: SEC });
  s.addText('Impact today, and what comes next', { placeholder: 'title' });
  card(s, 0.6, 1.5, 5.9, 4.35, { name: 'Delivered card' });
  text(s, 'Delivered today', { x: 0.9, y: 1.7, w: 5.3, h: 0.45, fontSize: 20, bold: true, color: C.text2 });
  const delivered = [
    ['2,253 stock positions in one view', 'filtered by role and region, across 18 locations'],
    ['Reports in one click', 'CSV, Excel, and a one-page report to print or PDF'],
    ['Problems surface automatically', '680 active alerts; high ones by email or chat'],
    ['From alert to action', 'transfers, PO drafts, backorders, an activity log'],
  ];
  for (const [i, [head, sub]] of delivered.entries()) {
    const y = 2.3 + i * 0.85;
    s.addImage({ data: await icon(I.check, HEX.accent3), x: 0.9, y: y + 0.05, w: 0.42, h: 0.42, altText: 'Done', objectName: 'Delivered icon' });
    text(s, [{ text: head, options: { bold: true, breakLine: true } }, { text: sub, options: { color: MUTED, fontSize: 13 } }], { x: 1.5, y, w: 4.8, h: 0.75, fontSize: 15 });
  }
  card(s, 6.85, 1.5, 5.9, 4.35, { name: 'Roadmap card' });
  text(s, 'Phase 2: delivered and still open', { x: 7.15, y: 1.7, w: 5.3, h: 0.45, fontSize: 20, bold: true, color: C.text2 });
  const road = [
    ['DONE', C.accent3, 'Phase 2 built in v1.5', 'Data sync, backorders, forecast, PostgreSQL'],
    ['NEXT', C.accent1, 'Connect the real ERP', 'Sync tested on a simulated feed only (R-01)'],
    ['THEN', C.accent6, 'Go live safely', 'Run the Docker stack on a company server'],
  ];
  for (const [i, [tag, col, head, sub]] of road.entries()) {
    const y = 2.35 + i * 1.12;
    s.addShape(S.ROUNDED_RECTANGLE, { x: 7.15, y: y + 0.12, w: 1.05, h: 0.42, rectRadius: 0.1, fill: { color: col }, line: { type: 'none' }, objectName: `${tag} tag` });
    text(s, tag, { x: 7.15, y: y + 0.12, w: 1.05, h: 0.42, fontSize: 12, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, [{ text: head, options: { bold: true, breakLine: true } }, { text: sub, options: { color: MUTED, fontSize: 13 } }], { x: 8.45, y, w: 4.1, h: 0.9, fontSize: 15 });
  }
  card(s, 0.6, 6.05, 12.15, 0.65, { fill: C.text1, transparency: 94, noLine: true, noShadow: true, name: 'Limits box' });
  s.addImage({ data: await icon(I.info, MUTED), x: 0.8, y: 6.19, w: 0.37, h: 0.37, altText: 'Limitations', objectName: 'Info icon' });
  text(s, [{ text: 'Known limits today: ', options: { bold: true } }, { text: 'real ERP feed not connected · no production server yet (Docker stack tested) · KPI formulas awaiting Finance' }], { x: 1.35, y: 6.05, w: 11.2, h: 0.65, fontSize: 14, valign: 'middle' });
  s.addNotes('Today the system gives one view of 2,253 stock positions, reports in one click as CSV, Excel or a printable PDF, alerts without manual checking, with high-severity ones sent by email or chat, and a path from alert to action: one-click transfers, draft purchase orders and an activity log of who did what. Email alerts, the audit trail, ageing reports and the region filter were on the roadmap and are now done. Release 1.5 delivered Phase 2: the ERP and WMS data sync, backorders, a demand forecast, PostgreSQL and a Docker setup with HTTPS and backups. To be transparent about what is still open: the sync has only been tested against a simulated feed and a fake endpoint, not the real ERP; the Docker stack has been run and tested on a test machine, but there is no production server yet; and the KPI formulas still need Finance sign-off. So the next step is to connect the real ERP feed, then run the stack on a company server.');

  // ================= 14. Thank you =================
  s = pres.addSlide({ masterName: 'TITLE_DARK', sectionTitle: SEC });
  s.addText('Thank you', { placeholder: 'title' });
  s.addText('Questions and feedback are very welcome', { placeholder: 'body' });
  text(s, 'THREE THINGS THAT WOULD HELP NEXT', { x: 0.8, y: 4.35, w: 8, h: 0.4, fontSize: 14, bold: true, color: C.accent2, charSpacing: 2 });
  const asks = [[I.calc, 'Finance review of the KPI formulas'], [I.key, 'An API key for the live Claude demo'], [I.database, 'An ERP / WMS contact to connect the sync']];
  for (const [i, [ic, label]] of asks.entries()) {
    const x = 0.8 + i * 4.0;
    s.addShape(S.ROUNDED_RECTANGLE, { x, y: 4.9, w: 3.75, h: 1.2, rectRadius: 0.12, fill: { color: C.background1, transparency: 88 }, line: { type: 'none' }, objectName: `Ask ${i + 1}` });
    s.addImage({ data: await icon(ic, HEX.accent2), x: x + 0.25, y: 5.25, w: 0.5, h: 0.5, altText: label, objectName: 'Ask icon' });
    text(s, label, { x: x + 0.95, y: 4.9, w: 2.65, h: 1.2, fontSize: 16, bold: true, color: C.background1, valign: 'middle' });
  }
  text(s, 'Sandeep Godugu  ·  Mentor: Harish  ·  Product owner: Meera', { x: 0.8, y: 6.55, w: 10, h: 0.4, fontSize: 13, color: C.background2 });
  s.addShape(S.ROUNDED_RECTANGLE, { x: 9.9, y: 1.2, w: 2.6, h: 2.6, rectRadius: 0.3, fill: { color: C.background1, transparency: 88 }, line: { type: 'none' }, objectName: 'Closing tile' });
  s.addImage({ data: await icon(I.message, 'FFFFFF'), x: 10.55, y: 1.85, w: 1.3, h: 1.3, altText: 'Questions', objectName: 'Questions icon' });
  s.addNotes('Thank you. Three things would help the next phase: a short Finance review of the KPI formulas, an API key so I can demo the live Claude version, and a contact for the ERP and WMS data, so the sync built in release 1.5 can be connected to the real feed. I am happy to take questions.');

  await pres.writeFile({ fileName: OUT });
  if (!process.env.SKIP_THEME) await applyTheme(OUT, THEME);
  console.log('Wrote', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
