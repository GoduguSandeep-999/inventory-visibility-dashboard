// Builds the infographic final-presentation deck for the Inventory Visibility Dashboard.
// Rebuild: in a folder with pptxgenjs, sharp, react@18, react-dom@18 and react-icons installed, run
//   NODE_PATH=<that folder>/node_modules PPTX_SKILL=<pptx skill folder> node docs/presentation/build-deck.js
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
const OUT = process.env.DECK_OUT ?? `${OUT_DIR}/Inventory-Visibility-Dashboard-Final-Presentation.pptx`;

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
};

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.title = 'Inventory Visibility Dashboard: Final Presentation';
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
      { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 1.55, w: 8.6, h: 1.7, fontSize: 48, bold: true, color: C.background1, valign: 'top', margin: 0 }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 3.3, w: 8.0, h: 1.0, fontSize: 20, color: C.background2, valign: 'top', margin: 0 }, text: '' } },
    ],
  });
  pres.defineSlideMaster({
    title: 'CONTENT',
    background: { color: 'F8FAFC' },
    margin: [0.5, 0.6, 0.6, 0.6],
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.35, w: 12.15, h: 0.85, fontSize: 32, bold: true, color: C.text2, valign: 'middle', margin: 0 }, text: '' } },
      { text: { text: 'Inventory Visibility Dashboard  ·  Final presentation', options: { x: 0.6, y: 7.02, w: 8, h: 0.3, fontSize: 10, color: MUTED, margin: 0, isTextBox: true } } },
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

  // ================= 1. Title =================
  pres.addSection({ title: 'Introduction' });
  let s = pres.addSlide({ masterName: 'TITLE_DARK', sectionTitle: 'Introduction' });
  text(s, 'GENAI INTERNSHIP  ·  FINAL PRESENTATION', { x: 0.8, y: 1.0, w: 8, h: 0.4, fontSize: 14, bold: true, color: C.accent2, charSpacing: 2, objectName: 'Eyebrow' });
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
  s.addNotes('Good [morning]. In the next 15 to 20 minutes I will show how operations teams can see stock across every location in one place, spot shortages and overstock before they cost money, act on them with one-click transfers and draft purchase orders, and get plain-English insight from a GenAI assistant that only uses our own data. These four numbers frame the talk: eighteen locations in one view, 2,253 stock positions, 368 automated tests, and dashboard numbers that match the database exactly.');

  // ================= 2. Problem =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Introduction' });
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

  // ================= 3. Users =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Introduction' });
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

  // ================= 4. Solution =================
  pres.addSection({ title: 'What I built' });
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'What I built' });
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
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'What I built' });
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

  // ================= 6. Live demo =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'What I built' });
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

  // ================= 7. How it works =================
  pres.addSection({ title: 'How it works' });
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'How it works' });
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

  // ================= 8. Business rules =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'How it works' });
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

  // ================= 9. GenAI =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'How it works' });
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

  // ================= 10. By the numbers =================
  pres.addSection({ title: 'Results' });
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Results' });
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

  // ================= 11. Quality =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Results' });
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
  s.addNotes('A dashboard is only useful if people trust its numbers, so I proved them. 368 automated tests pass: 262 on the server and 106 in the browser app, including the Phase 2 data sync, backorders and forecast, and all 262 server tests also pass on PostgreSQL 16.6. I compared what the dashboard reports with independent SQL queries on the database: all 29 checks match with zero variance, including all 18 locations and the manager-only view. Accessibility checks report zero violations, and the first page loads 58 percent less code after optimisation. 11 bugs were logged during the build; 10 are fixed and none of the open ones are critical. Finally, a completely fresh copy installed, seeded, tested, built and ran without problems.');

  // ================= 12. Journey =================
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Results' });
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

  // ================= 13. Impact and next =================
  pres.addSection({ title: 'Next steps' });
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Next steps' });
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
  s = pres.addSlide({ masterName: 'TITLE_DARK', sectionTitle: 'Next steps' });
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
