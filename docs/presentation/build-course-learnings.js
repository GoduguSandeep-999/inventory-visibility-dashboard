// Builds "Inventory Dashboard - Applying Course Learnings.pptx": the course-review presentation.
// It answers the panel's four questions: where AI tools were used in the SDLC, how the HLD and LLD
// were created, why the architecture is a modular monolith, and which NFRs exist and how they are tested.
// Same theme and helpers as build-presentation-inventory-dashboard.js.
// Rebuild: NODE_PATH=<folder with pptxgenjs, sharp, react@18, react-dom@18, react-icons>/node_modules
//   PPTX_SKILL=<pptx skill folder> node docs/presentation/build-course-learnings.js
const path = require('path');
const pptxgen = require('pptxgenjs');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const sharp = require('sharp');
const Fa = require('react-icons/fa');
const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');

const PROJECT = path.resolve(__dirname, '../..');
const SHOTS = `${PROJECT}/docs/screenshots`;
const OUT = process.env.DECK_OUT ?? `${PROJECT}/docs/presentation/Inventory Dashboard - Applying Course Learnings.pptx`;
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
  pres.title = 'Inventory Dashboard: Applying the Course Learnings';
  pres.subject = 'How SDLC, AI tools, design, architecture and NFR testing were applied';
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
  const table = (s, header, rows, o) => s.addTable([header.map((h) => th(h)), ...rows.map((r, i) => r.map((c) => (typeof c === 'object' && c.text !== undefined ? { ...c, options: { fill: { color: i % 2 ? SOFT : 'FFFFFF' }, fontSize: 11, color: H.dk1, valign: 'middle', ...c.options } } : td(c, { fill: { color: i % 2 ? SOFT : 'FFFFFF' } }))))], {
    x: o.x ?? 0.6, y: o.y, w: o.w ?? 12.13, colW: o.colW, rowH: o.rowH ?? 0.36,
    border: { type: 'solid', color: LINE, pt: 0.5 }, margin: [0.04, 0.08, 0.04, 0.08], fontFace: THEME.bodyFontFace,
    objectName: o.name ?? 'Table',
  });
  const status = (t, hex) => ({ text: t, options: { bold: true, color: hex, fontSize: 11, valign: 'middle' } });

  // =====================================================================================
  // 1. Cover
  pres.addSection({ title: 'Overview' });
  let s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Overview' });
  text(s, 'COURSE PROJECT REVIEW', { x: 0.75, y: 1.3, w: 6, h: 0.35, fontSize: 13, bold: true, color: H.accent2, charSpacing: 3 });
  s.addText('Inventory Visibility Dashboard', { placeholder: 'title' });
  s.addText('How I applied the course learnings: AI across the SDLC, HLD and LLD, architecture choices, and NFR testing', { placeholder: 'body' });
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
  s.addNotes(`Good morning. I am ${AUTHOR}. I will show the Inventory Visibility Dashboard and explain how I used the course concepts: where AI tools helped in each SDLC phase, how I created the high-level and low-level designs, why the architecture is a modular monolith, and which non-functional requirements I set and how they are tested.`);

  // 2. Agenda
  s = content('Overview', 'Four questions this presentation answers', 'Each answer points to evidence in the repository, and the live demo shows it working.');
  const agenda = [
    [I.robot, '01', 'AI across the SDLC', 'Which phases used AI tools, for what, and what I checked myself'],
    [I.drafting, '02', 'HLD and LLD', 'How the high- and low-level designs were created and kept current'],
    [I.server, '03', 'Architecture', 'Modular monolith, not microservices, and why'],
    [I.vial, '04', 'NFRs and testing', '13 non-functional requirements and how each one is tested'],
  ];
  for (let i = 0; i < agenda.length; i++) {
    const x = 0.6 + (i % 2) * 6.17, y = 1.75 + Math.floor(i / 2) * 2.25;
    card(s, x, y, 5.96, 2.0, { shadow: true, name: `${agenda[i][2]} card` });
    await iconCircle(s, agenda[i][0], x + 0.3, y + 0.35, 0.7, H.dk2, 'FFFFFF', agenda[i][2]);
    text(s, agenda[i][1], { x: x + 1.25, y: y + 0.28, w: 1, h: 0.45, fontSize: 22, bold: true, color: H.accent2, fontFace: THEME.headFontFace });
    text(s, agenda[i][2], { x: x + 1.25, y: y + 0.78, w: 4.5, h: 0.4, fontSize: 18, bold: true, color: H.dk2 });
    text(s, agenda[i][3], { x: x + 1.25, y: y + 1.2, w: 4.5, h: 0.6, fontSize: 12.5, color: MUTED });
  }
  text(s, 'Then: a live demo of the dashboard (about 5 minutes).', { x: 0.6, y: 6.35, w: 12.13, h: 0.35, fontSize: 13, italic: true, color: MUTED });
  s.addNotes('These are the four questions the panel asked. For each one I will show where the evidence is in the repository, then finish with a short live demo.');

  // =====================================================================================
  section('AI in the SDLC', '01', 'AI tools across the SDLC', 'AI was used in every phase to draft and build; every output was checked against tests and data', 'AI was used in two ways: as a development assistant in every SDLC phase, and as a feature inside the product.');

  // 4. Phase table
  s = content('AI in the SDLC', 'Where AI tools were used, phase by phase', 'Claude Code (an AI coding assistant) was co-author on 23 of the project\'s 24 commits; the decisions stayed with me.');
  table(s, ['SDLC phase', 'What the AI tool did', 'What I decided or checked'], [
    [{ text: '1  Planning', options: { bold: true } }, 'Drafted the project charter, risk log and weekly status template', 'Scope, objectives O1–O7, the 4-week plan'],
    [{ text: '2  Requirements', options: { bold: true } }, 'Drafted the SRS: 28 functional and 13 non-functional requirements, KPI dictionary, 28 user stories', 'Must / Should priorities; KPI formulas'],
    [{ text: '3  Design', options: { bold: true } }, 'Drafted the architecture document, Mermaid diagrams, OpenAPI contract and decision log', 'Choosing between options (e.g. SQLite now, PostgreSQL later)'],
    [{ text: '4  Development', options: { bold: true } }, 'Wrote code feature by feature, from v1.0 to v1.5', 'Reviewed each change against the review checklist'],
    [{ text: '5  Testing', options: { bold: true } }, 'Wrote 368 automated tests, accessibility checks, contract test, reconciliation queries', 'Bugs triaged and fixed: 10 of 11'],
    [{ text: '6  Deployment', options: { bold: true } }, 'Wrote the README, handover runbook and setup script', 'Install verified on a fresh computer'],
    [{ text: '7  Maintenance', options: { bold: true } }, 'Kept the changelog and documents current with every release', 'What goes into each release'],
    [{ text: '8  Closure', options: { bold: true } }, 'Drafted the final report, SDLC deck pack and presentations', 'Final review and sign-off'],
  ], { y: 1.7, colW: [2.0, 6.0, 4.13], rowH: 0.52 });
  s.addNotes('I used Claude Code, an AI coding assistant, in every SDLC phase. The git history shows it as co-author on 23 of 24 commits. The middle column is what the tool produced; the right column is what I decided or verified. The AI drafted, I set direction and checked.');

  // 5. Two ways + guardrails
  s = content('AI in the SDLC', 'Two uses of AI, and the guardrails around both', 'AI output was never accepted on trust: each use has a check that does not depend on the AI.');
  card(s, 0.6, 1.7, 5.95, 2.45, { shadow: true, name: 'Building card' });
  await iconCircle(s, I.code, 0.85, 1.92, 0.55, H.dk2, 'FFFFFF', 'Building');
  text(s, 'AI to build the product', { x: 1.55, y: 1.95, w: 4.8, h: 0.5, fontSize: 16, bold: true, color: H.dk2, valign: 'middle' });
  text(s, bullets(['Claude Code drafted documents, code and tests', 'I reviewed every change before committing it', 'Every change must pass 368 tests and the type check']), { x: 0.9, y: 2.6, w: 5.45, h: 1.45, fontSize: 12.5 });
  card(s, 6.78, 1.7, 5.95, 2.45, { shadow: true, name: 'In-product card' });
  await iconCircle(s, I.robot, 7.03, 1.92, 0.55, H.accent2, H.dk2, 'In product');
  text(s, 'AI inside the product (AI Insights)', { x: 7.73, y: 1.95, w: 4.9, h: 0.5, fontSize: 16, bold: true, color: H.dk2, valign: 'middle' });
  text(s, bullets(['The server picks and fetches the facts; Claude only words them', 'Every answer shows the data it used', 'Offline assistant if Claude fails; 20 requests a minute per user']), { x: 7.08, y: 2.6, w: 5.45, h: 1.45, fontSize: 12.5 });
  text(s, 'GUARDRAILS', { x: 0.6, y: 4.4, w: 4, h: 0.3, fontSize: 11, bold: true, color: H.accent2, charSpacing: 2 });
  const guards = [
    [I.check, '368 / 368', 'automated tests on every change'],
    [I.scale, '29 / 29', 'reconciliation checks, 0% variance'],
    [I.clipboard, 'Checklist', 'review checklist before each commit'],
    [I.book, '24 decisions', 'recorded with rejected options'],
  ];
  for (let i = 0; i < guards.length; i++) {
    const x = 0.6 + i * 3.08;
    card(s, x, 4.8, 2.9, 1.75, { fill: SOFT, noLine: true, name: `${guards[i][1]} card` });
    await iconCircle(s, guards[i][0], x + 0.22, 5.02, 0.48, H.accent3, 'FFFFFF', guards[i][1]);
    text(s, guards[i][1], { x: x + 0.22, y: 5.6, w: 2.5, h: 0.4, fontSize: 18, bold: true, color: H.dk2, fontFace: THEME.headFontFace });
    text(s, guards[i][2], { x: x + 0.22, y: 6.0, w: 2.5, h: 0.45, fontSize: 11, color: MUTED });
  }
  s.addNotes('Two uses of AI. First, as a development assistant. Second, inside the product, where the design rule is that the server picks the facts and the AI only writes the words, so it cannot invent numbers. The guardrails: the test suite, a reconciliation of every dashboard figure against SQL, a review checklist, and a decision log.');

  // =====================================================================================
  section('HLD and LLD', '02', 'Creating the HLD and LLD', 'Design written as documents and diagrams in Git, updated with every release', 'The designs are text files in the repository, with diagrams written in Mermaid, so they are reviewed and versioned like code.');

  // 7. Process
  s = content('HLD and LLD', 'From requirements to code: how the design was produced', 'Design as code: Mermaid diagrams and Markdown in Git, so the design changes with the software.');
  const steps = [
    [I.clipboard, 'Requirements', 'SRS: 28 FRs, 13 NFRs, 28 user stories'],
    [I.drafting, 'HLD', 'Components, runtime, external services, security'],
    [I.layers, 'LLD', 'Modules, data model, request flows, API'],
    [I.code, 'Code', 'Thin routes, services, pure rule functions'],
    [I.check, 'Verify', 'Contract test keeps API and design in step'],
  ];
  for (let i = 0; i < steps.length; i++) {
    const x = 0.6 + i * 2.47;
    card(s, x, 1.75, 2.2, 2.4, { shadow: true, fill: i === 1 || i === 2 ? 'EEF3FA' : 'FFFFFF', line: i === 1 || i === 2 ? H.accent1 : LINE, name: `${steps[i][1]} step` });
    await iconCircle(s, steps[i][0], x + 0.8, 1.98, 0.6, H.dk2, 'FFFFFF', steps[i][1]);
    text(s, steps[i][1], { x: x + 0.1, y: 2.72, w: 2.0, h: 0.4, fontSize: 16, bold: true, color: H.dk2, align: 'center' });
    text(s, steps[i][2], { x: x + 0.15, y: 3.15, w: 1.9, h: 0.9, fontSize: 11.5, color: MUTED, align: 'center' });
    if (i < steps.length - 1) arrow(s, x + 2.22, 2.95, x + 2.45, 2.95, { color: H.accent1 });
  }
  const how = [
    [I.file, 'Text, not pictures', 'Diagrams written in Mermaid inside Markdown, so they render on GitHub and show changes in a diff.'],
    [I.history, 'Updated every release', 'The v1.4 and v1.5 changes (transfers, import, data sync, forecast) were added to the HLD and LLD before release.'],
    [I.scale, 'Decisions recorded', '24 decisions, each with context, the choice, rejected options and consequences (DECISIONS.md).'],
  ];
  for (let i = 0; i < how.length; i++) {
    const x = 0.6 + i * 4.1;
    card(s, x, 4.45, 3.93, 2.1, { fill: SOFT, noLine: true, name: `${how[i][1]} card` });
    await iconCircle(s, how[i][0], x + 0.25, 4.68, 0.5, H.accent2, H.dk2, how[i][1]);
    text(s, how[i][1], { x: x + 0.9, y: 4.7, w: 2.9, h: 0.45, fontSize: 14, bold: true, color: H.dk2, valign: 'middle' });
    text(s, how[i][2], { x: x + 0.25, y: 5.3, w: 3.45, h: 1.1, fontSize: 11.5, color: MUTED });
  }
  s.addNotes('The design followed the requirements: first the high-level design, then the low-level design, then code. The diagrams are Mermaid text in Markdown files, so they live in Git next to the code and were updated for every release. A contract test checks that the API still matches the documented design.');

  // 8. HLD diagram
  s = content('HLD and LLD', 'High-level design: the components and what they talk to', 'From ARCHITECTURE.md section 1 (component diagram and component table).');
  const box = (x, y, w, h, title, sub, o = {}) => {
    card(s, x, y, w, h, { fill: o.fill ?? 'FFFFFF', line: o.line ?? LINE, lineW: o.line ? 1.25 : 0.75, dash: o.dash, name: `${title} box` });
    text(s, [{ text: title, options: { bold: true, fontSize: o.size ?? 13, color: o.color ?? H.dk2, breakLine: true } }, { text: sub, options: { fontSize: 10.5, color: o.subColor ?? MUTED } }], { x: x + 0.15, y: y + 0.08, w: w - 0.3, h: h - 0.16, valign: 'middle', align: 'center' });
  };
  box(0.6, 2.6, 2.2, 1.6, 'Web app', 'React 18 SPA in the browser; TanStack Query cache', { line: H.accent1, fill: 'EEF3FA' });
  card(s, 3.65, 1.7, 5.0, 4.4, { fill: 'FFFFFF', line: H.dk2, lineW: 1.5, name: 'API server boundary' });
  text(s, 'API server (Express)', { x: 3.85, y: 1.8, w: 4.6, h: 0.35, fontSize: 13, bold: true, color: H.dk2 });
  box(3.9, 2.25, 4.5, 0.7, 'Middleware', 'Helmet · CORS · requireAuth · requireRole', { fill: SOFT });
  box(3.9, 3.1, 4.5, 0.7, 'Routes', 'Zod validation · location scope', { fill: SOFT });
  box(3.9, 3.95, 2.15, 0.95, 'Services', 'stock rules, KPIs, alerts, transfers, import', { fill: SOFT, size: 12 });
  box(6.25, 3.95, 2.15, 0.95, 'AI service', 'interpret → facts → write', { fill: SOFT, size: 12 });
  box(3.9, 5.05, 4.5, 0.8, 'Scheduled jobs', 'alerts every 5 min · optional ERP / WMS sync every 15 min', { fill: 'FBF5E6', line: H.accent2 });
  arrow(s, 6.15, 2.95, 6.15, 3.1, { color: H.accent1 });
  arrow(s, 6.15, 3.8, 6.15, 3.95, { color: H.accent1 });
  arrow(s, 2.8, 3.4, 3.65, 3.4, { color: H.accent1, name: 'Browser to API' });
  text(s, 'HTTPS', { x: 2.8, y: 3.1, w: 0.85, h: 0.25, fontSize: 9, color: MUTED, align: 'center' });
  text(s, 'cookie', { x: 2.8, y: 3.47, w: 0.85, h: 0.25, fontSize: 9, color: MUTED, align: 'center' });
  box(9.4, 1.7, 3.33, 1.25, 'Database', 'Prisma · 11 tables · SQLite (dev), PostgreSQL 16 (production)', { line: H.accent3, fill: 'EAF5EE' });
  box(9.4, 3.25, 3.33, 1.25, 'AI providers', 'Offline assistant, or Claude via Anthropic API', { line: H.accent6, fill: 'F1EDF8', dash: true });
  box(9.4, 4.8, 3.33, 1.25, 'Mail / chat webhook', 'Optional; otherwise in-app outbox', { line: '8A94A6', dash: true });
  arrow(s, 8.65, 2.3, 9.4, 2.3, { color: H.accent3, name: 'API to database' });
  arrow(s, 8.65, 3.88, 9.4, 3.88, { color: H.accent6, name: 'AI to providers' });
  arrow(s, 8.65, 5.43, 9.4, 5.43, { color: '8A94A6', name: 'Job to notifications' });
  text(s, 'Solid: always present  ·  Dashed: optional external service', { x: 0.6, y: 6.35, w: 8, h: 0.3, fontSize: 11, italic: true, color: MUTED });
  s.addNotes('This is the high-level design. The browser runs the React app and calls one API server. Inside the server, requests pass through middleware, routes and services. An alert job and the optional ERP and WMS data sync run inside the same process. The server talks to the database, SQLite in development and PostgreSQL in production, and, optionally, to Claude and to email or a chat webhook.');

  // 9. LLD artefacts
  s = content('HLD and LLD', 'Low-level design: what was documented, and where', 'Each artefact is used by someone: reviewers, testers, or the next developer.');
  table(s, ['LLD artefact', 'What it shows', 'Where'], [
    ['Folder structure', 'One line per folder: what lives where', 'ARCHITECTURE.md §2'],
    ['Server module table', 'Each route file, its service, what it does, which roles may call it', 'ARCHITECTURE.md §2.1'],
    ['Client pages and routes', 'Menu groups, page routes, role visibility', 'ARCHITECTURE.md §2.2'],
    ['Entity-relationship diagram', '11 tables and their relationships (Mermaid erDiagram)', 'ARCHITECTURE.md §3, deliverable 03'],
    ['Sequence diagrams', '5 flows: read data, sign in, approve transfer, import file, notifications', 'ARCHITECTURE.md §4'],
    ['Data dictionary', 'Every field: type, meaning, rules; data-sync design for ERP / WMS', 'Deliverable 03'],
    ['AI pipeline', 'Interpret question → build facts → write answer; limits', 'AI_FEATURE.md'],
    ['API contract', '40 endpoints in OpenAPI 3.1; a test checks real responses match', 'openapi.json, API.md'],
    ['UI specification', 'Design tokens, navigation, screen-by-screen layout', 'Deliverable 04'],
  ], { y: 1.7, colW: [2.75, 6.3, 3.08], rowH: 0.53 });
  s.addNotes('The low-level design goes down to modules, tables and request flows. The sequence diagrams show exactly what happens, for example when a transfer is approved: stock movements, stock levels, alerts and the activity log change in one transaction. The API contract is checked by an automated test, so the documentation cannot drift from the code.');

  // =====================================================================================
  section('Architecture', '03', 'Monolith or microservices?', 'A modular monolith: one deployable application with clear internal layers', 'The architecture is a layered, three-tier modular monolith. I chose it deliberately for this team size, data and timeline.');

  // 11. What it is
  s = content('Architecture', 'The architecture: a three-tier modular monolith', 'One API process, one database, and clear module boundaries inside.');
  const tiers = [
    [I.desktop, 'Presentation tier', 'React single-page app', 'Built to static files; any web server can host it', 'EEF3FA', H.accent1],
    [I.server, 'Application tier', 'One Express API process', 'Middleware → routes → services → Prisma, plus the scheduled jobs', 'FFFFFF', H.dk2],
    [I.database, 'Data tier', 'One database', '11 tables; SQLite for development, PostgreSQL 16 in production', 'EAF5EE', H.accent3],
  ];
  for (let i = 0; i < tiers.length; i++) {
    const y = 1.7 + i * 1.6;
    card(s, 0.6, y, 6.6, 1.35, { fill: tiers[i][4], line: tiers[i][5], lineW: 1.25, name: `${tiers[i][1]} tier` });
    await iconCircle(s, tiers[i][0], 0.85, y + 0.33, 0.68, tiers[i][5], 'FFFFFF', tiers[i][1]);
    text(s, tiers[i][1].toUpperCase(), { x: 1.75, y: y + 0.18, w: 5.2, h: 0.28, fontSize: 10, bold: true, color: tiers[i][5], charSpacing: 2 });
    text(s, tiers[i][2], { x: 1.75, y: y + 0.45, w: 5.2, h: 0.38, fontSize: 16, bold: true, color: H.dk2 });
    text(s, tiers[i][3], { x: 1.75, y: y + 0.85, w: 5.3, h: 0.35, fontSize: 11.5, color: MUTED });
    if (i < tiers.length - 1) arrow(s, 3.9, y + 1.36, 3.9, y + 1.59, { color: H.dk2 });
  }
  card(s, 7.55, 1.7, 5.18, 4.55, { fill: H.dk2, noLine: true, name: 'Modules card' });
  text(s, 'Modules inside the one application', { x: 7.85, y: 1.9, w: 4.6, h: 0.4, fontSize: 15, bold: true, color: H.accent2 });
  text(s, bullets([
    'Stock rules and KPIs (pure functions)',
    'Inventory, products and analytics',
    'Alerts and the alert sync job',
    'Transfers, purchase orders and backorders',
    'ERP / WMS data sync and demand forecast',
    'Import, notifications and activity log',
    'AI Insights (interpreter, facts, providers)',
    'Auth and role / location scoping',
  ]), { x: 7.85, y: 2.45, w: 4.65, h: 3.0, fontSize: 12.5, color: 'FFFFFF', space: 7 });
  text(s, 'Each module is a separate service file with its own tests; routes stay about 5 lines.', { x: 7.85, y: 5.45, w: 4.65, h: 0.65, fontSize: 11, italic: true, color: NAVY_SOFT });
  s.addNotes('It is a monolith in deployment, one API process and one database, even after the Phase 2 additions of data sync, backorders and forecasting, but modular inside. Each business area is its own service module with its own tests, and routes are thin. That gives the simplicity of a monolith with boundaries that could be split later.');

  // 12. Why
  s = content('Architecture', 'Why a monolith, not microservices', 'The deciding factors were team size, data consistency and scale.');
  table(s, ['Factor', 'This project', 'Monolith', 'Microservices'], [
    [{ text: 'Team and timeline', options: { bold: true } }, 'One developer, 4 weeks', status('One codebase, one deploy', H.accent3), status('Gateway, discovery, many pipelines', H.accent5)],
    [{ text: 'Data consistency', options: { bold: true } }, 'A transfer changes movements, stock, alerts and the log together', status('One database transaction', H.accent3), status('Sagas and compensating steps', H.accent5)],
    [{ text: 'Scale', options: { bold: true } }, '18 locations, 2,253 stock lines; slowest API 0.22 s', status('Easily enough', H.accent3), status('Independent scaling not needed', H.accent4)],
    [{ text: 'Cost and running it', options: { bold: true } }, 'Must run on a laptop; ₹0 today', status('3 commands to start', H.accent3), status('Containers and orchestration', H.accent5)],
    [{ text: 'Testing', options: { bold: true } }, '368 tests run in one command', status('Services tested directly', H.accent3), status('Contract tests between services', H.accent4)],
    [{ text: 'Independent releases', options: { bold: true } }, 'Single team; one release train', status('Not needed yet', H.accent4), status('Main benefit', H.accent3)],
  ], { y: 1.7, colW: [2.4, 3.9, 2.85, 2.98], rowH: 0.55 });
  card(s, 0.6, 5.85, 12.13, 0.7, { fill: 'FBF5E6', line: H.accent2, name: 'Conclusion' });
  text(s, [{ text: 'Conclusion: ', options: { bold: true, color: H.dk2 } }, { text: 'microservices solve problems this project does not have yet (many teams, uneven load) and add ones it cannot afford (distributed transactions, operations).' }], { x: 0.8, y: 5.85, w: 11.8, h: 0.7, fontSize: 12.5, valign: 'middle' });
  s.addNotes('I compared the two against this project. One developer and four weeks; a transfer must update several tables atomically, which a single database transaction does easily and microservices would need sagas for; and the load is small, so nothing needs to scale independently. The one benefit of microservices, independent releases by separate teams, does not apply here.');

  // 13. Growth path
  s = content('Architecture', 'How the architecture can grow', 'The module boundaries make each future step a contained change, not a rewrite.');
  const path3 = [
    [I.flag, 'Phase 2 built (v1.5)', H.accent1, ['PostgreSQL 16 (generated schema)', 'ERP / WMS sync every 15 min, off by default', 'Docker Compose: HTTPS, nightly backups']],
    [I.server, 'Next: go live', H.accent2, ['Connect the real ERP feed (risk R-01)', 'Run the Docker stack on a company server', 'Finance review of the KPI formulas']],
    [I.layers, 'Later, only if load needs it', H.accent6, ['Split out AI Insights first', 'Then notifications', 'Both already sit behind interfaces']],
  ];
  for (let i = 0; i < path3.length; i++) {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.75, 3.93, 4.3, { shadow: true, name: `${path3[i][1]} card` });
    s.addShape(S.RECTANGLE, { x, y: 1.75, w: 3.93, h: 0.12, fill: { color: path3[i][2] }, line: { type: 'none' }, objectName: 'Card top' });
    await iconCircle(s, path3[i][0], x + 0.3, 2.15, 0.65, path3[i][2], 'FFFFFF', path3[i][1]);
    text(s, path3[i][1], { x: x + 0.3, y: 2.95, w: 3.4, h: 0.45, fontSize: 16, bold: true, color: H.dk2 });
    text(s, bullets(path3[i][3]), { x: x + 0.3, y: 3.5, w: 3.4, h: 2.3, fontSize: 12.5, space: 8 });
    if (i < path3.length - 1) arrow(s, x + 3.95, 3.9, x + 4.08, 3.9, { color: H.dk2, width: 2 });
  }
  text(s, 'Why these two first: they already talk to outside systems (Anthropic API, mail and webhooks) and have their own failure handling.', { x: 0.6, y: 6.25, w: 12.13, h: 0.35, fontSize: 11.5, italic: true, color: MUTED });
  s.addNotes('The monolith is a starting point, not a dead end. Release 1.5 delivered Phase 2 without changing the architecture: PostgreSQL, the ERP and WMS data sync, and a Docker Compose setup with HTTPS and backups. What is still open is going live: connecting the real ERP feed, which so far is tested only against a simulated feed and a fake endpoint, running the Docker stack on a company server, and a Finance review of the KPI formulas. Only if load demands it would I split out services, starting with AI Insights and notifications, which already sit behind interfaces and talk to outside systems.');

  // =====================================================================================
  section('NFRs and testing', '04', 'Non-functional requirements and testing', '13 NFRs: all 13 met and measured (v1.5)', 'Each NFR has a measurable target in the SRS and a named test or measurement in the test report.');

  // 15. NFR table
  s = content('NFRs and testing', 'The 13 NFRs, their targets, and how each is tested', 'From SRS section 4 and TEST_REPORT section 3 (v1.5, measured 18 Dec 2026 on the full demo data).');
  const met = status('Met', H.accent3);
  table(s, ['NFR', 'Target', 'How it is tested', 'Result'], [
    ['NFR-01 Data freshness', '"Updated N min ago"; amber after 24 h', 'Freshness endpoint test; alerts re-checked every 5 min', met],
    ['NFR-02 Source sync', 'ERP / WMS data every 15 min', 'Sync API tests: simulated feed, fake HTTP ERP', met],
    ['NFR-03 First load', 'Sign-in screen loads quickly', 'Bundle size measured: 86 kB compressed', met],
    ['NFR-04 API speed', 'List < 200 ms; KPIs < 1.5 s', 'Timed 7 runs, median: 85 ms and 0.22 s', met],
    ['NFR-05 Authentication', 'Hashed passwords; expiring token', 'API tests: expired / forged token, cookie flags, logout', met],
    ['NFR-06 Authorisation', 'Role and location on every request', 'Role-access tests in 4 files; Managers get 403', met],
    ['NFR-07 Input validation', 'All input validated; one error shape', 'Zod on every route; error shape in contract test', met],
    ['NFR-08 AI cost / abuse', 'Per-user AI rate limit', 'Test: request 21 in a minute returns 429', met],
    ['NFR-09 Audit logging', 'Who did what, and when', 'Activity-log API tests', met],
    ['NFR-10 Accessibility', 'WCAG 2.2 AA', 'axe-core in every page test: 0 violations', met],
    ['NFR-11 Responsiveness', 'Desktop, tablet and phone', 'Checked at 1440, 1100, 768 and 375 px', met],
    ['NFR-12 AI reliability', 'Works with no key or if Claude fails', 'Fallback test with a simulated network failure', met],
    ['NFR-13 Maintainability', 'Typed, tested, documented', 'Strict TypeScript, 368 tests, OpenAPI', met],
  ], { y: 1.6, colW: [2.55, 3.4, 5.08, 1.1], rowH: 0.375 });
  s.addNotes('Each NFR in the SRS has a measurable target, and each has a test or measurement. All thirteen are met. NFR-02, the source data sync, was met in release 1.5: the sync runs every 15 minutes and is tested against a simulated feed and a fake HTTP endpoint. It still has to be checked against the real ERP before go-live.');

  // 16. Test methods
  s = content('NFRs and testing', 'Six ways the NFRs are verified', 'Most checks run automatically in npm test; two are measured by hand today.');
  const methods = [
    [I.vial, 'API tests', 'Supertest against a separate test database: security, roles, rate limit, audit', 'NFR-05 to 09, 12', true],
    [I.universal, 'Accessibility', 'axe-core inside every page test; keyboard and screen-reader checks', 'NFR-10', true],
    [I.file, 'Contract test', 'Real responses checked against the OpenAPI document (40 endpoints)', 'NFR-07, 13', true],
    [I.scale, 'Reconciliation', '29 dashboard figures compared with independent SQL: 0 variance', 'Data accuracy', true],
    [I.clock, 'Timing', 'Each endpoint timed 7 times on the full data; median and maximum', 'NFR-03, 04', false],
    [I.desktop, 'Screen sizes', 'Every page checked at 1440, 1100, 768 and 375 px', 'NFR-11', false],
  ];
  for (let i = 0; i < methods.length; i++) {
    const x = 0.6 + (i % 3) * 4.1, y = 1.7 + Math.floor(i / 3) * 2.45;
    const auto = methods[i][4];
    card(s, x, y, 3.93, 2.2, { shadow: true, name: `${methods[i][1]} card` });
    await iconCircle(s, methods[i][0], x + 0.25, y + 0.25, 0.55, auto ? H.accent3 : H.accent4, 'FFFFFF', methods[i][1]);
    text(s, methods[i][1], { x: x + 0.95, y: y + 0.28, w: 2.85, h: 0.5, fontSize: 15, bold: true, color: H.dk2, valign: 'middle' });
    text(s, methods[i][2], { x: x + 0.25, y: y + 0.95, w: 3.45, h: 0.8, fontSize: 11.5, color: MUTED });
    text(s, [{ text: auto ? 'Automated  ·  ' : 'Manual today  ·  ', options: { bold: true, color: auto ? H.accent3 : H.accent4 } }, { text: methods[i][3], options: { color: H.dk1 } }], { x: x + 0.25, y: y + 1.75, w: 3.45, h: 0.3, fontSize: 10.5 });
  }
  text(s, 'Green: runs automatically in npm test  ·  Amber: measured by hand, automated in the next step', { x: 0.6, y: 6.6, w: 12.13, h: 0.3, fontSize: 10.5, italic: true, color: MUTED });
  s.addNotes('Four of the six methods run automatically every time the tests run. Performance and screen sizes are measured by hand today; the next slide shows how I intend to automate them.');

  // 17. Plan
  s = content('NFRs and testing', 'How I intend to test them before production', 'Turn the manual checks into automated gates, and test what needs live data.');
  const plan = [
    [I.bolt, 'Load and speed test', 'autocannon or k6 against the API with many users; fail the build if NFR-04 targets are missed', 'NFR-04'],
    [I.cogs, 'Continuous integration', 'GitHub Actions runs npm test and the type check on every push; nothing merges red', 'All automated NFRs'],
    [I.desktop, 'Browser tests at 4 widths', 'Playwright (already used for screenshots) runs key journeys at 1440, 1100, 768 and 375 px', 'NFR-11'],
    [I.exchange, 'Real ERP sync test', 'Sync is tested on a simulated feed; repeat it on the real ERP / WMS feed (risk R-01)', 'NFR-01, 02'],
    [I.lock, 'Security checks', 'npm audit in CI, dependency updates, and a review of headers and cookies on the real server', 'NFR-05 to 08'],
  ];
  for (let i = 0; i < plan.length; i++) {
    const y = 1.7 + i * 0.98;
    card(s, 0.6, y, 12.13, 0.85, { fill: i % 2 ? 'FFFFFF' : SOFT, noLine: true, name: `${plan[i][1]} row` });
    await iconCircle(s, plan[i][0], 0.8, y + 0.13, 0.58, H.dk2, 'FFFFFF', plan[i][1]);
    text(s, plan[i][1], { x: 1.6, y, w: 3.0, h: 0.85, fontSize: 14, bold: true, color: H.dk2, valign: 'middle' });
    text(s, plan[i][2], { x: 4.6, y, w: 6.2, h: 0.85, fontSize: 12, valign: 'middle' });
    text(s, plan[i][3], { x: 10.9, y, w: 1.7, h: 0.85, fontSize: 11, bold: true, color: H.accent1, align: 'right', valign: 'middle' });
  }
  s.addNotes('Before production I would add five things: a load test that fails the build when the speed targets are missed, continuous integration on every push, automated browser tests at the four screen widths, a test of the data sync against the real ERP feed, since so far it is tested only on a simulated feed, and security checks in the pipeline.');

  // 18. Close
  pres.addSection({ title: 'Close' });
  s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Close' });
  s.addText('Summary', { placeholder: 'title' });
  s.addText('The course concepts applied end to end, with evidence in the repository for each answer.', { placeholder: 'body' });
  const sum = [
    [I.robot, 'AI in every SDLC phase', 'AI drafted and built; tests, reconciliation and review checked it'],
    [I.drafting, 'HLD and LLD as code', 'Mermaid and Markdown in Git, updated every release'],
    [I.server, 'Modular monolith', 'Right for one team, transactional data and current scale'],
    [I.vial, '13 NFRs, each tested', 'All 13 met; load tests and CI are next'],
  ];
  for (let i = 0; i < sum.length; i++) {
    const y = 1.55 + i * 1.12;
    card(s, 7.55, y, 5.2, 0.98, { fill: '13294B', noLine: true, r: 0.05, name: `${sum[i][1]} card` });
    await iconCircle(s, sum[i][0], 7.75, y + 0.2, 0.58, H.accent2, H.dk2, sum[i][1]);
    text(s, [{ text: sum[i][1], options: { bold: true, color: 'FFFFFF', fontSize: 14, breakLine: true } }, { text: sum[i][2], options: { color: NAVY_SOFT, fontSize: 11 } }], { x: 8.5, y: y + 0.08, w: 4.1, h: 0.85, valign: 'middle' });
  }
  text(s, 'Live demo  ·  Questions?', { x: 0.75, y: 5.35, w: 6.2, h: 0.55, fontSize: 24, bold: true, color: H.accent2, fontFace: THEME.headFontFace });
  text(s, `${AUTHOR}  ·  ${DATE}`, { x: 0.75, y: 6.0, w: 6.2, h: 0.35, fontSize: 13, color: NAVY_SOFT });
  s.addNotes('To summarise: AI was used in every phase with checks around it; the designs live as code in Git; the architecture is a modular monolith for clear reasons; and every NFR has a test. Now I will show the dashboard live, and then take questions.');

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log(`Wrote ${OUT}`);
})().catch((e) => { console.error(e); process.exit(1); });
