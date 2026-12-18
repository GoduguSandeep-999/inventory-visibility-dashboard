// Builds the evidence-led final presentation (13 slides), styled after the
// "ShopWave Final Presentation" reference: navy + blue, Century Schoolbook headings.
// Rebuild: in a folder with pptxgenjs, sharp, react@18, react-dom@18 and react-icons installed, run
//   NODE_PATH=<that folder>/node_modules PPTX_SKILL=<pptx skill folder> node docs/presentation/build-final-v2.js
const path = require('path');
const os = require('os');
const pptxgen = require('pptxgenjs');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const sharp = require('sharp');
const Fa = require('react-icons/fa');
const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');

const PROJECT = path.resolve(__dirname, '../..');
const SHOTS = `${PROJECT}/docs/screenshots`;
const OUT = process.env.DECK_OUT ?? `${PROJECT}/docs/presentation/Inventory-Visibility-Dashboard-Final-Presentation-v2.pptx`;

const THEME = {
  name: 'Inventory Visibility Final',
  headFontFace: 'Century Schoolbook',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '1A1F3C', lt1: 'FFFFFF', dk2: '1E2761', lt2: 'F3F6FD',
    accent1: '1E2761', // navy
    accent2: '3E7CD8', // blue
    accent3: '2E9E6B', // green: built / done
    accent4: 'D98A2B', // amber: limits / pending
    accent5: 'C0453B', // red: problems
    accent6: '2A3A7A', // navy tint
    hlink: '3E7CD8', folHlink: '6D28D9',
  },
};
const H = THEME.colors;
const MUTED = '5A6072';
const BORDER = 'DCE4F5';
const ICE = 'CADCFC';

function pickIcon(...names) {
  for (const n of names) if (Fa[n]) return Fa[n];
  throw new Error(`None of these icons exist: ${names.join(', ')}`);
}
const I = {
  warehouse: pickIcon('FaWarehouse'),
  warn: pickIcon('FaExclamationTriangle'),
  sheet: pickIcon('FaFileExcel', 'FaTable'),
  users: pickIcon('FaUsers'),
  check: pickIcon('FaCheckCircle'),
  minus: pickIcon('FaMinusCircle'),
  scale: pickIcon('FaBalanceScale'),
  userShield: pickIcon('FaUserShield'),
  bell: pickIcon('FaBell'),
  sync: pickIcon('FaSyncAlt'),
  shield: pickIcon('FaShieldAlt'),
  robot: pickIcon('FaRobot'),
  redo: pickIcon('FaRedo', 'FaUndo'),
  code: pickIcon('FaCode'),
  bug: pickIcon('FaBug'),
  vial: pickIcon('FaVial', 'FaFlask'),
  userCheck: pickIcon('FaUserCheck'),
  arrow: pickIcon('FaArrowRight'),
  search: pickIcon('FaSearch'),
  database: pickIcon('FaDatabase'),
  chart: pickIcon('FaChartLine'),
  cart: pickIcon('FaShoppingCart'),
  calendar: pickIcon('FaCalendarAlt', 'FaCalendar'),
};
async function iconData(Icon, hex, px = 256) {
  const svg = renderToStaticMarkup(React.createElement(Icon, { color: `#${hex}`, size: px }));
  const buf = await sharp(Buffer.from(svg)).resize(px, px, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return 'image/png;base64,' + buf.toString('base64');
}

(async () => {
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.title = 'Inventory Visibility Dashboard: Final presentation';
  pres.author = 'Sandeep Godugu';
  const C = pres.SchemeColor;
  const S = pres.shapes;
  const FOOT = 'Inventory Visibility Dashboard  ·  Final presentation  ·  17 Dec 2026';

  // ---------- layouts ----------
  pres.defineSlideMaster({
    title: 'TITLE_DARK',
    background: { color: C.text2 },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 1.75, w: 11.7, h: 1.75, fontSize: 50, bold: true, color: C.background1, align: 'center', valign: 'bottom', margin: 0 }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 3.6, w: 9.6, h: 0.95, fontSize: 20, color: ICE, valign: 'top', margin: 0 }, text: '' } },
    ],
  });
  pres.defineSlideMaster({
    title: 'CONTENT',
    background: { color: 'FFFFFF' },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.3, w: 12.15, h: 0.9, fontSize: 34, bold: true, color: C.text2, align: 'center', valign: 'middle', margin: 0 }, text: '' } },
      { text: { text: FOOT, options: { x: 0.7, y: 7.05, w: 8, h: 0.28, fontSize: 9, color: H.accent6, margin: 0, isTextBox: true } } },
    ],
    slideNumber: { x: 12.15, y: 7.05, w: 0.6, h: 0.28, fontSize: 9, color: H.accent6, align: 'right' },
  });

  // ---------- helpers ----------
  const shadow = () => ({ type: 'outer', color: '1E2761', opacity: 0.12, blur: 6, offset: 2, angle: 90 });
  const card = (s, x, y, w, h, o = {}) => s.addShape(S.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: o.r ?? 0.08,
    fill: { color: o.fill ?? 'FFFFFF' },
    line: o.noLine ? { type: 'none' } : { color: o.line ?? BORDER, width: o.lineW ?? 0.75, dashType: o.dash ? 'dash' : 'solid' },
    shadow: o.noShadow ? undefined : shadow(),
    objectName: o.name ?? 'Card',
  });
  const text = (s, t, o) => s.addText(t, { isTextBox: true, margin: 0, valign: 'top', color: C.text1, fontSize: 14, ...o });
  const cache = new Map();
  const icon = async (Icon, hex) => {
    const k = `${Icon.name}-${hex}`;
    if (!cache.has(k)) cache.set(k, await iconData(Icon, hex));
    return cache.get(k);
  };
  const iconCircle = async (s, Icon, x, y, d, fill, iconHex = 'FFFFFF', name = 'Icon') => {
    s.addShape(S.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: 'none' }, objectName: `${name} circle` });
    const p = d * 0.26;
    s.addImage({ data: await icon(Icon, iconHex), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: name, objectName: `${name} icon` });
  };
  const glyph = async (s, Icon, hex, x, y, d, name = 'Icon') =>
    s.addImage({ data: await icon(Icon, hex), x, y, w: d, h: d, altText: name, objectName: `${name} icon` });
  // Arrow from (x1, y1) to (x2, y2). PowerPoint rejects negative sizes, so flips are used instead.
  const arrow = (s, x1, y1, x2, y2, o = {}) => s.addShape(S.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
    flipH: x2 < x1, flipV: y2 < y1,
    line: { color: o.color ?? '6B7280', width: o.width ?? 1.5, endArrowType: 'triangle', dashType: o.dash ? 'dash' : 'solid' },
    objectName: o.name ?? 'Arrow',
  });
  // Diagram node: rounded box with a bold first line and a smaller second line.
  const node = (s, x, y, w, h, head, sub, o = {}) => {
    card(s, x, y, w, h, { fill: o.fill ?? 'EEF3FC', line: o.line ?? '7F9CC9', dash: o.dash, noShadow: true, r: 0.1, name: `${head} node` });
    const runs = [{ text: head, options: { bold: true, breakLine: !!sub } }];
    if (sub) runs.push({ text: sub, options: { color: MUTED, fontSize: o.subSize ?? 11 } });
    text(s, runs, { x: x + 0.08, y, w: w - 0.16, h, fontSize: o.size ?? 13, align: 'center', valign: 'middle' });
  };
  const label = (s, t, x, y, w, o = {}) => text(s, t, { x, y, w, h: 0.25, fontSize: 10, color: MUTED, align: o.align ?? 'center', italic: o.italic });

  // ================= 1. Title =================
  let s = pres.addSlide({ masterName: 'TITLE_DARK' });
  s.addShape(S.OVAL, { x: 9.6, y: -1.8, w: 5.6, h: 5.6, fill: { color: C.accent6 }, line: { type: 'none' }, objectName: 'Decor circle 1' });
  s.addShape(S.OVAL, { x: 11.2, y: 4.6, w: 3.8, h: 3.8, fill: { color: C.accent6 }, line: { type: 'none' }, objectName: 'Decor circle 2' });
  s.addText('Inventory Visibility Dashboard', { placeholder: 'title' });
  s.addText('A full-stack MVP that shows every team what is in stock across 18 locations, flags problems, suggests the fix, and explains it in plain English', { placeholder: 'body' });
  text(s, 'Sandeep Godugu', { x: 0.8, y: 5.25, w: 8, h: 0.35, fontSize: 17, bold: true, color: C.background1 });
  text(s, 'GenAI Internship  ·  Final presentation  ·  17 Dec 2026', { x: 0.8, y: 5.62, w: 9, h: 0.35, fontSize: 17, color: C.background1 });
  text(s, 'All stock data is simulated demo data for 18 fictional locations.', { x: 0.8, y: 6.55, w: 9, h: 0.3, fontSize: 11, italic: true, color: C.background1 });
  s.addNotes('Good [morning]. My project is the Inventory Visibility Dashboard: one place where planners, store managers and the operations head can see stock across eighteen locations, get alerts before a shortage or overstock costs money, act on them with one-click transfers and draft purchase orders, and ask questions in plain English. Everything you will see runs on simulated demo data.');

  // ================= 2. Problem =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Teams cannot see stock problems in time', { placeholder: 'title' });
  const problems = [
    [I.warehouse, '"Where is our stock?"', 'Each warehouse and store tracks its own stock. Nobody has one picture across all 18 locations.'],
    [I.warn, 'Found too late', 'Shortages are found when customers ask. Overstock is found when cash is already tied up.'],
    [I.sheet, 'Reports by hand', 'Stock reports are compiled from spreadsheets every week and are out of date when they are sent.'],
  ];
  for (const [i, [ic, head, desc]] of problems.entries()) {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.55, 3.85, 3.3, { name: `Problem ${i + 1}` });
    await iconCircle(s, ic, x + 0.3, 1.8, 0.62, C.text2, 'FFFFFF', head);
    text(s, head, { x: x + 0.3, y: 2.6, w: 3.3, h: 0.5, fontSize: 21, bold: true, color: C.text2, fontFace: 'Century Schoolbook' });
    text(s, desc, { x: x + 0.3, y: 3.2, w: 3.3, h: 1.5, fontSize: 15 });
  }
  card(s, 0.6, 5.1, 12.15, 1.15, { fill: H.dk2, noLine: true, noShadow: true, name: 'Roles bar' });
  await iconCircle(s, I.users, 0.85, 5.36, 0.62, C.accent2, 'FFFFFF', 'Teams');
  text(s, [
    { text: 'Three roles need the same truth: ', options: { bold: true } },
    { text: 'Inventory Planners, Store Managers and the Operations Head. Today each works from different spreadsheets and emails.' },
  ], { x: 1.7, y: 5.1, w: 10.85, h: 1.15, fontSize: 17, color: C.background1, valign: 'middle' });
  text(s, 'Source: project charter and SRS (docs/deliverables 01 and 02). The cost of the problem (lost sales, hours spent) is not measured yet.', { x: 0.6, y: 6.45, w: 12, h: 0.3, fontSize: 11, italic: true, color: C.accent6 });
  s.addNotes('The problem: stock is tracked separately at each of our eighteen locations, so nobody sees the whole picture. Shortages are discovered when a customer asks, overstock when the cash is already tied up, and reports are built by hand. Three roles need the same truth but work from different spreadsheets. To be honest about it: we have not measured the cost yet; that is one of the next steps.');

  // ================= 3. Built / not built =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('What I built, and what is not in this MVP', { placeholder: 'title' });
  card(s, 0.6, 1.45, 7.7, 5.35, { name: 'Built card' });
  text(s, 'Built and verified (runs locally)', { x: 0.9, y: 1.62, w: 7.2, h: 0.42, fontSize: 19, bold: true, color: C.accent3 });
  const built = [
    ['Home: ', '7 KPIs, "Needs action today", any date range, ageing'],
    ['Inventory and product: ', 'region filter, CSV / Excel, cover, 28-day forecast'],
    ['Transfers and POs: ', 'one-click transfers, PO drafts, backorders, PDF report'],
    ['Alerts: ', 're-checked every 5 min; High ones by email, webhook or outbox'],
    ['Access and audit: ', '3 roles on all 40 endpoints, cookie sign-in, activity log'],
    ['AI Insights: ', 'daily summary and Q&A built from fetched facts, with fallback'],
    ['Data: ', '18 locations, 180 products; stock import; ERP / WMS sync'],
  ];
  for (const [i, [b, rest]] of built.entries()) {
    const y = 2.17 + i * 0.64;
    await glyph(s, I.check, H.accent3, 0.92, y + 0.06, 0.34, 'Built');
    text(s, [{ text: b, options: { bold: true } }, { text: rest }], { x: 1.45, y, w: 6.7, h: 0.5, fontSize: 15, valign: 'middle' });
  }
  card(s, 8.6, 1.45, 4.15, 5.35, { fill: H.lt2, name: 'Not built card' });
  text(s, 'Not in this MVP', { x: 8.9, y: 1.62, w: 3.6, h: 0.42, fontSize: 19, bold: true, color: C.accent4 });
  const notBuilt = [
    'Real ERP / WMS feed (sync tested on a simulated feed)',
    'Live Claude answers (needs an API key; the offline writer is used)',
    'A production server (Docker stack tested on a test machine)',
    'Supplier lead times (the forecast uses fixed ones)',
    'Finance sign-off of the KPI formulas',
  ];
  for (const [i, item] of notBuilt.entries()) {
    const y = 2.17 + i * 0.9;
    await glyph(s, I.minus, H.accent4, 8.92, y + 0.06, 0.34, 'Not built');
    text(s, item, { x: 9.45, y, w: 3.15, h: 0.8, fontSize: 15 });
  }
  s.addNotes('Here is exactly what is built and verified, and what is not. Built: a Home page with seven KPIs, including the new stockout rate, any date range, and a "Needs action today" panel, the inventory explorer with a region filter and Excel export, the product drill-down, and, new in version 1.4, one-click transfers, draft purchase orders and a printable stock report. Alerts are re-checked every five minutes and high-severity ones go out by email or chat webhook, or wait in an in-app outbox. Version 1.5 added backorders, a 28-day demand forecast on the product page, and the ERP and WMS data sync. Role-based access covers all 40 endpoints, sign-in uses a secure cookie, and an activity log records who did what. Plus the AI Insights assistant, stock import from CSV or Excel, and a realistic simulated data set. Not built yet: the connection to the real ERP feed, since the sync is tested only on a simulated feed and a fake endpoint; live Claude answers (ready, but it needs an API key); a production server, although the Docker stack has been run and tested on a test machine; real supplier lead times for the forecast; and the Finance sign-off of the KPI formulas.');

  // ================= 4. Architecture =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Architecture: what runs where', { placeholder: 'title' });
  card(s, 0.6, 1.4, 12.15, 4.65, { line: H.accent2, lineW: 1.25, noShadow: true, name: 'Local machine frame' });
  text(s, 'Runs on one computer (npm run dev)  ·  production setup written (PostgreSQL, Docker), not deployed', { x: 0.6, y: 1.48, w: 12.15, h: 0.3, fontSize: 12, bold: true, align: 'center' });
  node(s, 0.9, 2.0, 2.55, 1.25, 'Web app (React)', 'Home · Inventory · Transfers · Backorders · Alerts · AI · Admin');
  node(s, 3.95, 2.0, 2.55, 1.25, 'Express API  /api', 'cookie sign-in · Zod validation · role scope · 40 endpoints');
  node(s, 7.0, 2.0, 2.7, 1.25, 'Services (the rules)', 'stock rules · KPIs · alerts · transfers · backorders · forecast · sync · AI', { fill: 'EEEFFB', subSize: 10.5 });
  node(s, 10.2, 2.0, 2.3, 1.25, 'SQLite or PostgreSQL', 'Prisma · 11 tables · 2,253 stock positions · 2,14,034 movements', { fill: 'FBF1E4', line: 'D9B37A' });
  arrow(s, 3.45, 2.62, 3.95, 2.62, { name: 'Web to API' });
  arrow(s, 6.5, 2.62, 7.0, 2.62, { name: 'API to services' });
  arrow(s, 9.7, 2.62, 10.2, 2.62, { name: 'Services to DB' });
  node(s, 3.95, 3.85, 2.55, 1.0, 'AI service', 'interpret → fetch facts → write', { fill: 'E6F4EC', line: '8CC7A8' });
  arrow(s, 5.22, 3.25, 5.22, 3.85, { name: 'API to AI' });
  arrow(s, 6.5, 4.0, 7.3, 3.25, { name: 'AI to services' });
  node(s, 0.9, 3.75, 2.55, 0.8, 'Offline writer  ✓ in use', 'templates over the facts, free', { fill: 'E6F4EC', line: '8CC7A8', size: 12 });
  node(s, 0.9, 4.75, 2.55, 0.8, 'Claude provider', 'built and tested; needs an API key', { fill: 'F7F8FB', line: '9AA3B5', dash: true, size: 12 });
  arrow(s, 3.95, 4.25, 3.45, 4.15, { name: 'AI to offline' });
  arrow(s, 3.95, 4.5, 3.45, 5.1, { name: 'AI to Claude', dash: true });
  node(s, 7.0, 3.85, 2.7, 1.0, 'Scheduled jobs', 'alerts every 5 min, notify by email, webhook or outbox; ERP / WMS sync every 15 min (off by default)', { fill: 'E6F4EC', line: '8CC7A8', subSize: 10.5 });
  arrow(s, 8.35, 3.85, 8.35, 3.25, { name: 'Job to services' });
  node(s, 10.2, 3.85, 2.3, 1.0, 'Security', 'bcrypt · httpOnly cookie (8 h) · scope on every query · activity log', { fill: 'F1F2F4', line: 'B8BDC7', subSize: 10.5 });
  card(s, 3.4, 6.17, 6.55, 0.4, { fill: 'F1F2F4', line: 'C9CED8', noShadow: true, r: 0.2, name: 'Not built pill' });
  text(s, 'Not yet: real ERP feed · Docker stack run on a production server', { x: 3.4, y: 6.17, w: 6.55, h: 0.4, fontSize: 11, color: MUTED, align: 'center', valign: 'middle' });
  text(s, 'Only implemented components are shown. Dashed = built and tested, but not live in the demo (no API key).', { x: 0.6, y: 6.68, w: 12, h: 0.3, fontSize: 11, italic: true, color: C.accent6 });
  s.addNotes('This is everything that runs, and where. The React web app calls an Express API, which checks the sign-in cookie, validates input and applies the role scope; since version 1.4 the token sits in an httpOnly cookie and is never stored in the browser. Business logic lives in services, including transfers, purchase-order drafts, stock import and notifications, and since version 1.5 backorders, the forecast and the data sync. They read eleven tables through Prisma: SQLite on this computer, or PostgreSQL 16 in the production setup, which is written as a Docker Compose stack but not yet deployed. Beside them run scheduled jobs: one re-checks alerts every five minutes and sends new high-severity ones by email, chat webhook or the in-app outbox; the other, when switched on, loads ERP and WMS stock movements every fifteen minutes. Then there is the AI service, which fetches facts and passes them to a writer. The offline writer is what the demo uses; the Claude provider is built and tested but needs an API key, so it is drawn dashed.');

  // ================= 5. Alerts =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Alerts: rules decide, people act, the job tidies up', { placeholder: 'title' });
  card(s, 0.6, 1.45, 7.35, 5.35, { name: 'Workflow card' });
  text(s, 'Alert workflow: actual statuses (Alert.status)', { x: 0.6, y: 1.55, w: 7.35, h: 0.3, fontSize: 12, bold: true, align: 'center' });
  node(s, 2.95, 2.0, 2.65, 0.6, 'Stock check every 5 min', null, { fill: 'F1F2F4', line: 'B8BDC7', size: 12 });
  node(s, 3.25, 3.0, 2.05, 0.62, 'Open', 'severity set, High notified', { fill: 'FBE9E7', line: H.accent5 });
  node(s, 0.95, 4.25, 2.2, 0.62, 'Acknowledged', '"I\'m on it"', { fill: 'FDF1E2', line: H.accent4 });
  node(s, 5.45, 4.25, 2.2, 0.62, 'Closed by the job', 'stock is healthy again', { fill: 'F1F2F4', line: 'B8BDC7' });
  node(s, 3.25, 5.55, 2.05, 0.62, 'Resolved', 'by a person', { fill: 'E6F4EC', line: H.accent3 });
  arrow(s, 4.27, 2.6, 4.27, 3.0, { name: 'Check to open' });
  label(s, 'problem found', 4.35, 2.68, 1.3, { align: 'left' });
  arrow(s, 3.6, 3.62, 2.3, 4.25, { name: 'Open to ack' });
  label(s, 'any role', 1.6, 3.75, 1.5);
  arrow(s, 4.95, 3.62, 6.3, 4.25, { name: 'Open to closed' });
  label(s, 'problem gone', 5.55, 3.75, 1.5);
  arrow(s, 4.27, 3.62, 4.27, 5.55, { name: 'Open to resolved' });
  arrow(s, 2.3, 4.87, 3.5, 5.55, { name: 'Ack to resolved' });
  label(s, 'Planner or Ops Head', 0.75, 5.28, 2.2);
  card(s, 5.5, 5.55, 2.2, 0.62, { fill: 'FFFFFF', line: H.accent4, dash: true, noShadow: true, r: 0.1, name: 'Cooldown note' });
  text(s, '24 h cooldown before it can reopen', { x: 5.55, y: 5.55, w: 2.1, h: 0.62, fontSize: 11, align: 'center', valign: 'middle' });
  arrow(s, 5.3, 5.86, 5.5, 5.86, { name: 'Resolved to cooldown' });
  const alertCards = [
    ['Rules, not AI, decide', 'One stock-rules module sets every status. The AI only explains what the rules found.'],
    ['Severity is automatic', 'Out of stock: High. Low: High at half the reorder point or less. Overstock: Medium above 1.5× max.'],
    ['Roles decide who acts', 'Anyone can acknowledge. Only a Planner or the Ops Head can resolve. Managers see only their store.'],
    ['No alert ping-pong', 'A resolved alert stays closed for 24 hours, so it does not re-open while a reorder is on its way.'],
  ];
  for (const [i, [head, desc]] of alertCards.entries()) {
    const y = 1.45 + i * 1.36;
    card(s, 8.2, y, 4.55, 1.22, { fill: H.lt2, name: `${head} card` });
    text(s, head, { x: 8.45, y: y + 0.12, w: 4.1, h: 0.36, fontSize: 16, bold: true, color: C.text2 });
    text(s, desc, { x: 8.45, y: y + 0.5, w: 4.1, h: 0.68, fontSize: 12.5 });
  }
  s.addNotes('Alerts follow fixed rules. Every five minutes a job checks every item: if there is a problem it opens an alert with an automatic severity, and if the problem has gone it closes the alert itself. New High alerts are sent by email or chat webhook, or kept in an in-app outbox, and an approved transfer closes the alert it fixes. People acknowledge an alert to say they are on it, and a planner or the ops head resolves it. Once resolved, it stays closed for 24 hours so it does not bounce back while the reorder arrives; that rule came from a real bug found in testing.');

  // ================= 6. AI =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('AI Insights: facts first, then words', { placeholder: 'title' });
  card(s, 0.6, 1.45, 12.15, 3.45, { name: 'AI flow card' });
  text(s, 'AI Insights flow: as implemented', { x: 0.6, y: 1.55, w: 12.15, h: 0.3, fontSize: 12, bold: true, align: 'center' });
  node(s, 0.85, 2.4, 1.95, 1.0, 'User question', '"Excess stock in electronics?"', { fill: 'EEF3FC' });
  node(s, 3.15, 2.4, 2.25, 1.0, 'Question interpreter', 'rules find intent, category, location, days', { fill: 'E6F4EC', line: '8CC7A8' });
  node(s, 5.75, 2.4, 2.35, 1.0, 'Insight context', 'facts from the database · only permitted locations · max 25 rows', { fill: 'EEEFFB', subSize: 10.5 });
  node(s, 8.5, 2.0, 1.95, 0.8, 'Offline writer  ✓', 'default, free', { fill: 'E6F4EC', line: '8CC7A8', size: 12 });
  node(s, 8.5, 3.15, 1.95, 0.8, 'Claude (optional)', 'needs an API key', { fill: 'F7F8FB', line: '9AA3B5', dash: true, size: 12 });
  node(s, 10.8, 2.4, 1.7, 1.0, 'Answer + evidence', '"Based on N items"', { fill: 'FBF1E4', line: 'D9B37A' });
  node(s, 3.15, 3.85, 2.25, 0.6, 'Off-topic → polite decline', null, { fill: 'FBE9E7', line: H.accent5, size: 11.5 });
  arrow(s, 2.8, 2.9, 3.15, 2.9);
  arrow(s, 5.4, 2.9, 5.75, 2.9);
  arrow(s, 8.1, 2.75, 8.5, 2.4);
  arrow(s, 8.1, 3.05, 8.5, 3.55, { dash: true });
  arrow(s, 10.45, 2.4, 10.8, 2.75);
  arrow(s, 10.45, 3.55, 10.8, 3.05, { dash: true });
  arrow(s, 4.27, 3.4, 4.27, 3.85);
  arrow(s, 9.15, 3.15, 9.15, 2.8, { dash: true, color: H.accent4 });
  label(s, 'fails → fallback', 9.25, 2.85, 1.3, { align: 'left' });
  const aiCards = [
    [I.search, H.accent2, 'Facts first', 'The writer only sees facts the server fetched, so every number comes from the database.'],
    [I.userShield, H.dk2, 'Scoped by role', "A store manager's question only ever sees their own store's data."],
    [I.redo, H.accent3, 'Never a dead end', 'If Claude fails, the offline writer answers and the page says which writer was used.'],
    [I.code, H.accent2, 'Ready for Claude', 'Tested through the real Anthropic SDK with a fake API: request, errors and refusals.'],
  ];
  for (const [i, [ic, col, head, desc]] of aiCards.entries()) {
    const x = 0.6 + i * 3.08;
    card(s, x, 5.1, 2.91, 1.7, { fill: H.lt2, name: `${head} card` });
    await iconCircle(s, ic, x + 0.2, 5.25, 0.55, col, 'FFFFFF', head);
    text(s, head, { x: x + 0.88, y: 5.25, w: 1.95, h: 0.55, fontSize: 15, bold: true, color: C.text2, valign: 'middle' });
    text(s, desc, { x: x + 0.2, y: 5.88, w: 2.6, h: 0.88, fontSize: 12 });
  }
  s.addNotes('The AI never looks at the database itself. Simple rules first work out what the question is about, or politely decline if it is off-topic. The server then fetches the matching facts, only for locations this user may see. A writer turns them into words: the free offline writer by default, or Claude when an API key is set. If Claude fails, the offline writer answers, and every answer shows the data it was based on.');

  // ================= 7. One real item =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Sugar 1kg: one item, alert to decision', { placeholder: 'title' });
  const prodCrop = path.join(os.tmpdir(), 'ivd-v2-product.png');
  await sharp(`${SHOTS}/product.png`).extract({ left: 0, top: 0, width: 1440, height: 900 }).toFile(prodCrop);
  s.addShape(S.RECTANGLE, { x: 0.56, y: 1.51, w: 8.08, h: 5.13, fill: { color: 'FFFFFF' }, line: { color: BORDER, width: 0.75 }, shadow: shadow(), objectName: 'Screenshot frame' });
  s.addImage({ path: prodCrop, x: 0.6, y: 1.55, w: 8.0, h: 5.0, altText: 'Product page for Sugar 1kg', objectName: 'Product screenshot' });
  const steps = [
    ['Flagged', 'Out of stock at Lucknow Amausi Warehouse; overstock at Mumbai Central'],
    ['Drilled down', '5,990 available of 6,075 on hand, at 14 of 18 locations'],
    ['Days of cover', '19.1 days overall, but 0 at Lucknow (sells ~19.6 a day)'],
    ['Transfer suggested', 'Mumbai holds 554 above max: move 535 units to Lucknow'],
    ['Approve', 'one click: stock moves and the alert closes'],
    ['Order the rest', 'PO draft orders only 520, not 1,055; all in the Activity log'],
  ];
  s.addShape(S.LINE, { x: 9.27, y: 1.75, w: 0, h: 4.3, line: { color: ICE, width: 3 }, objectName: 'Timeline line' });
  steps.forEach(([head, sub], i) => {
    const y = 1.5 + i * 0.86;
    s.addShape(S.OVAL, { x: 9.05, y: y, w: 0.45, h: 0.45, fill: { color: i === 5 ? C.accent4 : C.accent2 }, line: { color: 'FFFFFF', width: 2 }, objectName: `${head} dot` });
    text(s, head, { x: 9.7, y: y - 0.04, w: 3.1, h: 0.32, fontSize: 15, bold: true, color: C.text2 });
    text(s, sub, { x: 9.7, y: y + 0.28, w: 3.1, h: 0.5, fontSize: 12, color: C.accent6 });
  });
  text(s, 'Real screenshot of the running app with demo data. The figures match the reconciliation (deliverable 06).', { x: 0.6, y: 6.72, w: 12, h: 0.28, fontSize: 11, italic: true, color: C.accent6 });
  s.addNotes('Here is one real item end to end. Sugar 1kg is out of stock at the Lucknow Amausi Warehouse (and at the Kochi store), and overstocked at the Mumbai Central Warehouse; three stores are low and the other six locations are healthy. Overall the product page shows 5,990 units available at 14 of the 18 locations, about 313 sold a day, so 19.1 days of cover, worth 2,30,850 rupees at cost. That healthy-looking average hides the problem: Lucknow has nothing and sells about 19.6 a day, so the suggested order there is 1,055 units. Meanwhile Mumbai holds 2,314 units, 554 above its maximum, and sells about 32.7 a day. Version 1.4 makes the decision for you: the Transfers page suggests moving 535 units from Mumbai to Lucknow and says why. The planner approves it in one click; both stock levels update and the Lucknow alert closes. The purchase-order draft then orders only the remaining 520 for Lucknow, from FreshFields Foods, instead of 1,055, and the transfer shows in the Activity log. I will show this live at the end.');

  // ================= 8. Trust =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('The dashboard matches the database', { placeholder: 'title' });
  const dashCrop = path.join(os.tmpdir(), 'ivd-v2-dashboard.png');
  await sharp(`${SHOTS}/dashboard.png`).extract({ left: 0, top: 0, width: 1440, height: 460 }).toFile(dashCrop);
  s.addShape(S.RECTANGLE, { x: 1.38, y: 1.36, w: 10.58, h: 3.44, fill: { color: 'FFFFFF' }, line: { color: BORDER, width: 0.75 }, shadow: shadow(), objectName: 'Screenshot frame' });
  s.addImage({ path: dashCrop, x: 1.42, y: 1.4, w: 10.5, h: 3.355, altText: 'Home page KPI cards', objectName: 'Home screenshot' });
  const trust = [
    ['₹5,29,56,461', 'Total stock value: the dashboard and an independent SQL query match exactly', C.text2],
    ['29 / 29', 'Reconciliation checks with 0 variance: 11 headline figures and all 18 locations', C.text2],
    ['₹33,27,551', 'A Bengaluru manager sees only their own store, and it matches SQL too', C.accent2],
  ];
  for (const [i, [big, desc, col]] of trust.entries()) {
    const x = 0.6 + i * 4.1;
    card(s, x, 5.0, 3.85, 1.6, { fill: H.lt2, name: `Trust card ${i + 1}` });
    text(s, big, { x: x + 0.3, y: 5.1, w: 3.4, h: 0.65, fontSize: 30, bold: true, color: col, fontFace: 'Century Schoolbook' });
    text(s, desc, { x: x + 0.3, y: 5.78, w: 3.35, h: 0.75, fontSize: 12.5 });
  }
  text(s, 'Known gap: the KPI formulas are not yet signed off by Finance. The demo data is the same on any day, so these figures hold after a reseed.', { x: 0.6, y: 6.7, w: 12.15, h: 0.3, fontSize: 11, italic: true, color: C.accent4 });
  s.addNotes('A dashboard is only useful if people trust it, so I checked it against the database. For 29 figures I wrote an independent SQL query and compared: 11 headline figures, such as total stock value, counts by status, alert counts, a single product and the Bengaluru manager view, plus the stock value of each of the 18 locations. All 29 match with zero variance; I re-ran the check on the version 1.4 data on 17 Dec 2026, and version 1.5 leaves these figures unchanged because the data sync is off by default. The open point is that Finance has not yet signed off the KPI formulas.');

  // ================= 9. Testing =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Testing: every rule and every role is checked', { placeholder: 'title' });
  const stats = [
    ['368 / 368', 'Automated tests passed', '262 server + 106 client'],
    ['29 / 29', 'Reconciliation checks', 'dashboard vs SQL, 0 variance'],
    ['0', 'Accessibility violations', 'axe-core, WCAG 2.2 AA'],
    ['10 / 11', 'Bugs fixed', 'the open one is a Wi-Fi setting, not code'],
  ];
  for (const [i, [big, head, sub]] of stats.entries()) {
    const x = 0.6 + i * 3.08;
    card(s, x, 1.45, 2.88, 2.1, { name: `Stat ${i + 1}` });
    text(s, big, { x, y: 1.6, w: 2.88, h: 0.75, fontSize: 34, bold: true, color: C.text2, align: 'center', fontFace: 'Century Schoolbook' });
    text(s, head, { x, y: 2.42, w: 2.88, h: 0.35, fontSize: 15, bold: true, align: 'center' });
    text(s, sub, { x: x + 0.15, y: 2.8, w: 2.58, h: 0.6, fontSize: 12, color: C.accent6, align: 'center' });
  }
  const boxes = [
    [I.bug, H.accent5, 'Tests found real bugs before users did', [
      'Resolved alerts re-appeared within 5 minutes. Fixed with a 24-hour cooldown.',
      'Sign-in failed for emails typed with capitals. Emails are now stored in lowercase.',
      'An off-topic question ("capital of France") was answered as a stock question. Fixed.',
    ]],
    [I.vial, H.accent3, 'How the tests protect the project', [
      'Every run rebuilds a separate test database, so real data is never touched.',
      'Every endpoint is called as every role; the server tests also pass on PostgreSQL.',
      'Claude is tested through the real SDK with a fake API: no real calls, no cost.',
    ]],
  ];
  for (const [i, [ic, col, head, items]] of boxes.entries()) {
    const x = 0.6 + i * 6.2;
    card(s, x, 3.8, 5.95, 3.0, { fill: H.lt2, name: `${head} box` });
    await iconCircle(s, ic, x + 0.25, 3.98, 0.6, col, 'FFFFFF', head);
    text(s, head, { x: x + 1.0, y: 3.98, w: 4.8, h: 0.6, fontSize: 16, bold: true, color: C.text2, valign: 'middle' });
    text(s, items.map((t, j) => ({ text: t, options: { bullet: true, breakLine: j < items.length - 1 } })), { x: x + 0.3, y: 4.72, w: 5.45, h: 1.95, fontSize: 13, paraSpaceAfter: 6 });
  }
  s.addNotes('368 automated tests pass: 262 on the server and 106 in the browser app, including transfers, purchase orders, import, notifications, the activity log, and the version 1.5 data sync, backorders and forecast, and a check that the OpenAPI document matches all 40 endpoints. All 262 server tests also pass on PostgreSQL 16.6. The reconciliation adds 29 checks against the database, and the accessibility scan finds zero violations. The tests earned their keep: they caught alerts bouncing back within five minutes, a sign-in failure for emails with capital letters, and the AI answering an off-topic question. Of 11 bugs logged, 10 are fixed; the last is a Wi-Fi setting that blocks phones, not a code defect.');

  // ================= 10. How I worked =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('How I worked, and how I used AI', { placeholder: 'title' });
  const phases = [
    ['Discover', 'Problem, users, roles'], ['Define', 'Charter, SRS, KPI dictionary'], ['Design', 'Architecture, data model, rules'],
    ['Build', 'With Claude, in 9 steps'], ['Review', 'Each step checked and run'], ['Test', 'Tests, reconciliation, accessibility'], ['Hand over', 'Runbook, manual, 9 documents'],
  ];
  phases.forEach(([name, sub], i) => {
    const x = 0.6 + i * 1.75;
    s.addShape(i === 0 ? S.PENTAGON : S.CHEVRON, { x, y: 1.5, w: 1.72, h: 0.75, fill: { color: i % 2 === 0 ? C.text2 : C.accent6 }, line: { type: 'none' }, objectName: `${name} phase` });
    text(s, name, { x: x + (i === 0 ? 0.05 : 0.3), y: 1.5, w: 1.3, h: 0.75, fontSize: 13.5, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, sub, { x: x + 0.05, y: 2.35, w: 1.62, h: 0.6, fontSize: 11.5, align: 'center' });
  });
  const roles = [
    [I.userCheck, H.dk2, 'What I did', [
      'Wrote the specification: the roles, stock rules, KPIs and the AI requirements.',
      'Reviewed every build step before the next one, and decided the changes (for example the demo sign-in accounts).',
      'Ran the app, the tests and the demo on my own machine and checked the results.',
    ]],
    [I.robot, H.accent2, 'What the AI (Claude) did', [
      'Drafted most of the code, tests and documents from my specification.',
      'Explained each step, found and fixed bugs, and ran the checks.',
      'Did not decide anything alone: every change was reviewed and approved by me.',
    ]],
  ];
  for (const [i, [ic, col, head, items]] of roles.entries()) {
    const x = 0.6 + i * 6.2;
    card(s, x, 3.25, 5.95, 3.55, { fill: H.lt2, name: `${head} box` });
    await iconCircle(s, ic, x + 0.25, 3.45, 0.6, col, 'FFFFFF', head);
    text(s, head, { x: x + 1.0, y: 3.45, w: 4.8, h: 0.6, fontSize: 17, bold: true, color: C.text2, valign: 'middle' });
    text(s, items.map((t, j) => ({ text: t, options: { bullet: true, breakLine: j < items.length - 1 } })), { x: x + 0.3, y: 4.25, w: 5.45, h: 2.4, fontSize: 14, paraSpaceAfter: 8 });
  }
  s.addNotes('I worked in seven phases, from discovering the problem to handing over. I used Claude as a coding partner: I owned the specification and every decision, reviewed each of the nine build steps, and ran everything myself. Claude drafted most of the code, tests and documents and explained its work, but nothing was decided or merged without my approval. [Edit this slide so it matches exactly how you worked.]');

  // ================= 11. Limitations =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Honest limitations, and what comes next', { placeholder: 'title' });
  const cols = [
    ['Known limitations', C.accent4, H.lt2, I.warn, H.accent4, [
      'No real ERP feed yet: sync tested on simulated data',
      'Claude answers need an API key; the demo uses the offline writer',
      'Docker stack tested on a test machine; no server yet',
      'Forecast lead times are fixed per location type',
      'KPI formulas not yet signed off by Finance',
      'Phones on public Wi-Fi cannot reach the app (BUG-11)',
    ]],
    ['Next steps', C.accent3, 'FFFFFF', I.arrow, H.accent2, [
      'Connect the sync to the real ERP / WMS feed',
      'Add an API key and demo Claude answers live',
      'Run the Docker stack on a company server',
      'Record supplier lead times for the forecast',
      'Finance review of the KPI formulas',
      'Measure baselines, run UAT, then go live',
    ]],
  ];
  for (const [i, [head, headCol, fill, ic, icCol, items]] of cols.entries()) {
    const x = 0.6 + i * 6.2;
    card(s, x, 1.45, 5.95, 5.35, { fill, name: `${head} card` });
    text(s, head, { x: x + 0.3, y: 1.62, w: 5.3, h: 0.42, fontSize: 19, bold: true, color: headCol });
    for (const [j, item] of items.entries()) {
      const y = 2.2 + j * 0.74;
      await glyph(s, ic, icCol, x + 0.32, y + 0.08, 0.32, head);
      text(s, item, { x: x + 0.85, y, w: 4.9, h: 0.5, fontSize: 15, valign: 'middle' });
    }
  }
  s.addNotes('To be honest about where it stands: the data sync exists but has only been tested against a simulated feed and a fake HTTP endpoint, not the real ERP; Claude answers need an API key; the Docker stack has been run and tested on a test machine, but there is no production server yet; the forecast uses fixed lead times per location type; Finance has not signed off the KPI formulas; and phones cannot reach it on public Wi-Fi. Many earlier gaps are closed: version 1.4 added notifications, purchase-order drafts, the activity log, Excel and PDF output, stock import, the region filter and ageing reports, and version 1.5 added the sync, backorders, forecasting and PostgreSQL. The next steps follow directly: connect the sync to the real feed, switch on Claude, run the stack on a company server, record supplier lead times, get the Finance sign-off, and measure the baselines before going live.');

  // ================= 12. Phase 2 delivered (v1.5) =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Phase 2 delivered in v1.5 (18 Dec 2026)', { placeholder: 'title' });
  const phase2 = [
    [I.sync, H.accent2, 'ERP / WMS data sync', 'Every 15 min from a simulated or HTTP source; bad rows kept with the reason. Off by default.'],
    [I.chart, H.accent3, 'Stockout rate, any dates', 'New KPI: 5.3% (Home has 7 cards). Charts take any from–to dates (FR-19).'],
    [I.cart, H.dk2, 'Backorders (FR-14)', 'Act → Backorders: 64 open, 25 fulfilled in the demo; filled oldest first.'],
    [I.calendar, H.accent2, 'Demand forecast', 'Next 28 days per location; suggested reorder point and max stock (95% service level); Apply.'],
    [I.database, H.accent6, 'Production setup', 'PostgreSQL 16; Docker Compose with Caddy HTTPS and nightly backups; /api/health.'],
    [I.vial, H.accent3, 'Tested', '368 / 368 tests, 40 endpoints, 11 tables; 262 server tests also pass on PostgreSQL 16.6.'],
  ];
  for (const [i, [ic, col, head, desc]] of phase2.entries()) {
    const x = 0.6 + (i % 3) * 4.15, y = 1.45 + Math.floor(i / 3) * 2.0;
    card(s, x, y, 3.95, 1.8, { fill: H.lt2, name: `${head} card` });
    await iconCircle(s, ic, x + 0.22, y + 0.2, 0.55, col, 'FFFFFF', head);
    text(s, head, { x: x + 0.9, y: y + 0.2, w: 2.95, h: 0.55, fontSize: 15, bold: true, color: C.text2, valign: 'middle' });
    text(s, desc, { x: x + 0.25, y: y + 0.88, w: 3.5, h: 0.85, fontSize: 12.5 });
  }
  card(s, 0.6, 5.55, 12.15, 1.25, { fill: 'FFFFFF', line: H.accent4, lineW: 1.25, noShadow: true, name: 'Still open box' });
  await glyph(s, I.warn, H.accent4, 0.88, 5.98, 0.38, 'Still open');
  text(s, [
    { text: 'Still open: ', options: { bold: true, color: C.accent4 } },
    { text: 'the real ERP feed is not connected (the sync is tested on a simulated feed and a fake HTTP endpoint only, risk R-01) · no production server yet (the Docker stack is tested on a test machine) · Finance review of the KPI formulas · forecast lead times are fixed per location type.' },
  ], { x: 1.45, y: 5.55, w: 11.1, h: 1.25, fontSize: 13.5, valign: 'middle' });
  s.addNotes('Release 1.5, on 18 December, completed Phase 2. First, an ERP and WMS data sync: every fifteen minutes it loads stock movements from a simulated feed or an HTTP endpoint, checks every row and keeps bad rows with the reason. It is off by default so the demo figures do not move; it has its own Admin page, Data sync, and an amber banner warns when data goes stale. Second, a stockout-rate KPI, 5.3 percent in the demo data, so Home now has seven KPI cards, and charts accept any custom date range, which completes FR-19. Third, backorders, FR-14: a new Backorders page under Act, with 64 open and 25 fulfilled in the demo data; orders are filled oldest first as soon as stock arrives. Fourth, a demand forecast on the product page: a weekday-seasonal moving average for the next 28 days, with a suggested reorder point and maximum at a 95 percent service level that a planner can apply. Fifth, a production setup: PostgreSQL 16, Docker Compose with Caddy for HTTPS and nightly backups, and a health endpoint. All 368 tests pass, 262 server and 106 client, across 40 endpoints and 11 tables, and the server tests also pass on PostgreSQL. What is still open: the real ERP feed is not connected; there is no production server yet, although the Docker stack was run and tested on a test machine on 18 December; Finance still has to review the KPI formulas, and forecast lead times are fixed per location type.');

  // ================= 13. Thank you =================
  s = pres.addSlide({ masterName: 'TITLE_DARK' });
  s.addShape(S.OVAL, { x: 9.6, y: -1.8, w: 5.6, h: 5.6, fill: { color: C.accent6 }, line: { type: 'none' }, objectName: 'Decor circle' });
  text(s, 'Thank you. Let me show it live.', { x: 0.8, y: 2.0, w: 11.7, h: 1.2, fontSize: 48, bold: true, color: C.background1, align: 'center', valign: 'middle', fontFace: 'Century Schoolbook' });
  text(s, 'Demo accounts (type the email and password; all data is simulated)', { x: 0.8, y: 4.15, w: 11, h: 0.4, fontSize: 17, bold: true, color: ICE });
  const demo = [
    ['Planner', 'sandeep@demo.local', 'all locations, approves transfers'],
    ['Store Manager', 'naruto@demo.local', 'Bengaluru; one per location'],
    ['Ops Head', 'hinata@demo.local', 'KPIs, ageing, activity log'],
    ['Product', 'Sugar 1kg', 'move 535 Mumbai → Lucknow'],
  ];
  for (const [i, [head, mid, sub]] of demo.entries()) {
    const x = 0.8 + i * 2.95;
    s.addShape(S.ROUNDED_RECTANGLE, { x, y: 4.7, w: 2.75, h: 1.2, rectRadius: 0.08, fill: { color: C.accent6 }, line: { type: 'none' }, objectName: `Demo card ${i + 1}` });
    text(s, [
      { text: head, options: { bold: true, fontSize: 17, color: H.lt1, breakLine: true } },
      { text: mid, options: { fontSize: 13, color: H.lt1, breakLine: true } },
      { text: sub, options: { fontSize: 12, color: ICE } },
    ], { x: x + 0.22, y: 4.7, w: 2.4, h: 1.2, valign: 'middle' });
  }
  text(s, 'Questions are welcome after the demo.', { x: 0.8, y: 6.3, w: 9, h: 0.4, fontSize: 17, color: C.background1 });
  s.addNotes('Thank you. Let me show it live. [Start the app beforehand with npm.cmd run dev and open http://localhost:5173.] Sign in as the Planner, show Home: the KPIs and the "Needs action today" panel. Open Sugar 1kg: out of stock at Lucknow Amausi, overstock at Mumbai Central. On Transfers, approve the suggested 535 units from Mumbai to Lucknow in one click; then show the purchase-order draft ordering only the remaining 520, and the transfer in the Activity log. Ask AI Insights "Which items will run out this week?", then sign in as the Bengaluru manager to show the locked location. [Approving the transfer changes the data: run npm.cmd run seed before each rehearsal and before presenting.] Questions are welcome after the demo.');

  await pres.writeFile({ fileName: OUT });
  if (!process.env.SKIP_THEME) await applyTheme(OUT, THEME);
  console.log('Wrote', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
