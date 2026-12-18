// Builds "Presentation Inventory Dashboard.pptx": a professional project presentation that follows the
// structure of the project-review reference deck (at a glance, requirements, how we worked,
// architecture, product, value and risks, quality, run and close), with this project's v1.5.0 figures.
// Rebuild: in a folder with pptxgenjs, sharp, react@18, react-dom@18 and react-icons installed, run
//   NODE_PATH=<that folder>/node_modules PPTX_SKILL=<pptx skill folder> node docs/presentation/build-presentation-inventory-dashboard.js
const path = require('path');
const pptxgen = require('pptxgenjs');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const sharp = require('sharp');
const Fa = require('react-icons/fa');
const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');

const PROJECT = path.resolve(__dirname, '../..');
const SHOTS = `${PROJECT}/docs/screenshots`;
const OUT = process.env.DECK_OUT ?? `${PROJECT}/docs/presentation/Presentation Inventory Dashboard.pptx`;
const AUTHOR = 'Sandeep Godugu';
const DATE = '17 December 2026';

const THEME = {
  name: 'Inventory Dashboard Executive',
  headFontFace: 'Cambria',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '1B2333', lt1: 'FFFFFF', dk2: '0B1F3A', lt2: 'F2F4F8',
    accent1: '1F5FA8', // blue: structure, links
    accent2: 'C9A13B', // gold: the one sharp accent
    accent3: '2E8B57', // green: healthy / done
    accent4: 'D98E04', // amber: low / pending
    accent5: 'C0392B', // red: out of stock / problems
    accent6: '6B4FA3', // purple: overstock
    hlink: '1F5FA8', folHlink: '6B4FA3',
  },
};
const H = THEME.colors;
const MUTED = '5B6475';
const LINE = 'DDE2EA';
const SOFT = 'F2F4F8';
const NAVY_SOFT = 'A9B8CF';

function pickIcon(...names) {
  for (const n of names) if (Fa[n]) return Fa[n];
  throw new Error(`None of these icons exist: ${names.join(', ')}`);
}
const I = {
  warehouse: pickIcon('FaWarehouse'), boxes: pickIcon('FaBoxes', 'FaBoxOpen'), layers: pickIcon('FaLayerGroup'),
  rupee: pickIcon('FaRupeeSign'), check: pickIcon('FaCheckCircle'), scale: pickIcon('FaBalanceScale'),
  warn: pickIcon('FaExclamationTriangle'), bullseye: pickIcon('FaBullseye'), clipboard: pickIcon('FaClipboardList'),
  store: pickIcon('FaStore'), chart: pickIcon('FaChartLine'), eye: pickIcon('FaEye'), bell: pickIcon('FaBell'),
  shield: pickIcon('FaUserShield'), exchange: pickIcon('FaExchangeAlt'), robot: pickIcon('FaRobot'),
  search: pickIcon('FaSearch'), file: pickIcon('FaFileAlt'), drafting: pickIcon('FaDraftingCompass'),
  code: pickIcon('FaCode'), userCheck: pickIcon('FaUserCheck'), vial: pickIcon('FaVial', 'FaFlask'),
  handshake: pickIcon('FaHandshake'), desktop: pickIcon('FaDesktop'), server: pickIcon('FaServer'),
  cogs: pickIcon('FaCogs'), database: pickIcon('FaDatabase'), clock: pickIcon('FaClock'), lock: pickIcon('FaLock'),
  cart: pickIcon('FaShoppingCart'), hourglass: pickIcon('FaHourglassHalf'), universal: pickIcon('FaUniversalAccess'),
  bug: pickIcon('FaBug'), bolt: pickIcon('FaBolt'), terminal: pickIcon('FaTerminal'), book: pickIcon('FaBook'),
  upload: pickIcon('FaFileUpload', 'FaUpload'), history: pickIcon('FaHistory'), map: pickIcon('FaMapMarkedAlt', 'FaMap'),
  arrowRight: pickIcon('FaArrowRight'), flag: pickIcon('FaFlagCheckered'),
};
async function iconData(Icon, hex, px = 256) {
  const svg = renderToStaticMarkup(React.createElement(Icon, { color: `#${hex}`, size: px }));
  const buf = await sharp(Buffer.from(svg)).resize(px, px, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return 'image/png;base64,' + buf.toString('base64');
}
// Screenshots: full-page captures are cropped to the first screen (1440 x 900).
async function shotData(name, crop = true) {
  let img = sharp(`${SHOTS}/${name}.png`);
  const meta = await img.metadata();
  if (crop && meta.height > 900) img = img.extract({ left: 0, top: 0, width: meta.width, height: 900 });
  return 'image/png;base64,' + (await img.png().toBuffer()).toString('base64');
}

(async () => {
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.title = 'Presentation Inventory Dashboard';
  pres.subject = 'Inventory Visibility Dashboard: project presentation';
  pres.author = AUTHOR;
  const C = pres.SchemeColor;
  const S = pres.shapes;
  const FOOT = `Inventory Visibility Dashboard  ·  ${AUTHOR}  ·  ${DATE}`;

  // ---------- layouts ----------
  pres.defineSlideMaster({
    title: 'COVER',
    background: { color: C.text2 },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', align: 'left', x: 0.75, y: 1.9, w: 6.4, h: 1.6, fontSize: 40, bold: true, color: C.background1, valign: 'bottom', margin: 0 }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', align: 'left', x: 0.75, y: 3.65, w: 6.2, h: 1.0, fontSize: 16, color: NAVY_SOFT, valign: 'top', margin: 0 }, text: '' } },
    ],
  });
  pres.defineSlideMaster({
    title: 'SECTION',
    background: { color: C.text2 },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', align: 'left', x: 0.75, y: 3.0, w: 9.5, h: 0.95, fontSize: 36, bold: true, color: C.background1, valign: 'top', margin: 0 }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', align: 'left', x: 0.75, y: 4.0, w: 9.0, h: 0.8, fontSize: 16, color: NAVY_SOFT, valign: 'top', margin: 0 }, text: '' } },
      { text: { text: FOOT, options: { x: 0.75, y: 6.95, w: 8, h: 0.28, fontSize: 9, color: NAVY_SOFT, margin: 0, isTextBox: true } } },
    ],
  });
  pres.defineSlideMaster({
    title: 'CONTENT',
    background: { color: 'FFFFFF' },
    margin: [0.4, 0.6, 0.6, 0.6],
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', align: 'left', x: 0.6, y: 0.35, w: 12.13, h: 0.7, fontSize: 28, bold: true, color: C.text2, valign: 'middle', margin: 0 }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', align: 'left', x: 0.6, y: 1.05, w: 12.13, h: 0.42, fontSize: 14, color: MUTED, valign: 'top', margin: 0 }, text: '' } },
      { line: { x: 0.6, y: 6.95, w: 12.13, h: 0, line: { color: LINE, width: 0.75 } } },
      { text: { text: FOOT, options: { x: 0.6, y: 7.02, w: 8, h: 0.28, fontSize: 9, color: MUTED, margin: 0, isTextBox: true } } },
    ],
    slideNumber: { x: 12.13, y: 7.02, w: 0.6, h: 0.28, fontSize: 9, color: MUTED, align: 'right' },
  });

  // ---------- helpers ----------
  const shadow = () => ({ type: 'outer', color: '0B1F3A', opacity: 0.10, blur: 6, offset: 2, angle: 90 });
  const card = (s, x, y, w, h, o = {}) => s.addShape(S.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: o.r ?? 0.06,
    fill: { color: o.fill ?? 'FFFFFF' },
    line: o.noLine ? { type: 'none' } : { color: o.line ?? LINE, width: o.lineW ?? 0.75, dashType: o.dash ? 'dash' : 'solid' },
    shadow: o.shadow ? shadow() : undefined,
    objectName: o.name ?? 'Card',
  });
  const text = (s, t, o) => s.addText(t, { isTextBox: true, margin: 0, valign: 'top', color: H.dk1, fontSize: 13, ...o });
  const cache = new Map();
  const icon = async (Icon, hex) => {
    const k = `${Icon.name}-${hex}`;
    if (!cache.has(k)) cache.set(k, await iconData(Icon, hex));
    return cache.get(k);
  };
  const iconCircle = async (s, Icon, x, y, d, fill = H.dk2, iconHex = 'FFFFFF', name = 'Icon') => {
    s.addShape(S.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: 'none' }, objectName: `${name} circle` });
    const p = d * 0.27;
    s.addImage({ data: await icon(Icon, iconHex), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: name, objectName: `${name} icon` });
  };
  const arrow = (s, x1, y1, x2, y2, o = {}) => s.addShape(S.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
    flipH: x2 < x1, flipV: y2 < y1,
    line: { color: o.color ?? '8A94A6', width: o.width ?? 1.5, endArrowType: 'triangle', dashType: o.dash ? 'dash' : 'solid' },
    objectName: o.name ?? 'Arrow',
  });
  const bullets = (items, o = {}) => items.map((t, i) => ({
    text: t, options: { bullet: o.bullet === false ? false : { indent: 14 }, breakLine: i < items.length - 1, paraSpaceAfter: o.space ?? 6 },
  }));
  const shot = async (s, name, x, y, w, alt, o = {}) => {
    const h = w / 1.6;
    card(s, x - 0.04, y - 0.04, w + 0.08, h + 0.08, { fill: 'FFFFFF', line: LINE, shadow: true, r: 0.03, name: `${alt} frame` });
    s.addImage({ data: await shotData(name, o.crop !== false), x, y, w, h, altText: alt, objectName: `${alt} screenshot` });
    return h;
  };
  const content = (sectionTitle, title, lead) => {
    const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle });
    s.addText(title, { placeholder: 'title' });
    if (lead) s.addText(lead, { placeholder: 'body' });
    return s;
  };
  const section = (sectionTitle, num, title, lead, notes) => {
    pres.addSection({ title: sectionTitle });
    const s = pres.addSlide({ masterName: 'SECTION', sectionTitle });
    text(s, num, { x: 0.75, y: 1.55, w: 3, h: 1.2, fontSize: 66, bold: true, color: H.accent2, fontFace: THEME.headFontFace, valign: 'bottom' });
    s.addShape(S.LINE, { x: 0.78, y: 2.82, w: 1.1, h: 0, line: { color: H.accent2, width: 2 }, objectName: 'Section rule' });
    s.addText(title, { placeholder: 'title' });
    s.addText(lead, { placeholder: 'body' });
    if (notes) s.addNotes(notes);
    return s;
  };
  // Table header / body helpers
  const th = (t, o = {}) => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: H.dk2 }, fontSize: 11, valign: 'middle', ...o } });
  const td = (t, o = {}) => ({ text: t, options: { fontSize: 11, color: H.dk1, valign: 'middle', ...o } });
  const table = (s, header, rows, o) => s.addTable([header.map((h) => th(h)), ...rows.map((r, i) => r.map((c) => (typeof c === 'object' && c.text !== undefined ? { ...c, options: { fill: { color: i % 2 ? SOFT : 'FFFFFF' }, ...c.options } } : td(c, { fill: { color: i % 2 ? SOFT : 'FFFFFF' } }))))], {
    x: o.x ?? 0.6, y: o.y, w: o.w ?? 12.13, colW: o.colW, rowH: o.rowH ?? 0.36,
    border: { type: 'solid', color: LINE, pt: 0.5 }, margin: [0.04, 0.08, 0.04, 0.08], fontFace: THEME.bodyFontFace,
    objectName: o.name ?? 'Table',
  });
  const status = (t, hex) => ({ text: t, options: { bold: true, color: hex, fontSize: 11, valign: 'middle' } });

  // =====================================================================================
  // 1. Cover
  pres.addSection({ title: 'Overview' });
  let s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Overview' });
  text(s, 'PROJECT PRESENTATION', { x: 0.75, y: 1.3, w: 6, h: 0.35, fontSize: 13, bold: true, color: H.accent2, charSpacing: 3 });
  s.addText('Inventory Visibility Dashboard', { placeholder: 'title' });
  s.addText('One trusted view of stock across 18 warehouses and stores, with automatic alerts, suggested actions and plain-English insights', { placeholder: 'body' });
  s.addShape(S.LINE, { x: 0.78, y: 5.2, w: 5.9, h: 0, line: { color: '33496B', width: 0.75 }, objectName: 'Cover divider' });
  text(s, [
    { text: 'Presented by', options: { fontSize: 11, color: NAVY_SOFT, breakLine: true } },
    { text: AUTHOR, options: { fontSize: 18, bold: true, color: 'FFFFFF' } },
  ], { x: 0.75, y: 5.4, w: 3.2, h: 0.8 });
  text(s, [
    { text: 'Date', options: { fontSize: 11, color: NAVY_SOFT, breakLine: true } },
    { text: DATE, options: { fontSize: 18, bold: true, color: 'FFFFFF' } },
  ], { x: 4.0, y: 5.4, w: 3.0, h: 0.8 });
  card(s, 7.55, 1.65, 5.2, 3.25 + 0.08, { fill: '13294B', noLine: true, r: 0.04, name: 'Screenshot backing' });
  s.addImage({ data: await shotData('dashboard'), x: 7.63, y: 1.73, w: 5.04, h: 3.15, altText: 'Home page of the Inventory Visibility Dashboard', objectName: 'Cover screenshot' });
  text(s, 'Release v1.5.0  ·  React, Node.js, SQLite / PostgreSQL  ·  GenAI internship project', { x: 7.55, y: 5.1, w: 5.2, h: 0.3, fontSize: 11, color: NAVY_SOFT, align: 'right' });
  text(s, 'All stock data is simulated demo data for 18 fictional locations.', { x: 0.75, y: 6.85, w: 8, h: 0.3, fontSize: 9, italic: true, color: NAVY_SOFT });
  s.addNotes(`Good morning. I am ${AUTHOR}. This presentation covers the Inventory Visibility Dashboard: why it was built, the requirements, how I worked, the architecture, the finished product, its value and risks, and the quality evidence. All figures come from the running app (release 1.5.0) on its simulated demo data.`);

  // 2. At a glance
  s = content('Overview', 'The project at a glance', 'Every figure below is read from the running application and checked against the database.');
  const glance = [
    [I.warehouse, '18', 'locations in one view', '5 warehouses and 13 stores in 5 regions'],
    [I.boxes, '180', 'products tracked', '6 categories; each store carries its own range'],
    [I.layers, '2,253', 'stock positions', 'on hand, reserved and available per location'],
    [I.rupee, '₹5.30 Cr', 'stock value at cost', '+9.8% vs 30 days ago'],
    [I.check, '368 / 368', 'automated tests passing', '262 server and 106 client tests'],
    [I.scale, '0%', 'variance vs the database', '29 of 29 reconciliation checks'],
  ];
  for (let i = 0; i < glance.length; i++) {
    const [ic, big, lab, sub] = glance[i];
    const x = 0.6 + (i % 3) * 4.1, y = 1.75 + Math.floor(i / 3) * 2.5;
    card(s, x, y, 3.93, 2.25, { shadow: true, name: `${lab} card` });
    await iconCircle(s, ic, x + 0.3, y + 0.3, 0.62, H.dk2, 'FFFFFF', lab);
    text(s, big, { x: x + 0.3, y: y + 1.0, w: 3.4, h: 0.6, fontSize: 32, bold: true, color: H.dk2, fontFace: THEME.headFontFace });
    text(s, lab, { x: x + 0.3, y: y + 1.6, w: 3.4, h: 0.28, fontSize: 13, bold: true, color: H.dk1 });
    text(s, sub, { x: x + 0.3, y: y + 1.88, w: 3.4, h: 0.28, fontSize: 11, color: MUTED });
  }
  s.addNotes('Eighteen locations, 180 products and 2,253 stock positions are visible in one place. The stock is worth 5.30 crore at cost. 368 automated tests pass, and the dashboard figures match an independent SQL check exactly.');

  // 3. Why
  s = content('Overview', 'Why we built it: one trusted view of stock', 'Each team worked from its own spreadsheets, so problems surfaced only after they had cost money.');
  card(s, 0.6, 1.7, 5.9, 3.35, { fill: 'FFFFFF', shadow: true, name: 'Problem card' });
  await iconCircle(s, I.warn, 0.9, 1.95, 0.55, H.accent5, 'FFFFFF', 'Problem');
  text(s, 'The problem', { x: 1.6, y: 2.0, w: 4.5, h: 0.45, fontSize: 18, bold: true, color: H.accent5, fontFace: THEME.headFontFace, valign: 'middle' });
  text(s, bullets([
    'Stock spread over 18 locations with no single, current view',
    'Stock-outs found only when a customer asks for the item',
    'Overstock ties up cash, and nobody is prompted to stop ordering',
    'Reports are compiled by hand and are out of date when sent',
  ]), { x: 0.95, y: 2.7, w: 5.3, h: 2.2, fontSize: 13 });
  card(s, 6.83, 1.7, 5.9, 3.35, { fill: H.dk2, noLine: true, shadow: true, name: 'Objectives card' });
  await iconCircle(s, I.bullseye, 7.13, 1.95, 0.55, H.accent2, H.dk2, 'Objectives');
  text(s, 'Our objectives', { x: 7.83, y: 2.0, w: 4.5, h: 0.45, fontSize: 18, bold: true, color: H.accent2, fontFace: THEME.headFontFace, valign: 'middle' });
  text(s, bullets([
    'One live view of stock across every location',
    'Flag shortages and overstock automatically',
    'Each role sees exactly what it should, enforced by the server',
    'Suggest the fix: move stock first, then order the rest',
    'Plain-English insights built only on real data',
  ]), { x: 7.18, y: 2.7, w: 5.3, h: 2.25, fontSize: 13, color: 'FFFFFF' });
  text(s, 'WHO USES IT', { x: 0.6, y: 5.3, w: 4, h: 0.3, fontSize: 11, bold: true, color: H.accent2, charSpacing: 2 });
  const roles = [
    [I.clipboard, 'Inventory Planner', 'All locations; transfers, imports, purchase orders'],
    [I.store, 'Store Manager', 'One per location (18); sees only their own'],
    [I.chart, 'Operations Head', 'All locations; KPIs, stock ageing, activity log'],
  ];
  for (let i = 0; i < roles.length; i++) {
    const x = 0.6 + i * 4.1;
    await iconCircle(s, roles[i][0], x, 5.72, 0.6, H.accent1, 'FFFFFF', roles[i][1]);
    text(s, [{ text: roles[i][1], options: { bold: true, fontSize: 14, breakLine: true } }, { text: roles[i][2], options: { fontSize: 11.5, color: MUTED } }], { x: x + 0.75, y: 5.7, w: 3.25, h: 0.8 });
  }
  s.addNotes('The problem was not a lack of data but a lack of one trusted view. The objectives were one live view, automatic warnings, role-based access, suggested fixes, and AI that explains real numbers. Three roles use it, each with different access.');

  // =====================================================================================
  section('Requirements', '01', 'Requirements and user stories', 'What the business needed, and how each need became a testable requirement and story');

  // 5. Six needs
  s = content('Requirements', 'Six business needs shaped the design', 'Each need maps to functional requirements in the SRS and to automated tests.');
  const needs = [
    [I.eye, 'One view of stock', 'On hand, reserved and available for 180 products at 18 locations, filtered by region and location'],
    [I.bell, 'Early warning', 'Automatic alerts from reorder points and maximum stock, checked every 5 minutes, ranked by severity'],
    [I.shield, 'The right access', 'Planner, Store Manager and Operations Head; every rule enforced on the server, not just hidden in the UI'],
    [I.scale, 'Numbers people trust', 'One KPI dictionary with formulas; the dashboard reconciles to the database at 0% variance'],
    [I.exchange, 'From insight to action', 'Suggested transfers, draft purchase orders, printable reports and safe stock import'],
    [I.robot, 'Explained in plain English', 'A daily summary and Q&A that use only the data the user may see, with the data shown'],
  ];
  for (let i = 0; i < needs.length; i++) {
    const x = 0.6 + (i % 3) * 4.1, y = 1.7 + Math.floor(i / 3) * 2.55;
    card(s, x, y, 3.93, 2.3, { shadow: true, name: `${needs[i][1]} card` });
    await iconCircle(s, needs[i][0], x + 0.28, y + 0.28, 0.6, H.dk2, 'FFFFFF', needs[i][1]);
    text(s, `Need ${i + 1}`, { x: x + 1.05, y: y + 0.3, w: 2.6, h: 0.25, fontSize: 10.5, bold: true, color: H.accent2 });
    text(s, needs[i][1], { x: x + 1.05, y: y + 0.55, w: 2.75, h: 0.35, fontSize: 15, bold: true, color: H.dk2 });
    text(s, needs[i][2], { x: x + 0.28, y: y + 1.12, w: 3.4, h: 1.05, fontSize: 12, color: MUTED });
  }

  // 6. Functional requirements
  s = content('Requirements', '28 functional requirements: all 28 built', 'FR-20 to FR-28 were added in release 1.4.0; FR-14 and FR-19 were finished in 1.5.0. All 13 NFRs are met.');
  s.addChart(pres.charts.DOUGHNUT, [{ name: 'Requirements', labels: ['Built'], values: [28] }], {
    x: 0.6, y: 1.65, w: 4.0, h: 4.6, holeSize: 62, chartColors: [H.accent3, H.accent4, '9AA3B2'],
    showValue: true, dataLabelColor: 'FFFFFF', dataLabelFontSize: 12, dataLabelFontBold: true,
    showLegend: true, legendPos: 'b', legendFontSize: 11, legendFontFace: '+mn-lt', dataLabelFontFace: '+mn-lt',
    showTitle: true, title: 'Status of FR-01 to FR-28', titleFontSize: 13, titleColor: H.dk2, titleFontFace: '+mn-lt',
    objectName: 'Requirements status chart',
  });
  table(s, ['Area', 'Requirements', 'What they cover', 'Status'], [
    ['Sign-in and access', 'FR-01, FR-02', 'Secure sign-in; stock per location; role and location scope', status('Built', H.accent3)],
    ['Home and KPIs', 'FR-03 to FR-06, FR-20', 'Status rules, 7 KPI cards, charts, top 5 at risk, "Needs action today"', status('Built', H.accent3)],
    ['Inventory and products', 'FR-07 to FR-09, FR-12', 'Search, filter, sort, days of cover, reorder, CSV and Excel export', status('Built', H.accent3)],
    ['Alerts', 'FR-10, FR-11, FR-25', 'Automatic alerts, acknowledge / resolve, email or webhook notifications', status('Built', H.accent3)],
    ['AI Insights', 'FR-15 to FR-17', 'Daily summary, grounded Q&A, "review before acting" label', status('Built', H.accent3)],
    ['Acting on problems', 'FR-21 to FR-24, FR-26', 'Transfers, purchase-order drafts, reports, stock import, activity log', status('Built', H.accent3)],
    ['Analysis', 'FR-13, FR-18, FR-27, FR-28', 'PDF report, region filter, stock ageing, regions summary', status('Built', H.accent3)],
    ['Date range', 'FR-19', '30 / 60 / 90-day presets or any custom from–to range (v1.5)', status('Built', H.accent3)],
    ['Backorders', 'FR-14', 'Open backorders, fulfilled oldest first when stock arrives (v1.5)', status('Built', H.accent3)],
  ], { x: 4.85, y: 1.75, w: 7.88, colW: [1.75, 1.75, 3.33, 1.05], rowH: 0.47 });

  // 7. User stories
  s = content('Requirements', '28 user stories across eight epics', 'Every story has Given / When / Then acceptance criteria and at least one automated test.');
  table(s, ['Epic', 'Stories', 'Example story'], [
    ['A  Access and security', '2', '"As a Store Manager, I want to see only my store\'s data, so other stores\' figures stay private."'],
    ['B  Home', '3', '"As an Operations Head, I want to see stock health at a glance, so I know where to look first."'],
    ['C  Inventory and products', '5', '"As a Planner, I want to know how long stock will last and how much to reorder."'],
    ['D  Alerts', '3', '"As a Planner, I want to resolve an alert without it bouncing straight back."'],
    ['E  AI Insights', '3', '"As a manager, I want to ask questions about stock in plain English."'],
    ['F  Quality for every user', '1', '"As a keyboard or screen-reader user, I want to use every page."'],
    ['G  Later phase (v1.5)', '2', 'Backorders and the custom date range, both built in release 1.5.0 (Phase 2)'],
    ['H  Acting on problems (v1.4)', '9', '"As a Planner, I want to move stock from surplus to shortage before buying more."'],
  ], { y: 1.7, colW: [3.0, 0.95, 8.18], rowH: 0.52 });
  text(s, [
    { text: '28 of 28 built', options: { bold: true, color: H.accent3 } }, { text: '   ·   ', options: { color: MUTED } },
    { text: 'the last two (backorders, custom date range) arrived in release 1.5.0', options: { color: MUTED } },
  ], { x: 0.6, y: 6.5, w: 12.13, h: 0.3, fontSize: 13 });

  // =====================================================================================
  section('How we worked', '02', 'How we worked', 'Seven steps from problem to handover, delivered in four weeks, plus releases 1.4.0 and 1.5.0');

  // 9. Work procedure
  s = content('How we worked', 'Work procedure: seven steps from problem to handover', 'Each step ended with a check before the next one started.');
  const steps = [
    [I.search, 'Discover', 'Problem, users and the three roles'],
    [I.file, 'Define', 'Charter, SRS, KPI dictionary, user stories'],
    [I.drafting, 'Design', 'Architecture, data model, stock rules, UI'],
    [I.code, 'Build', 'API, pages and AI in small, runnable steps'],
    [I.userCheck, 'Review', 'Every step read, run and approved by me'],
    [I.vial, 'Test', 'Tests, SQL reconciliation, accessibility'],
    [I.handshake, 'Hand over', 'Runbook, user manual, nine deliverables'],
  ];
  const sw = 1.6, sg = 0.155;
  for (let i = 0; i < steps.length; i++) {
    const x = 0.6 + i * (sw + sg);
    card(s, x, 1.75, sw, 3.6, { fill: i % 2 ? 'FFFFFF' : SOFT, name: `${steps[i][1]} step` });
    text(s, String(i + 1), { x: x + 0.18, y: 1.9, w: 0.8, h: 0.5, fontSize: 24, bold: true, color: H.accent2, fontFace: THEME.headFontFace });
    await iconCircle(s, steps[i][0], x + (sw - 0.7) / 2, 2.5, 0.7, H.dk2, 'FFFFFF', steps[i][1]);
    text(s, steps[i][1], { x: x + 0.1, y: 3.4, w: sw - 0.2, h: 0.35, fontSize: 15, bold: true, color: H.dk2, align: 'center' });
    text(s, steps[i][2], { x: x + 0.15, y: 3.85, w: sw - 0.3, h: 1.3, fontSize: 11.5, color: MUTED, align: 'center' });
    if (i < steps.length - 1) arrow(s, x + sw + 0.01, 2.85, x + sw + sg - 0.01, 2.85, { color: H.accent2, width: 1.25, name: 'Step arrow' });
  }
  card(s, 0.6, 5.65, 12.13, 0.8, { fill: SOFT, noLine: true, name: 'Working note' });
  text(s, [
    { text: 'How AI was used: ', options: { bold: true, color: H.dk2 } },
    { text: 'Claude drafted most of the code, tests and documents from my specification. I wrote the specification, reviewed and ran every step, and made every decision.' },
  ], { x: 0.85, y: 5.65, w: 11.7, h: 0.8, fontSize: 13, valign: 'middle' });

  // 10. Timeline
  s = content('How we worked', 'Delivered in four weeks, then releases 1.4.0 and 1.5.0', 'Two milestones a week, each ending with an exit check from the project charter.');
  const tl = [
    ['Kick-off, charter and requirements', 0, 0.5, H.accent1],
    ['Database schema and 90-day simulated data', 0.5, 0.5, H.accent1],
    ['API, sign-in and role-based access', 1, 0.5, H.accent1],
    ['Design system and app shell', 1.5, 0.5, H.accent1],
    ['Home, Inventory explorer, Product detail', 2, 0.5, H.accent1],
    ['Alerts center and AI Insights', 2.5, 0.5, H.accent1],
    ['Claude provider; accessibility and performance', 3, 0.5, H.accent1],
    ['QA, reconciliation, documents, handover', 3.5, 0.5, H.accent1],
    ['Release 1.4.0: transfers, POs, import, notifications', 4, 1, H.accent2],
    ['Release 1.5.0: Phase 2 (sync, backorders, forecast)', 5, 1, H.accent3],
  ];
  const gx = 5.0, gw = 7.73, cols = 6, cw = gw / cols, gy = 1.7, rh = 0.4;
  const heads = ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'v1.4', 'v1.5'];
  for (let c = 0; c < cols; c++) {
    text(s, heads[c], { x: gx + c * cw, y: gy, w: cw, h: 0.3, fontSize: 11, bold: true, color: c >= cols - 2 ? H.accent2 : MUTED, align: 'center' });
    s.addShape(S.LINE, { x: gx + c * cw, y: gy + 0.35, w: 0, h: tl.length * rh + 0.1, line: { color: LINE, width: 0.5, dashType: 'dash' }, objectName: 'Grid line' });
  }
  for (let r = 0; r < tl.length; r++) {
    const [lab, start, len, col] = tl[r];
    const y = gy + 0.45 + r * rh;
    if (r % 2 === 0) s.addShape(S.RECTANGLE, { x: 0.6, y: y - 0.04, w: 12.13, h: rh, fill: { color: SOFT }, line: { type: 'none' }, objectName: 'Row band' });
    text(s, lab, { x: 0.7, y, w: 4.25, h: rh - 0.08, fontSize: 12, valign: 'middle', bold: r >= 8, color: r >= 8 ? H.dk2 : H.dk1 });
    s.addShape(S.ROUNDED_RECTANGLE, { x: gx + start * cw + 0.08, y: y + 0.07, w: len * cw - 0.16, h: rh - 0.22, rectRadius: 0.06, fill: { color: col }, line: { type: 'none' }, objectName: `${lab} bar` });
  }
  const tY = gy + 0.55 + tl.length * rh;
  const facts = [[I.flag, 'Start', 'Week 1: charter approved'], [I.check, 'Handover', 'Week 4: nine deliverables'], [I.clock, 'Releases', '1.4.0 on 15 Dec, 1.5.0 on 18 Dec 2026']];
  for (let i = 0; i < facts.length; i++) {
    const x = 0.6 + i * 4.1;
    await iconCircle(s, facts[i][0], x, tY, 0.46, i === 2 ? H.accent2 : H.dk2, 'FFFFFF', facts[i][1]);
    text(s, [{ text: `${facts[i][1]}  `, options: { bold: true, color: H.dk2 } }, { text: facts[i][2], options: { color: MUTED } }], { x: x + 0.58, y: tY, w: 3.4, h: 0.46, fontSize: 12.5, valign: 'middle' });
  }

  // =====================================================================================
  section('Architecture', '03', 'Architecture and technology', 'Four clear layers, one rule engine, and security checked on every request');

  // 12. Architecture
  s = content('Architecture', 'Architecture: four layers, one source of rules', 'The screen hides what a role cannot do; the API enforces it on every request.');
  const layers = [
    [I.desktop, 'Web app', 'React 18 + TypeScript, Vite, TanStack Query, Recharts', 'Home · Inventory · Alerts · AI · Transfers · POs · Reports · Admin'],
    [I.server, 'API', 'Node.js + Express; Zod validation on every input', 'Sign-in via httpOnly cookie · role and location scope · 40 endpoints'],
    [I.cogs, 'Services', 'One stock-rules module used everywhere', 'KPIs · alerts · transfers · POs · backorders · import · sync · forecast · AI'],
    [I.database, 'Data', 'Prisma ORM: SQLite (development), PostgreSQL 16 (production)', '11 tables · 2,253 stock positions · 2,14,034 movements'],
  ];
  for (let i = 0; i < layers.length; i++) {
    const y = 1.7 + i * 1.2;
    card(s, 0.6, y, 8.1, 0.95, { fill: i === 2 ? 'EEF3FA' : 'FFFFFF', line: i === 2 ? H.accent1 : LINE, name: `${layers[i][1]} layer` });
    await iconCircle(s, layers[i][0], 0.8, y + 0.17, 0.6, H.dk2, 'FFFFFF', layers[i][1]);
    text(s, layers[i][1], { x: 1.55, y: y + 0.12, w: 1.5, h: 0.35, fontSize: 15, bold: true, color: H.dk2 });
    text(s, layers[i][2], { x: 3.05, y: y + 0.12, w: 5.5, h: 0.35, fontSize: 12.5, bold: true });
    text(s, layers[i][3], { x: 1.55, y: y + 0.5, w: 7.0, h: 0.35, fontSize: 11.5, color: MUTED });
    if (i < layers.length - 1) arrow(s, 4.65, y + 0.96, 4.65, y + 1.19, { color: H.accent1, width: 1.25 });
  }
  const side = [
    [I.clock, 'Scheduled jobs', 'Alerts every 5 minutes, new High alerts sent by email, webhook or outbox; optional ERP / WMS sync every 15 minutes.'],
    [I.robot, 'AI service', 'Finds the intent, fetches the facts, then writes. Offline assistant by default; Claude optional, with automatic fallback.'],
    [I.lock, 'Security', 'bcrypt passwords, 8-hour httpOnly cookie, Helmet headers, AI rate limit, and an activity log.'],
  ];
  for (let i = 0; i < side.length; i++) {
    const y = 1.7 + i * 1.6;
    card(s, 9.0, y, 3.73, 1.4, { fill: SOFT, noLine: true, name: `${side[i][1]} card` });
    await iconCircle(s, side[i][0], 9.18, y + 0.18, 0.46, H.accent2, H.dk2, side[i][1]);
    text(s, side[i][1], { x: 9.78, y: y + 0.2, w: 2.8, h: 0.4, fontSize: 14, bold: true, color: H.dk2, valign: 'middle' });
    text(s, side[i][2], { x: 9.2, y: y + 0.68, w: 3.4, h: 0.7, fontSize: 10.5, color: MUTED });
  }

  // 13. Technologies
  s = content('Architecture', 'Technologies used, and why', 'Free, widely used tools and one language (TypeScript) from browser to database.');
  table(s, ['Layer', 'Technologies', 'Why this choice'], [
    ['Frontend', 'React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts, React Router', 'Fast pages, cached data, accessible charts; code-split so sign-in loads 86 kB'],
    ['API', 'Node.js, Express, Zod, JWT in an httpOnly cookie, bcrypt, Helmet', 'Every input validated; the token never sits in browser storage'],
    ['Data', 'SQLite (development), PostgreSQL 16 (production); Prisma ORM and migrations; 90-day seed', 'No database server needed to develop; PostgreSQL through a generated schema'],
    ['Files and messages', 'exceljs (Excel import and export), nodemailer (email), chat webhook', 'Excel in and out without Office; alerts reach people outside the app'],
    ['GenAI', 'Offline assistant; Claude through the Anthropic SDK (optional)', 'Works with no key and no cost; Claude only phrases facts the server fetched'],
    ['Quality', 'Vitest, Supertest, Testing Library, axe-core, Playwright screenshots', 'Unit, API, UI and accessibility tests run with one command'],
    ['Delivery', 'npm workspaces monorepo, Git and GitHub (private); Docker Compose with Caddy', 'One command each to install, seed, test, build and run; HTTPS and backups in production'],
  ], { y: 1.7, colW: [1.9, 5.3, 4.93], rowH: 0.62 });

  // 14. Request flow
  s = content('Architecture', 'How one request is processed', 'Example: a Store Manager opens the inventory list.');
  const flow = [
    ['Browser', 'Page asks for data; cached results show instantly'],
    ['Sign-in check', 'The httpOnly cookie is verified; the user is a Manager'],
    ['Validate', 'Zod checks every query value; bad values return 400'],
    ['Scope', 'The location is forced to the Manager\'s own store'],
    ['Service', 'Stock rules work out status, days of cover, reorder'],
    ['Response', 'One page of rows; errors use one standard format'],
  ];
  const fw = 1.95, fg = 0.087;
  for (let i = 0; i < flow.length; i++) {
    const x = 0.6 + i * (fw + fg);
    s.addShape(i === 0 ? S.PENTAGON : S.CHEVRON, { x, y: 1.85, w: fw + 0.1, h: 0.8, fill: { color: i % 2 ? H.accent1 : H.dk2 }, line: { type: 'none' }, objectName: `${flow[i][0]} chevron` });
    text(s, `${i + 1}  ${flow[i][0]}`, { x: x + 0.32, y: 1.85, w: fw - 0.4, h: 0.8, fontSize: 13, bold: true, color: 'FFFFFF', valign: 'middle' });
    card(s, x + 0.05, 2.85, fw - 0.05, 1.55, { fill: SOFT, noLine: true, name: `${flow[i][0]} detail` });
    text(s, flow[i][1], { x: x + 0.18, y: 2.98, w: fw - 0.3, h: 1.35, fontSize: 12.5, color: H.dk1 });
  }
  card(s, 0.6, 4.75, 12.13, 1.45, { fill: 'FFFFFF', line: H.accent2, lineW: 1, name: 'Result note' });
  await iconCircle(s, I.shield, 0.85, 5.18, 0.6, H.accent2, H.dk2, 'Enforced');
  text(s, [
    { text: 'Result: ', options: { bold: true, color: H.dk2 } },
    { text: 'the Manager receives 150 of the 2,253 stock positions (their own store only). Changing the web address to another store returns 403; a product their store does not carry returns "not found". 12 automated access tests prove these rules.' },
  ], { x: 1.65, y: 4.85, w: 10.85, h: 1.25, fontSize: 13.5, valign: 'middle' });

  // 15. Stock rules
  s = content('Architecture', 'Clear rules turn raw numbers into actions', 'One stock-rules module decides every status, so the Home page, alerts, reports and AI always agree.');
  const bands = [
    ['Out of stock', 'Available = 0', 'High-severity alert; reorder now', H.accent5, 2.4],
    ['Low stock', 'At or below the reorder point', 'Alert; plan a transfer or reorder', H.accent4, 3.0],
    ['Healthy', 'Between reorder point and max', 'No action needed', H.accent3, 3.7],
    ['Overstock', 'On hand above max stock', 'Pause orders; offer stock to others', H.accent6, 3.03],
  ];
  let bx = 0.6;
  for (const [name, rule, act, col, w] of bands) {
    s.addShape(S.RECTANGLE, { x: bx, y: 1.75, w, h: 0.7, fill: { color: col }, line: { color: 'FFFFFF', width: 1 }, objectName: `${name} band` });
    text(s, name, { x: bx, y: 1.75, w, h: 0.7, fontSize: 15, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
    text(s, [{ text: rule, options: { bold: true, breakLine: true } }, { text: act, options: { color: MUTED } }], { x: bx + 0.1, y: 2.55, w: w - 0.2, h: 0.75, fontSize: 11.5, align: 'center' });
    bx += w;
  }
  text(s, 'Available stock = on hand minus reserved. Read left to right as available stock rises.', { x: 0.6, y: 3.35, w: 12.13, h: 0.3, fontSize: 11, italic: true, color: MUTED, align: 'center' });
  const kpis = [
    [I.hourglass, 'Days of cover', 'available ÷ average units sold per day (last 30 days)', '5,990 ÷ 313.0 = 19.1 days', 'Sugar 1kg across its 14 locations; but 0 days at Lucknow Amausi Warehouse'],
    [I.cart, 'Suggested reorder', 'when at or below the reorder point: refill to max, in packs of 5', '1,055 → 520 units', 'Sugar 1kg at Lucknow: only 520 after a suggested 535-unit transfer'],
  ];
  for (let i = 0; i < kpis.length; i++) {
    const x = 0.6 + i * 6.165;
    card(s, x, 3.85, 5.965, 2.75, { shadow: true, name: `${kpis[i][1]} card` });
    await iconCircle(s, kpis[i][0], x + 0.3, 4.1, 0.6, H.dk2, 'FFFFFF', kpis[i][1]);
    text(s, kpis[i][1], { x: x + 1.05, y: 4.1, w: 4.6, h: 0.32, fontSize: 16, bold: true, color: H.dk2 });
    text(s, kpis[i][2], { x: x + 1.05, y: 4.42, w: 4.7, h: 0.32, fontSize: 11.5, italic: true, color: MUTED });
    text(s, kpis[i][3], { x: x + 0.3, y: 5.05, w: 5.4, h: 0.7, fontSize: 30, bold: true, color: H.accent1, fontFace: THEME.headFontFace });
    text(s, kpis[i][4], { x: x + 0.3, y: 5.85, w: 5.4, h: 0.55, fontSize: 11.5, color: MUTED });
  }

  // 16. Alerts lifecycle
  s = content('Architecture', 'Alerts that run themselves, and reach people', 'Rules decide, people act, and the job tidies up. The AI never decides an alert.');
  const an = [
    ['Stock check', 'every 5 minutes', 0.6, 2.4, 'FFFFFF', '8A94A6'],
    ['Open', 'severity set by rule', 3.6, 2.4, 'FBEDEB', H.accent5],
    ['Acknowledged', '"I am on it" (any role)', 6.6, 1.7, 'FDF3E1', H.accent4],
    ['Resolved', 'by a Planner or Ops Head', 9.6, 1.7, 'E8F4EE', H.accent3],
    ['Closed by the job', 'stock is healthy again', 6.6, 3.2, 'EEF1F5', '8A94A6'],
  ];
  for (const [h, sub, x, y, f, l] of an) {
    card(s, x, y, 2.6, 0.95, { fill: f, line: l, lineW: 1.25, name: `${h} node` });
    text(s, [{ text: h, options: { bold: true, breakLine: true, color: H.dk2 } }, { text: sub, options: { fontSize: 11, color: MUTED } }], { x, y, w: 2.6, h: 0.95, fontSize: 14, align: 'center', valign: 'middle' });
  }
  arrow(s, 3.2, 2.87, 3.6, 2.87);
  arrow(s, 6.2, 2.75, 6.6, 2.3);
  arrow(s, 6.2, 3.05, 6.6, 3.55);
  arrow(s, 9.2, 2.17, 9.6, 2.17);
  text(s, '24-hour cooldown after a manual resolve, so an alert does not bounce straight back', { x: 9.4, y: 2.8, w: 3.33, h: 0.6, fontSize: 11, italic: true, color: MUTED });
  const anotes = [
    [I.bell, 'High alerts reach people', 'New High-severity alerts are sent as one digest by email (SMTP) or a chat webhook. With no channel set up they are kept in the in-app outbox.'],
    [I.history, 'Key actions are recorded', 'Acknowledge, resolve, transfers, imports and exports go to the activity log: who, what and when.'],
    [I.chart, 'Today\'s alert picture', '468 open, 212 acknowledged and 30 resolved alerts; 158 open alerts are High severity.'],
  ];
  for (let i = 0; i < anotes.length; i++) {
    const x = 0.6 + i * 4.1;
    card(s, x, 4.65, 3.93, 1.95, { fill: SOFT, noLine: true, name: `${anotes[i][1]} card` });
    await iconCircle(s, anotes[i][0], x + 0.25, 4.85, 0.5, H.dk2, 'FFFFFF', anotes[i][1]);
    text(s, anotes[i][1], { x: x + 0.9, y: 4.85, w: 2.9, h: 0.5, fontSize: 14, bold: true, color: H.dk2, valign: 'middle' });
    text(s, anotes[i][2], { x: x + 0.25, y: 5.45, w: 3.45, h: 1.1, fontSize: 12, color: MUTED });
  }

  // =====================================================================================
  section('The product', '04', 'The finished product', 'A Home page that says what to do today, and pages to act on it');

  // 18. Home
  s = content('The product', 'Home: what needs action today, at a glance', 'Clicking the logo returns here from anywhere in the app.');
  await shot(s, 'dashboard', 0.6, 1.65, 7.6, 'Home page');
  const homeCalls = [
    [I.chart, '7 KPI cards', 'Now with stockout rate (5.3%); each with its change vs 30 days ago'],
    [I.exchange, 'Needs action today', '308 suggested transfers, ₹99.2 L of reorders across 12 suppliers, 158 High alerts'],
    [I.hourglass, 'Trends and ageing', '30 / 60 / 90-day value trend; ₹73.3 L tied up in slow stock'],
    [I.map, 'Click to drill in', 'Category, location and region charts open the matching items'],
  ];
  for (let i = 0; i < homeCalls.length; i++) {
    const y = 1.65 + i * 1.2;
    await iconCircle(s, homeCalls[i][0], 8.55, y + 0.05, 0.55, H.dk2, 'FFFFFF', homeCalls[i][1]);
    text(s, [{ text: homeCalls[i][1], options: { bold: true, color: H.dk2, fontSize: 14, breakLine: true } }, { text: homeCalls[i][2], options: { color: MUTED, fontSize: 11.5 } }], { x: 9.25, y, w: 3.48, h: 1.05 });
  }

  // 19. Inventory + product
  s = content('The product', 'Find any item, and see where it is and how long it will last', 'Filters live in the web address, so a view can be bookmarked or shared.');
  await shot(s, 'inventory', 0.6, 1.65, 5.9, 'Inventory explorer');
  await shot(s, 'product', 6.83, 1.65, 5.9, 'Product detail');
  text(s, [{ text: 'Inventory explorer', options: { bold: true, color: H.dk2, breakLine: true } }, { text: 'Search, filter by region, location, category and status, sort, and export to CSV or Excel.', options: { color: MUTED } }], { x: 0.6, y: 5.5, w: 5.9, h: 0.9, fontSize: 12.5 });
  text(s, [{ text: 'Product detail', options: { bold: true, color: H.dk2, breakLine: true } }, { text: 'Stock at every location, days of cover, suggested reorder, 90 days of movements.', options: { color: MUTED } }], { x: 6.83, y: 5.5, w: 5.9, h: 0.9, fontSize: 12.5 });

  // 20. Alert to decision
  s = content('The product', 'From alert to decision: move stock first, then buy', 'Worked example from today\'s data: Sugar 1kg.');
  await shot(s, 'transfers', 0.6, 1.65, 6.6, 'Transfers page');
  const story = [
    ['Flagged', 'Out of stock at Lucknow Amausi Warehouse, selling ~19.6 a day', H.accent5],
    ['Surplus found', 'Mumbai Central Warehouse holds 2,314, which is 554 above its max', H.accent6],
    ['Transfer suggested', 'Move 535 units Mumbai → Lucknow, with the reason shown', H.accent1],
    ['Approved in one click', 'Stock, alerts and the Home page update at once', H.accent3],
    ['Order only the rest', 'The purchase-order draft now orders 520, not 1,055', H.accent2],
    ['On the record', 'The transfer appears in the activity log', H.dk2],
  ];
  for (let i = 0; i < story.length; i++) {
    const y = 1.7 + i * 0.75;
    s.addShape(S.OVAL, { x: 7.55, y: y + 0.05, w: 0.36, h: 0.36, fill: { color: story[i][2] }, line: { type: 'none' }, objectName: `${story[i][0]} dot` });
    if (i < story.length - 1) s.addShape(S.LINE, { x: 7.73, y: y + 0.41, w: 0, h: 0.39, line: { color: LINE, width: 1.5 }, objectName: 'Story line' });
    text(s, [{ text: story[i][0], options: { bold: true, color: H.dk2, breakLine: true } }, { text: story[i][1], options: { color: MUTED, fontSize: 11.5 } }], { x: 8.1, y: y - 0.02, w: 4.63, h: 0.72, fontSize: 13.5 });
  }
  text(s, 'Across all locations today: 308 suggested transfers move 25,840 units worth ₹48.6 L before anything is bought.', { x: 0.6, y: 5.95, w: 6.6, h: 0.6, fontSize: 12, italic: true, color: MUTED });

  // 21. Live snapshot
  s = content('The product', 'Live snapshot: ₹5.30 Cr of stock across 18 locations', '2,253 stock positions classified by the stock rules (demo data as of 17 Dec 2026).');
  const cats = ['Apparel', 'Beverages & Snacks', 'Electronics', 'Grocery', 'Home & Kitchen', 'Personal Care'];
  s.addChart(pres.charts.BAR, [
    { name: 'Healthy', labels: cats, values: [270, 260, 255, 277, 257, 254] },
    { name: 'Low', labels: cats, values: [43, 52, 43, 43, 53, 45] },
    { name: 'Out of stock', labels: cats, values: [23, 22, 14, 17, 27, 17] },
    { name: 'Overstock', labels: cats, values: [35, 54, 56, 49, 44, 43] },
  ], {
    x: 0.6, y: 1.6, w: 7.4, h: 5.1, barDir: 'col', barGrouping: 'stacked', chartColors: [H.accent3, H.accent4, H.accent5, H.accent6],
    showLegend: true, legendPos: 'b', legendFontSize: 11, legendFontFace: '+mn-lt',
    catAxisLabelColor: MUTED, valAxisLabelColor: MUTED, catAxisLabelFontSize: 10.5, valAxisLabelFontSize: 10, catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt',
    valGridLine: { color: 'E5E8EE', size: 0.5 }, catGridLine: { style: 'none' },
    showTitle: true, title: 'Stock health by category (stock positions)', titleFontSize: 13, titleColor: H.dk2, titleFontFace: '+mn-lt',
    objectName: 'Stock health by category chart',
  });
  const tiles = [['1,573', 'Healthy', H.accent3], ['279', 'Low stock', H.accent4], ['120', 'Out of stock', H.accent5], ['281', 'Overstock', H.accent6]];
  for (let i = 0; i < tiles.length; i++) {
    const x = 8.35 + (i % 2) * 2.24, y = 1.7 + Math.floor(i / 2) * 1.95;
    card(s, x, y, 2.14, 1.8, { shadow: true, name: `${tiles[i][1]} tile` });
    s.addShape(S.OVAL, { x: x + 0.25, y: y + 0.28, w: 0.28, h: 0.28, fill: { color: tiles[i][2] }, line: { type: 'none' }, objectName: `${tiles[i][1]} marker` });
    text(s, tiles[i][0], { x: x + 0.25, y: y + 0.65, w: 1.8, h: 0.6, fontSize: 28, bold: true, color: tiles[i][2], fontFace: THEME.headFontFace });
    text(s, tiles[i][1], { x: x + 0.25, y: y + 1.25, w: 1.8, h: 0.3, fontSize: 12.5, color: H.dk1 });
  }
  text(s, 'vs 30 days ago: low stock fell from 501 to 279; out of stock rose from 13 to 120. Home & Kitchen has the most stock-outs (27).', { x: 8.35, y: 5.65, w: 4.38, h: 0.95, fontSize: 11.5, color: MUTED });

  // 22. Locations
  s = content('The product', 'Where the stock is: warehouses hold 62.5%', 'Stock value at cost by location (₹ lakh); dashboard figures match the database for all 18.');
  const locs = [['Mumbai WH', 82.3], ['Hyderabad WH', 72.6], ['Delhi WH', 71.4], ['Ahmedabad WH', 55.4], ['Lucknow WH', 49.5], ['Bengaluru', 33.3], ['Pune', 23.0], ['Chennai', 19.9], ['Jaipur', 15.3], ['Kolkata', 14.9], ['Kochi', 14.8], ['Chandigarh', 14.2], ['Indore', 13.0], ['Surat', 12.7], ['Coimbatore', 11.2], ['Guwahati', 10.4], ['Bhubaneswar', 8.5], ['Nagpur', 7.4]];
  s.addChart(pres.charts.BAR, [{ name: 'Stock value (₹ lakh)', labels: locs.map((l) => l[0]).reverse(), values: locs.map((l) => l[1]).reverse() }], {
    x: 0.6, y: 1.55, w: 7.2, h: 5.3, barDir: 'bar', chartColors: [H.accent1], showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 9, dataLabelColor: MUTED, dataLabelFormatCode: '0.0',
    catAxisLabelColor: H.dk1, valAxisHidden: true, catAxisLabelFontSize: 10, catAxisLabelFontFace: '+mn-lt', dataLabelFontFace: '+mn-lt',
    valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, showLegend: false, barGapWidthPct: 45,
    objectName: 'Stock value by location chart',
  });
  table(s, ['Region', 'Locations', 'Value at cost', 'Share'], [
    ['West', '4', '₹1,73,33,562', '32.7%'],
    ['South', '5', '₹1,51,68,302', '28.6%'],
    ['North', '4', '₹1,50,34,897', '28.4%'],
    ['East', '3', '₹33,83,697', '6.4%'],
    ['Central', '2', '₹20,36,003', '3.8%'],
    [{ text: 'Total', options: { bold: true } }, { text: '18', options: { bold: true } }, { text: '₹5,29,56,461', options: { bold: true } }, { text: '100%', options: { bold: true } }],
  ], { x: 8.1, y: 1.75, w: 4.63, colW: [1.1, 1.0, 1.65, 0.88], rowH: 0.42 });
  text(s, [
    { text: 'Warehouses ', options: { bold: true, color: H.dk2 } }, { text: '₹3.31 Cr (62.5%)', options: { breakLine: true } },
    { text: 'Stores ', options: { bold: true, color: H.dk2 } }, { text: '₹1.98 Cr (37.5%)' },
  ], { x: 8.1, y: 4.95, w: 4.63, h: 0.7, fontSize: 13 });
  text(s, 'WH = warehouse. Every warehouse stocks all 180 products; each store carries 79 to 150.', { x: 8.1, y: 5.75, w: 4.63, h: 0.6, fontSize: 11, italic: true, color: MUTED });

  // 23. AI
  s = content('The product', 'AI Insights: facts first, then words', 'The AI never decides a number. The server fetches the facts; the AI only explains them.');
  await shot(s, 'ai-insights', 0.6, 1.65, 6.6, 'AI Insights page');
  const ai = [
    [I.search, 'Interpret', 'Rules find the intent, category, location and time window'],
    [I.database, 'Fetch facts', 'Only locations the user may see; at most 25 rows'],
    [I.robot, 'Write', 'Offline assistant, or Claude with strict grounding rules'],
    [I.check, 'Show evidence', '"Based on N items" panel and a "review before acting" label'],
  ];
  for (let i = 0; i < ai.length; i++) {
    const y = 1.65 + i * 1.0;
    await iconCircle(s, ai[i][0], 7.55, y + 0.05, 0.55, i === 3 ? H.accent3 : H.dk2, 'FFFFFF', ai[i][1]);
    text(s, [{ text: `${i + 1}  ${ai[i][1]}`, options: { bold: true, color: H.dk2, breakLine: true } }, { text: ai[i][2], options: { color: MUTED, fontSize: 11.5 } }], { x: 8.25, y, w: 4.48, h: 0.9, fontSize: 13.5 });
  }
  card(s, 7.55, 5.75, 5.18, 0.85, { fill: SOFT, noLine: true, name: 'AI example' });
  text(s, [{ text: 'Example: ', options: { bold: true, color: H.dk2 } }, { text: '"Which items will run out this week?" → 370 items (120 already out of stock), most urgent first.' }], { x: 7.75, y: 5.75, w: 4.85, h: 0.85, fontSize: 12, valign: 'middle' });

  // =====================================================================================
  section('Value and risks', '05', 'Value, cost and risks', 'What the dashboard puts in front of the business today, what it costs, and what could go wrong');

  // 25. Where the money is
  s = content('Value and risks', 'Where the money is: what the dashboard shows today', 'All four figures are produced by the app from the demo data; none are estimates.');
  const money = [
    [I.hourglass, '₹73.3 L', 'tied up in slow stock', '13.8% of stock value has over 90 days of cover or no sales in 30 days. Top: Bluetooth Earbuds at Mumbai Central (₹5.6 L).', H.accent6],
    [I.exchange, '₹48.6 L', 'of shortages solvable by transfer', '308 suggested moves (25,840 units) from surplus to shortage, before any new purchase.', H.accent1],
    [I.cart, '₹99.2 L', 'purchase-order draft', '376 lines across 12 suppliers, covering only what transfers cannot. Excel or CSV in one click.', H.accent2],
    [I.warn, '₹26.9 L', 'electronics above max stock', '56 overstocked electronics positions; the largest is Bluetooth Earbuds at Mumbai (434 vs max 280).', H.accent5],
  ];
  for (let i = 0; i < money.length; i++) {
    const x = 0.6 + (i % 2) * 6.165, y = 1.7 + Math.floor(i / 2) * 2.45;
    card(s, x, y, 5.965, 2.25, { shadow: true, name: `${money[i][2]} card` });
    s.addShape(S.RECTANGLE, { x, y: y + 0.25, w: 0.07, h: 1.75, fill: { color: money[i][4] }, line: { type: 'none' }, objectName: 'Value marker' });
    await iconCircle(s, money[i][0], x + 4.95, y + 0.3, 0.7, money[i][4], 'FFFFFF', money[i][2]);
    text(s, money[i][1], { x: x + 0.35, y: y + 0.25, w: 4.4, h: 0.7, fontSize: 34, bold: true, color: H.dk2, fontFace: THEME.headFontFace });
    text(s, money[i][2], { x: x + 0.35, y: y + 0.95, w: 4.5, h: 0.35, fontSize: 14, bold: true });
    text(s, money[i][3], { x: x + 0.35, y: y + 1.35, w: 5.4, h: 0.8, fontSize: 11.5, color: MUTED });
  }

  // 26. Cost and value
  s = content('Value and risks', 'Cost today, and how value will be measured', 'Value is measured after rollout against a baseline, not assumed in advance.');
  card(s, 0.6, 1.7, 4.3, 4.85, { fill: H.dk2, noLine: true, shadow: true, name: 'Cost card' });
  text(s, 'COST TODAY', { x: 0.9, y: 1.95, w: 3.8, h: 0.3, fontSize: 11, bold: true, color: H.accent2, charSpacing: 2 });
  text(s, '₹0', { x: 0.9, y: 2.3, w: 3.8, h: 0.85, fontSize: 48, bold: true, color: 'FFFFFF', fontFace: THEME.headFontFace });
  text(s, 'licence and hosting fees', { x: 0.9, y: 3.15, w: 3.8, h: 0.35, fontSize: 14, color: NAVY_SOFT });
  text(s, bullets([
    'Open-source stack; runs on one computer',
    'The offline AI assistant is free; Claude is optional, paid per request and capped at 20 requests per user per minute',
    'Docker setup with HTTPS and backups is ready (v1.5); the server itself is to be quoted by IT',
  ]), { x: 0.9, y: 3.7, w: 3.75, h: 2.7, fontSize: 12, color: 'FFFFFF' });
  table(s, ['Business metric', 'How it is measured', 'Proposed target'], [
    ['Stockout rate', 'Out-of-stock items ÷ all items (demo today: 120 ÷ 2,253 = 5.3%)', '30% lower within 3 months'],
    ['Time to produce a stock report', 'Minutes, before vs after', 'From about 2 hours to under 5 minutes'],
    ['Overstock value', 'Value above max stock', '20% lower within 6 months'],
    ['Time from Low to reorder', 'Alert created to resolved', 'Under 1 working day'],
    ['Cash in slow stock', 'Value with over 90 days of cover (today ₹73.3 L)', 'Reviewed monthly; trending down'],
  ], { x: 5.2, y: 1.7, w: 7.53, colW: [2.1, 3.13, 2.3], rowH: 0.72 });
  text(s, 'Targets are proposals for the business owner and Finance to agree before rollout.', { x: 5.2, y: 6.2, w: 7.53, h: 0.3, fontSize: 11, italic: true, color: MUTED });

  // 27. Risks
  s = content('Value and risks', 'Risks and how they are managed', 'From the project risk log; owners named for each open item.');
  table(s, ['Risk', 'Impact', 'Mitigation', 'Status'], [
    ['No live ERP / WMS data yet; the demo runs on simulated data', 'High', 'Sync built in v1.5 (every 15 min, bad rows kept, stale banner); tested on a simulated feed only', status('Open: real ERP', H.accent4)],
    ['KPI definitions disputed (e.g. turnover at cost or price)', 'High', 'KPI dictionary with formulas and worked examples; Finance sign-off', status('Open: Finance', H.accent4)],
    ['AI invents numbers or misleads', 'High', 'Server fetches all facts; data used is shown; tests check every named item', status('Mitigated', H.accent3)],
    ['SQLite limits under real multi-user load', 'Medium', 'PostgreSQL 16 added in v1.5; all 262 server tests pass on it', status('Mitigated', H.accent3)],
    ['A wrong stock file overwrites good figures', 'High', 'Preview every row; apply only with 0 errors; every change recorded', status('Mitigated', H.accent3)],
    ['Alert notifications not delivered', 'Medium', 'Failures recorded and never stop the alert job; in-app outbox; test button', status('Mitigated', H.accent3)],
    ['Only one person knows the system', 'Medium', 'README, architecture, API, runbook and user manual; handover session', status('Mitigating', H.accent4)],
  ], { y: 1.7, colW: [3.9, 0.95, 5.3, 1.98], rowH: 0.62 });

  // =====================================================================================
  section('Quality and handover', '06', 'Quality and handover', 'Tested end to end, documented, and runnable on a fresh computer in three commands');

  // 29. Quality
  s = content('Quality and handover', 'Quality: tested end to end before handover', 'Evidence, not promises: every figure below can be re-run with one command.');
  const q = [
    [I.check, '368 / 368', 'automated tests pass', '262 server and 106 client tests; server tests also pass on PostgreSQL'],
    [I.scale, '29 / 29', 'reconciliation checks', 'Dashboard vs independent SQL: 11 headline figures and all 18 locations, 0 variance'],
    [I.universal, '0', 'accessibility violations', 'axe-core on every page and dialog (WCAG 2.2 AA); keyboard and screen reader'],
    [I.bug, '10 / 11', 'bugs fixed', '0 open critical or high; the open one is a Wi-Fi setting, not code'],
  ];
  for (let i = 0; i < q.length; i++) {
    const x = 0.6 + i * 3.08;
    card(s, x, 1.7, 2.9, 2.9, { shadow: true, name: `${q[i][2]} card` });
    await iconCircle(s, q[i][0], x + 0.25, 1.95, 0.55, H.accent3, 'FFFFFF', q[i][2]);
    text(s, q[i][1], { x: x + 0.25, y: 2.65, w: 2.5, h: 0.65, fontSize: 30, bold: true, color: H.dk2, fontFace: THEME.headFontFace });
    text(s, q[i][2], { x: x + 0.25, y: 3.3, w: 2.5, h: 0.3, fontSize: 13, bold: true });
    text(s, q[i][3], { x: x + 0.25, y: 3.65, w: 2.5, h: 0.9, fontSize: 11, color: MUTED });
  }
  text(s, 'PERFORMANCE (MEASURED ON THE FULL DEMO DATA)', { x: 0.6, y: 4.95, w: 8, h: 0.3, fontSize: 11, bold: true, color: H.accent2, charSpacing: 2 });
  const perf = [['85 ms', 'inventory list (target < 200 ms)'], ['0.22 s', 'KPI cards (target < 1.5 s)'], ['86 kB', 'first download at sign-in'], ['~1 min', 'to rebuild all demo data']];
  for (let i = 0; i < perf.length; i++) {
    const x = 0.6 + i * 3.08;
    card(s, x, 5.35, 2.9, 1.2, { fill: SOFT, noLine: true, name: `${perf[i][1]} card` });
    await iconCircle(s, I.bolt, x + 0.2, 5.6, 0.42, H.dk2, 'FFFFFF', 'Performance');
    text(s, [{ text: perf[i][0], options: { bold: true, fontSize: 18, color: H.dk2, breakLine: true } }, { text: perf[i][1], options: { fontSize: 11, color: MUTED } }], { x: x + 0.75, y: 5.45, w: 2.05, h: 1.0, valign: 'middle' });
  }

  // 30. How to run + deliverables
  s = content('Quality and handover', 'How to run it, and what is handed over', 'From an empty Windows computer to a signed-in dashboard in about 10 minutes.');
  const cmds = [['Install', 'npm.cmd install', 'Libraries, and server\\.env from the example'], ['Seed', 'npm.cmd run seed', '18 locations, 180 products, 90 days of movements'], ['Start', 'npm.cmd run dev', 'Open http://localhost:5173 and sign in']];
  for (let i = 0; i < cmds.length; i++) {
    const y = 1.7 + i * 1.4;
    s.addShape(S.OVAL, { x: 0.6, y: y + 0.2, w: 0.6, h: 0.6, fill: { color: H.accent2 }, line: { type: 'none' }, objectName: 'Step number' });
    text(s, String(i + 1), { x: 0.6, y: y + 0.2, w: 0.6, h: 0.6, fontSize: 18, bold: true, color: H.dk2, align: 'center', valign: 'middle' });
    text(s, cmds[i][0], { x: 1.4, y: y + 0.05, w: 2, h: 0.35, fontSize: 15, bold: true, color: H.dk2 });
    card(s, 1.4, y + 0.45, 4.6, 0.5, { fill: H.dk2, noLine: true, r: 0.04, name: 'Command box' });
    text(s, `> ${cmds[i][1]}`, { x: 1.55, y: y + 0.45, w: 4.4, h: 0.5, fontSize: 13, color: 'FFFFFF', fontFace: 'Courier New', valign: 'middle' });
    text(s, cmds[i][2], { x: 1.4, y: y + 0.98, w: 4.6, h: 0.3, fontSize: 11, color: MUTED });
  }
  text(s, 'Demo sign-ins for each role are listed in the README. Optional: Claude answers and email / webhook alerts are set in server\\.env.', { x: 0.6, y: 6.0, w: 5.4, h: 0.6, fontSize: 11, italic: true, color: MUTED });
  card(s, 6.4, 1.7, 6.33, 4.9, { fill: SOFT, noLine: true, name: 'Deliverables card' });
  await iconCircle(s, I.book, 6.65, 1.92, 0.5, H.dk2, 'FFFFFF', 'Deliverables');
  text(s, 'Handed over', { x: 7.3, y: 1.92, w: 4, h: 0.5, fontSize: 16, bold: true, color: H.dk2, valign: 'middle' });
  text(s, bullets([
    'Source code in a private GitHub repository (release v1.5.0)',
    'README: setup, demo accounts, troubleshooting',
    'Architecture, API reference (40 endpoints, OpenAPI), deployment guide, AI design, decisions log',
    'Nine deliverables: charter, SRS and KPI dictionary, user stories, data dictionary, UI spec, status and risk log, QA and reconciliation, runbook, user manual, final report',
    'SDLC pack of nine slide decks, a run guide and this presentation',
  ]), { x: 6.7, y: 2.6, w: 5.8, h: 3.9, fontSize: 12.5, space: 9 });

  // 31. Close
  pres.addSection({ title: 'Close' });
  s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Close' });
  s.addText('Ready for a pilot', { placeholder: 'title' });
  s.addText('Built, tested and documented, Phase 2 included. The next steps turn the demo into a system the business runs on.', { placeholder: 'body' });
  const next = [
    [I.database, 'Connect the real ERP', 'The sync is built (v1.5); connect and test it on the live ERP / WMS feed'],
    [I.server, 'Go live safely', 'Run the Docker stack (PostgreSQL, HTTPS, backups) on a company server'],
    [I.scale, 'Agree the numbers', 'Finance sign-off of the KPI formulas and alert thresholds'],
    [I.robot, 'Richer insight', 'Live Claude answers; real supplier lead times for the forecast'],
  ];
  for (let i = 0; i < next.length; i++) {
    const y = 1.55 + i * 1.12;
    card(s, 7.55, y, 5.2, 0.98, { fill: '13294B', noLine: true, r: 0.05, name: `${next[i][1]} card` });
    await iconCircle(s, next[i][0], 7.75, y + 0.2, 0.58, H.accent2, H.dk2, next[i][1]);
    text(s, [{ text: next[i][1], options: { bold: true, color: 'FFFFFF', fontSize: 14, breakLine: true } }, { text: next[i][2], options: { color: NAVY_SOFT, fontSize: 11 } }], { x: 8.5, y: y + 0.08, w: 4.1, h: 0.85, valign: 'middle' });
  }
  text(s, 'Thank you  ·  Questions?', { x: 0.75, y: 5.35, w: 6.2, h: 0.55, fontSize: 24, bold: true, color: H.accent2, fontFace: THEME.headFontFace });
  text(s, `${AUTHOR}  ·  ${DATE}`, { x: 0.75, y: 6.0, w: 6.2, h: 0.35, fontSize: 13, color: NAVY_SOFT });
  s.addNotes('To close: the system is built, tested at 368 of 368, reconciled at zero variance and fully documented, and release 1.5 delivered Phase 2: data sync, backorders, forecasting and a production setup on PostgreSQL. Four steps take it to a pilot: connect the sync to the real ERP feed, which so far is tested only on a simulated feed; run the Docker stack, already tested on a test machine, on a company server; Finance agreement on the formulas; and richer AI with real supplier lead times. Thank you; I am happy to take questions or show it live.');

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log(`Wrote ${OUT}`);
})().catch((e) => { console.error(e); process.exit(1); });
