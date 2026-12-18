// Builds the step-by-step "how to run the app" guide (16 slides), in the same style as
// the final presentation v2 (navy + blue, Century Schoolbook headings).
// Rebuild: in a folder with pptxgenjs, sharp, react@18, react-dom@18 and react-icons installed, run
//   NODE_PATH=<that folder>/node_modules PPTX_SKILL=<pptx skill folder> node docs/presentation/build-run-guide.js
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
const OUT = process.env.DECK_OUT ?? `${PROJECT}/docs/presentation/Inventory-Visibility-Dashboard-Run-Guide.pptx`;

const THEME = {
  name: 'Inventory Visibility Run Guide',
  headFontFace: 'Century Schoolbook',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '1A1F3C', lt1: 'FFFFFF', dk2: '1E2761', lt2: 'F3F6FD',
    accent1: '1E2761', accent2: '3E7CD8', accent3: '2E9E6B',
    accent4: 'D98A2B', accent5: 'C0453B', accent6: '2A3A7A',
    hlink: '3E7CD8', folHlink: '6D28D9',
  },
};
const H = THEME.colors;
const MUTED = '5A6072';
const BORDER = 'DCE4F5';
const ICE = 'CADCFC';
const TERM_BG = '141A33';
const MONO = 'Consolas';

const I = {
  node: Fa.FaNodeJs, folder: Fa.FaFolderOpen, download: Fa.FaDownload, db: Fa.FaDatabase,
  play: Fa.FaPlay, signin: Fa.FaSignInAlt, compass: Fa.FaCompass, mobile: Fa.FaMobileAlt,
  robot: Fa.FaRobot, vial: Fa.FaVial, wrench: Fa.FaWrench, check: Fa.FaCheckCircle,
  info: Fa.FaInfoCircle, warn: Fa.FaExclamationTriangle, stop: Fa.FaStopCircle, key: Fa.FaKey,
  clock: Fa.FaClock, bell: Fa.FaBell, sync: Fa.FaSyncAlt, chart: Fa.FaChartLine,
  cart: Fa.FaShoppingCart, calendar: Fa.FaCalendarAlt,
};
for (const [k, v] of Object.entries(I)) if (!v) throw new Error(`Missing icon ${k}`);

async function iconData(Icon, hex, px = 256) {
  const svg = renderToStaticMarkup(React.createElement(Icon, { color: `#${hex}`, size: px }));
  const buf = await sharp(Buffer.from(svg)).resize(px, px, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return 'image/png;base64,' + buf.toString('base64');
}

(async () => {
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE';
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.title = 'Inventory Visibility Dashboard: how to run the app';
  pres.author = 'Sandeep Godugu';
  const C = pres.SchemeColor;
  const S = pres.shapes;
  const FOOT = 'Inventory Visibility Dashboard  ·  How to run the app  ·  17 Dec 2026';

  pres.defineSlideMaster({
    title: 'TITLE_DARK',
    background: { color: C.text2 },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 1.6, w: 11.7, h: 1.9, fontSize: 48, bold: true, color: C.background1, align: 'left', valign: 'bottom', margin: 0 }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 3.65, w: 9.6, h: 0.95, fontSize: 20, color: ICE, valign: 'top', margin: 0 }, text: '' } },
    ],
  });
  pres.defineSlideMaster({
    title: 'CONTENT',
    background: { color: 'FFFFFF' },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.3, w: 12.15, h: 0.9, fontSize: 32, bold: true, color: C.text2, align: 'left', valign: 'middle', margin: 0 }, text: '' } },
      { text: { text: FOOT, options: { x: 0.7, y: 7.05, w: 8, h: 0.28, fontSize: 9, color: H.accent6, margin: 0, isTextBox: true } } },
    ],
    slideNumber: { x: 12.15, y: 7.05, w: 0.6, h: 0.28, fontSize: 9, color: H.accent6, align: 'right' },
  });

  // ---------- helpers ----------
  const shadow = () => ({ type: 'outer', color: '1E2761', opacity: 0.12, blur: 6, offset: 2, angle: 90 });
  const card = (s, x, y, w, h, o = {}) => s.addShape(S.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: o.r ?? 0.08,
    fill: { color: o.fill ?? 'FFFFFF' },
    line: o.noLine ? { type: 'none' } : { color: o.line ?? BORDER, width: 0.75 },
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
  const iconCircle = async (s, Icon, x, y, d, fill, name = 'Icon') => {
    s.addShape(S.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: 'none' }, objectName: `${name} circle` });
    const p = d * 0.26;
    s.addImage({ data: await icon(Icon, 'FFFFFF'), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: name, objectName: `${name} icon` });
  };
  const glyph = async (s, Icon, hex, x, y, d, name = 'Icon') =>
    s.addImage({ data: await icon(Icon, hex), x, y, w: d, h: d, altText: name, objectName: `${name} icon` });

  // Step badge at the top-right of a step slide: "STEP n of 6".
  const stepBadge = (s, n) => {
    s.addShape(S.ROUNDED_RECTANGLE, { x: 11.05, y: 0.45, w: 1.7, h: 0.5, rectRadius: 0.25, fill: { color: C.accent2 }, line: { type: 'none' }, objectName: 'Step badge' });
    text(s, `STEP ${n} OF 6`, { x: 11.05, y: 0.45, w: 1.7, h: 0.5, fontSize: 13, bold: true, color: C.background1, align: 'center', valign: 'middle' });
  };
  // Terminal window: dark box with a title bar and monospaced lines.
  // lines: array of [text, kind] where kind = 'cmd' | 'out' | 'ok' | 'note'.
  const terminal = (s, x, y, w, h, lines, title = 'PowerShell') => {
    s.addShape(S.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: TERM_BG }, line: { type: 'none' }, shadow: shadow(), objectName: 'Terminal' });
    s.addShape(S.RECTANGLE, { x, y: y + 0.4, w, h: 0.01, fill: { color: '2C355E' }, line: { type: 'none' }, objectName: 'Terminal bar line' });
    ['E5534B', 'E0A33A', '4CB86B'].forEach((c, i) => s.addShape(S.OVAL, { x: x + 0.2 + i * 0.22, y: y + 0.13, w: 0.14, h: 0.14, fill: { color: c }, line: { type: 'none' }, objectName: 'Terminal dot' }));
    text(s, title, { x, y: y + 0.07, w, h: 0.28, fontSize: 11, color: '9AA6D1', align: 'center', valign: 'middle' });
    const color = { cmd: 'FFFFFF', out: 'A9B4DA', ok: '6FD08C', note: 'E9B35A' };
    const runs = [];
    lines.forEach(([t, kind], i) => {
      const brk = i < lines.length - 1;
      if (kind === 'cmd') {
        runs.push({ text: 'PS> ', options: { color: '6FA8F5', bold: true } });
        runs.push({ text: t, options: { color: color.cmd, bold: true, breakLine: brk } });
      } else runs.push({ text: t, options: { color: color[kind] ?? color.out, breakLine: brk } });
    });
    text(s, runs, { x: x + 0.3, y: y + 0.58, w: w - 0.5, h: h - 0.75, fontSize: 14, fontFace: MONO, lineSpacingMultiple: 1.15 });
  };
  // Row of "what happens" bullets with check icons.
  const checks = async (s, items, x, y, w, gap = 0.62, size = 15, Icon = I.check, col = H.accent3) => {
    for (const [i, item] of items.entries()) {
      const yy = y + i * gap;
      await glyph(s, Icon, col, x, yy + 0.05, 0.3, 'Point');
      text(s, item, { x: x + 0.48, y: yy, w: w - 0.48, h: gap - 0.05, fontSize: size });
    }
  };
  const tip = async (s, kind, msg, x, y, w, h) => {
    const map = { tip: [I.info, H.accent2, 'EEF3FC'], warn: [I.warn, H.accent4, 'FDF4E7'] };
    const [Ic, col, fill] = map[kind];
    card(s, x, y, w, h, { fill, line: col, noShadow: true, name: `${kind} box` });
    await glyph(s, Ic, col, x + 0.22, y + (h - 0.34) / 2, 0.34, kind);
    text(s, msg, { x: x + 0.72, y, w: w - 0.9, h, fontSize: 13.5, valign: 'middle' });
  };
  const shot = async (s, file, crop, x, y, w, alt) => {
    const out = path.join(os.tmpdir(), `ivd-run-${file}`);
    await sharp(`${SHOTS}/${file}`).extract(crop).toFile(out);
    const h = w * crop.height / crop.width;
    s.addShape(S.RECTANGLE, { x: x - 0.04, y: y - 0.04, w: w + 0.08, h: h + 0.08, fill: { color: 'FFFFFF' }, line: { color: BORDER, width: 0.75 }, shadow: shadow(), objectName: 'Screenshot frame' });
    s.addImage({ path: out, x, y, w, h, altText: alt, objectName: alt });
    return h;
  };

  // ================= 1. Title =================
  let s = pres.addSlide({ masterName: 'TITLE_DARK' });
  s.addShape(S.OVAL, { x: 9.6, y: -1.8, w: 5.6, h: 5.6, fill: { color: C.accent6 }, line: { type: 'none' }, objectName: 'Decor circle 1' });
  s.addShape(S.OVAL, { x: 11.2, y: 4.6, w: 3.8, h: 3.8, fill: { color: C.accent6 }, line: { type: 'none' }, objectName: 'Decor circle 2' });
  s.addText('How to run the app, step by step', { placeholder: 'title' });
  s.addText('Inventory Visibility Dashboard: from an empty Windows computer to a signed-in dashboard in about 10 minutes', { placeholder: 'body' });
  text(s, 'Sandeep Godugu', { x: 0.8, y: 5.25, w: 8, h: 0.35, fontSize: 17, bold: true, color: C.background1 });
  text(s, 'GenAI Internship  ·  Run guide  ·  17 Dec 2026', { x: 0.8, y: 5.62, w: 9, h: 0.35, fontSize: 17, color: C.background1 });
  text(s, 'Commands are for Windows PowerShell. On macOS or Linux, type npm instead of npm.cmd.', { x: 0.8, y: 6.55, w: 10, h: 0.3, fontSize: 11, italic: true, color: C.background1 });
  s.addNotes('This guide walks through running the Inventory Visibility Dashboard on a Windows computer: six steps from installing Node.js to signing in, then optional extras such as opening it on a phone, switching on Claude, sending alert notifications, and running the tests, and finally what is new in version 1.5, including how to watch the simulated data sync. If you already ran version 1.4, the guide also says what to repeat after upgrading to 1.5.');

  // ================= 2. Overview =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Six steps, about 10 minutes', { placeholder: 'title' });
  const overview = [
    [I.node, 'Install Node.js', 'one time, v20 or newer'],
    [I.folder, 'Open the project', 'PowerShell in the folder'],
    [I.download, 'npm.cmd install', 'downloads libraries'],
    [I.db, 'npm.cmd run seed', 'creates the demo data'],
    [I.play, 'npm.cmd run dev', 'starts API + web app'],
    [I.signin, 'Open and sign in', 'localhost:5173'],
  ];
  for (const [i, [ic, head, sub]] of overview.entries()) {
    const x = 0.6 + i * 2.05;
    card(s, x, 1.6, 1.85, 2.75, { name: `Overview step ${i + 1}` });
    text(s, String(i + 1), { x, y: 1.72, w: 1.85, h: 0.5, fontSize: 26, bold: true, color: C.accent2, align: 'center', fontFace: 'Century Schoolbook' });
    await iconCircle(s, ic, x + 0.6, 2.3, 0.65, C.text2, head);
    text(s, head, { x: x + 0.1, y: 3.1, w: 1.65, h: 0.6, fontSize: 14.5, bold: true, color: C.text2, align: 'center', valign: 'middle' });
    text(s, sub, { x: x + 0.1, y: 3.72, w: 1.65, h: 0.5, fontSize: 12, color: MUTED, align: 'center' });
    if (i < 5) s.addShape(S.CHEVRON, { x: x + 1.88, y: 2.47, w: 0.15, h: 0.32, fill: { color: C.accent2 }, line: { type: 'none' }, objectName: 'Step arrow' });
  }
  terminal(s, 0.6, 4.65, 7.6, 2.15, [
    ['cd "D:\\Inventory visibility Dashboard"', 'cmd'],
    ['npm.cmd install', 'cmd'],
    ['npm.cmd run seed', 'cmd'],
    ['npm.cmd run dev', 'cmd'],
  ], 'The whole thing, in four commands');
  card(s, 8.5, 4.65, 4.25, 2.15, { fill: H.lt2, name: 'Time card' });
  await glyph(s, I.clock, H.accent2, 8.8, 4.88, 0.42, 'Time');
  text(s, 'Steps 1 to 3 happen once per computer.', { x: 9.4, y: 4.85, w: 3.2, h: 0.5, fontSize: 14.5, bold: true, color: C.text2, valign: 'middle' });
  text(s, 'After that, starting the app is just step 2 + step 5. Upgrading from 1.4? Stop the app and repeat steps 3 and 4.', { x: 8.8, y: 5.45, w: 3.75, h: 1.25, fontSize: 13.5 });
  s.addNotes('The whole setup is six steps. Steps one to three happen only once per computer. After that, starting the app is just opening PowerShell in the project folder and running npm.cmd run dev. If you are upgrading a copy that ran version 1.4, stop the app and repeat steps three and four: npm.cmd install, then npm.cmd run seed, which applies the version 1.5 database change and adds the demo backorders. All other demo figures stay the same.');

  // ================= 3. Step 1: Node =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Install Node.js (one time)', { placeholder: 'title' });
  stepBadge(s, 1);
  card(s, 0.6, 1.45, 6.0, 5.35, { name: 'Do card' });
  text(s, 'Do this', { x: 0.9, y: 1.62, w: 5.4, h: 0.4, fontSize: 19, bold: true, color: C.accent3 });
  const nodeSteps = [
    'Go to nodejs.org and download the LTS version (20 or newer).',
    'Run the installer and keep the default options.',
    'Close and re-open PowerShell, so it finds Node.',
    'Check it worked with the two commands on the right.',
  ];
  for (const [i, t] of nodeSteps.entries()) {
    const y = 2.2 + i * 0.85;
    s.addShape(S.OVAL, { x: 0.9, y, w: 0.45, h: 0.45, fill: { color: C.accent2 }, line: { type: 'none' }, objectName: 'Number dot' });
    text(s, String(i + 1), { x: 0.9, y, w: 0.45, h: 0.45, fontSize: 14, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, t, { x: 1.55, y: y - 0.04, w: 4.85, h: 0.75, fontSize: 15 });
  }
  await tip(s, 'tip', 'No database server is needed: on this computer the app uses a single SQLite file (PostgreSQL is only for a production server).', 0.9, 5.7, 5.45, 0.85);
  terminal(s, 6.9, 1.45, 5.85, 2.6, [
    ['node -v', 'cmd'],
    ['v22.11.0', 'ok'],
    ['npm.cmd -v', 'cmd'],
    ['10.9.0', 'ok'],
  ], 'Check the install');
  text(s, 'Any version 20 or higher is fine. Your numbers may differ.', { x: 6.9, y: 4.15, w: 5.85, h: 0.3, fontSize: 11, italic: true, color: C.accent6 });
  await tip(s, 'warn', 'Why npm.cmd and not npm? On Windows, PowerShell can block the npm script with "running scripts is disabled on this system". npm.cmd avoids that.', 6.9, 4.7, 5.85, 1.3);
  s.addNotes('Step one, done once per computer: install Node.js version 20 or newer from nodejs.org, using the LTS download and the default options. Re-open PowerShell and check with node -v and npm.cmd -v. We type npm.cmd because PowerShell often blocks the plain npm script.');

  // ================= 4. Step 2: Open the folder =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Open PowerShell in the project folder', { placeholder: 'title' });
  stepBadge(s, 2);
  const ways = [
    ['Option A: from File Explorer', 'Open the project folder, click the address bar, type powershell and press Enter. PowerShell opens already in that folder.'],
    ['Option B: type the path', 'Open PowerShell from the Start menu and use cd with the folder path in quotes (the name has spaces).'],
    ['Option C: copy to another computer', 'Copy the whole folder (or git clone it), but leave out node_modules: step 3 recreates it.'],
  ];
  for (const [i, [head, desc]] of ways.entries()) {
    const y = 1.45 + i * 1.5;
    card(s, 0.6, y, 6.3, 1.35, { fill: H.lt2, name: `${head} card` });
    text(s, head, { x: 0.9, y: y + 0.15, w: 5.8, h: 0.38, fontSize: 16, bold: true, color: C.text2 });
    text(s, desc, { x: 0.9, y: y + 0.55, w: 5.8, h: 0.75, fontSize: 13.5 });
  }
  terminal(s, 7.2, 1.45, 5.55, 2.55, [
    ['cd "D:\\Inventory visibility Dashboard"', 'cmd'],
    ['ls', 'cmd'],
    ['client  docs  scripts  server', 'out'],
    ['package.json  README.md', 'out'],
  ]);
  await checks(s, [
    'You are in the right place when ls shows client, server and package.json.',
    'Keep this PowerShell window open for the next steps.',
  ], 7.25, 4.3, 5.5, 0.75, 14);
  s.addNotes('Step two: open PowerShell inside the project folder. The quickest way is to type powershell in the File Explorer address bar. Or use cd with the path in quotes, because the folder name has spaces. You are in the right place when ls shows the client and server folders and package.json.');

  // ================= 5. Step 3: install =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Install the libraries (one time)', { placeholder: 'title' });
  stepBadge(s, 3);
  terminal(s, 0.6, 1.45, 7.0, 3.0, [
    ['npm.cmd install', 'cmd'],
    ['added 612 packages in 1m', 'out'],
    ['[setup] Created server/.env from server/.env.example', 'ok'],
  ]);
  text(s, 'Package counts and times vary by computer. npm may report one moderate advisory (uuid, used by exceljs); it affects code this app never uses.', { x: 0.6, y: 4.52, w: 7, h: 0.5, fontSize: 11, italic: true, color: C.accent6 });
  card(s, 7.9, 1.45, 4.85, 3.4, { name: 'What happens card' });
  text(s, 'What this does', { x: 8.2, y: 1.62, w: 4.3, h: 0.4, fontSize: 18, bold: true, color: C.text2 });
  await checks(s, [
    'Downloads the libraries for the server and the web app, incl. exceljs and nodemailer (needs internet, 1 to 3 min).',
    'Creates server\\.env, the settings file, with safe defaults.',
    'The AI runs offline by default: no API key needed.',
  ], 8.2, 2.2, 4.35, 0.85, 13.5);
  await tip(s, 'warn', 'If you see EPERM ... query_engine-windows.dll.node, the app is still running. Stop it with Ctrl + C, then run the command again.', 0.6, 5.15, 12.15, 0.8);
  await tip(s, 'tip', 'Run it again after getting a newer version of the project (for example 1.5), then re-run the seed (step 4).', 0.6, 6.1, 12.15, 0.7);
  s.addNotes('Step three, once per computer: npm.cmd install. It downloads the libraries for both halves of the app and creates the server settings file, server\\.env, from the example file. It needs internet and takes a minute or three. If you see an EPERM error, a running copy of the app is locking a file: stop it with Ctrl+C and try again. Run it again after pulling a newer version of the project, such as 1.5; version 1.4, for example, added exceljs for Excel files and nodemailer for alert emails. npm may mention one moderate advisory in uuid, which comes with exceljs and affects code this app never calls.');

  // ================= 6. Step 4: seed =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Create the demo database', { placeholder: 'title' });
  stepBadge(s, 4);
  terminal(s, 0.6, 1.45, 7.0, 2.6, [
    ['npm.cmd run seed', 'cmd'],
    ['Database reset, migrations applied', 'out'],
    ['Seeding demo data...', 'out'],
    ['Done.', 'ok'],
    ['locations 18 · products 180 · users 20 ...', 'out'],
  ]);
  text(s, 'Output shortened.', { x: 0.6, y: 4.13, w: 7, h: 0.3, fontSize: 11, italic: true, color: C.accent6 });
  const seedStats = [['18', 'locations', '5 warehouses, 13 stores'], ['180', 'products', 'in 6 categories'], ['2,14,034', 'movements', 'over 90 days'], ['20', 'demo users', 'a manager per location']];
  for (const [i, [big, head, sub]] of seedStats.entries()) {
    const x = 7.9 + (i % 2) * 2.48;
    const y = 1.45 + Math.floor(i / 2) * 1.5;
    card(s, x, y, 2.35, 1.35, { fill: H.lt2, name: `Seed stat ${i + 1}` });
    text(s, big, { x, y: y + 0.1, w: 2.35, h: 0.6, fontSize: 28, bold: true, color: C.text2, align: 'center', fontFace: 'Century Schoolbook' });
    text(s, [{ text: head, options: { bold: true, breakLine: true } }, { text: sub, options: { color: MUTED, fontSize: 11.5 } }], { x, y: y + 0.7, w: 2.35, h: 0.6, fontSize: 13, align: 'center' });
  }
  await checks(s, [
    'Creates server\\prisma\\dev.db, a single SQLite file, and fills it with the same demo data every time (about 1 minute).',
    'Run it again to reset the demo (every alert, transfer and change goes back to the start), and after upgrading to 1.5.',
  ], 0.6, 4.75, 12.1, 0.62, 15);
  await tip(s, 'warn', 'On Windows, stop the app first (Ctrl + C in its window). Otherwise the database file is locked and the seed fails with EPERM.', 0.6, 6.05, 12.15, 0.75);
  s.addNotes('Step four: npm.cmd run seed creates the SQLite database and loads the demo data: eighteen locations (five warehouses that stock all 180 products, and thirteen stores that each carry their own range), 2,253 stock lines, ninety days of movements and twenty demo users: the planner, the operations head and a manager for each location. It takes about a minute. The data is the same on every run, so you can re-run it to reset the demo, for example after approving a transfer in a rehearsal. After upgrading from version 1.4 you must run it once: it applies the version 1.5 migration, which adds three tables for backorders and the data sync, and loads the demo backorders; every other figure stays the same. On Windows, stop the app before seeding, or the file is locked.');

  // ================= 7. Step 5: start =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Start the app', { placeholder: 'title' });
  stepBadge(s, 5);
  terminal(s, 0.6, 1.45, 7.6, 3.4, [
    ['npm.cmd run dev', 'cmd'],
    ['[client] VITE ready in 3361 ms', 'out'],
    ['[client]   Local:   http://localhost:5173/', 'out'],
    ['[client]   Network: http://192.168.1.20:5173/  Wi-Fi', 'out'],
    ['[server] API ready at http://localhost:4000/api (AI: mock)', 'ok'],
  ]);
  text(s, 'Output shortened. Your Network address will differ, and you may see one line per network adapter.', { x: 0.6, y: 4.95, w: 7.6, h: 0.3, fontSize: 11, italic: true, color: C.accent6 });
  const parts = [
    ['[server]  API on port 4000', 'Checks sign-ins and roles, reads the database, runs the alert check every 5 minutes and sends notifications.'],
    ['[client]  web app on port 5173', 'The pages you open in the browser. It passes /api calls on to the server.'],
  ];
  for (const [i, [head, desc]] of parts.entries()) {
    const y = 1.45 + i * 1.75;
    card(s, 8.5, y, 4.25, 1.6, { fill: H.lt2, name: `${head} card` });
    text(s, head, { x: 8.75, y: y + 0.15, w: 3.85, h: 0.4, fontSize: 15, bold: true, color: i === 0 ? C.accent2 : C.accent3, fontFace: MONO });
    text(s, desc, { x: 8.75, y: y + 0.6, w: 3.85, h: 0.95, fontSize: 13.5 });
  }
  await tip(s, 'tip', 'Wait for the green "API ready" line (10 to 20 seconds) before signing in. Keep this window open while you use the app.', 0.6, 5.45, 7.6, 0.75);
  card(s, 8.5, 5.0, 4.25, 1.8, { fill: 'FBE9E7', line: H.accent5, noShadow: true, name: 'Stop card' });
  await glyph(s, I.stop, H.accent5, 8.75, 5.2, 0.4, 'Stop');
  text(s, 'To stop the app', { x: 9.3, y: 5.2, w: 3.3, h: 0.4, fontSize: 15, bold: true, color: H.accent5, valign: 'middle' });
  text(s, 'Click the PowerShell window and press Ctrl + C. Type Y if it asks to end the batch job.', { x: 8.75, y: 5.75, w: 3.85, h: 0.95, fontSize: 13.5 });
  s.addNotes('Step five: npm.cmd run dev starts both halves together: the API on port 4000 and the web app on port 5173. Leave the window open while you use the app. To stop it, click the window and press Ctrl+C.');

  // ================= 8. Step 6: sign in =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Open the browser and sign in', { placeholder: 'title' });
  stepBadge(s, 6);
  await shot(s, 'login.png', { left: 0, top: 0, width: 1440, height: 900 }, 0.6, 1.5, 6.4, 'Login page');
  card(s, 7.3, 1.45, 5.45, 0.8, { fill: H.dk2, noLine: true, noShadow: true, name: 'URL bar' });
  text(s, [{ text: 'Open  ', options: { color: ICE } }, { text: 'http://localhost:5173', options: { bold: true, fontFace: MONO, color: 'FFFFFF' } }], { x: 7.55, y: 1.45, w: 5.1, h: 0.8, fontSize: 18, valign: 'middle' });
  text(s, 'Type one of these demo logins, then click Sign in:', { x: 7.3, y: 2.45, w: 5.45, h: 0.5, fontSize: 14 });
  const accounts = [
    ['Inventory Planner', 'sandeep@demo.local', 'Sandeep@123', 'all locations; transfers, import'],
    ['Store Manager', 'naruto@demo.local', 'Naruto@123', 'Bengaluru only; every location has one'],
    ['Operations Head', 'hinata@demo.local', 'Hinata@123', 'all locations; KPIs, activity log'],
  ];
  for (const [i, [role, email, pw, sees]] of accounts.entries()) {
    const y = 3.05 + i * 1.12;
    card(s, 7.3, y, 5.45, 1.0, { fill: H.lt2, name: `${role} card` });
    text(s, role, { x: 7.55, y: y + 0.1, w: 2.4, h: 0.35, fontSize: 14.5, bold: true, color: C.text2 });
    text(s, sees, { x: 7.55, y: y + 0.52, w: 2.4, h: 0.42, fontSize: 11, color: MUTED });
    text(s, [{ text: email, options: { breakLine: true } }, { text: pw }], { x: 10.0, y: y + 0.12, w: 2.65, h: 0.8, fontSize: 12.5, fontFace: MONO, valign: 'middle' });
  }
  text(s, 'Each of the 18 locations has its own Store Manager (e.g. kakashi@demo.local for Mumbai); all are in the README. Sign-in lasts 8 hours.', { x: 7.3, y: 6.4, w: 5.45, h: 0.45, fontSize: 11, italic: true, color: C.accent6 });
  s.addNotes('Step six: open http://localhost:5173 in any browser. Type one of the demo logins and click Sign in: the planner, the operations head, or the manager of any of the 18 locations, each listed in the README; they are not shown on the page. You land on Home; clicking the logo always brings you back there. The planner sees every location, approves transfers, imports stock and resolves alerts; the store manager sees only the Bengaluru store, without the region filter or the Admin menu; and the operations head sees every location, the KPIs and the activity log. These are demo-only accounts. Sign-in uses a secure cookie that lasts eight hours.');

  // ================= 9. Explore =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('You are in: a 5-minute tour', { placeholder: 'title' });
  const tour = [
    ['dashboard.png', { left: 0, top: 0, width: 1440, height: 900 }, '1. Home', '7 KPIs, "Needs action today" and the value trend for any dates.'],
    ['inventory.png', { left: 0, top: 0, width: 1440, height: 900 }, '2. Inventory', 'Filter to Low stock or a region, then Export CSV or Excel.'],
    ['product.png', { left: 0, top: 0, width: 1440, height: 900 }, '3. Product', 'Open Sugar 1kg: out of stock at Lucknow Amausi.'],
    ['transfers.png', { left: 0, top: 0, width: 1440, height: 900 }, '4. Transfers', 'Approve 535 units Mumbai → Lucknow; the PO draft orders the other 520.'],
    ['ai-insights.png', { left: 0, top: 0, width: 1440, height: 900 }, '5. AI Insights', 'Ask "Which items will run out this week?"'],
  ];
  for (const [i, [file, crop, head, desc]] of tour.entries()) {
    const x = 0.6 + i * 2.48;
    await shot(s, file, crop, x + 0.04, 1.55, 2.25, head);
    text(s, head, { x, y: 3.1, w: 2.33, h: 0.4, fontSize: 15, bold: true, color: C.text2 });
    text(s, desc, { x, y: 3.5, w: 2.3, h: 0.9, fontSize: 12.5 });
  }
  card(s, 0.6, 4.65, 12.15, 1.35, { fill: H.lt2, name: 'Role switch card' });
  await iconCircle(s, I.compass, 0.85, 4.98, 0.7, C.accent2, 'Try roles');
  text(s, [
    { text: 'Then try another role: ', options: { bold: true, color: H.dk2 } },
    { text: 'sign out (top-right menu) and sign in as naruto@demo.local. The location filter is locked to Bengaluru, the Admin menu is hidden, and every number changes to that store only.' },
  ], { x: 1.8, y: 4.65, w: 10.75, h: 1.35, fontSize: 15, valign: 'middle' });
  text(s, 'Also try: Alerts, Purchase orders, Backorders, Reports (print or save as PDF), and Admin: Import stock, Notifications, Data sync, Activity log. Full walkthrough: docs/deliverables/08-user-manual.md', { x: 0.6, y: 6.2, w: 12.15, h: 0.5, fontSize: 11, italic: true, color: C.accent6 });
  s.addNotes('Once you are in, this five-minute tour shows the main path from alert to action: Home with its "Needs action today" panel, the inventory list with the region filter and CSV or Excel export, the product page for Sugar 1kg, which is out of stock at the Lucknow Amausi Warehouse, the Transfers page, where you approve the suggested 535 units from Mumbai Central to Lucknow in one click, and a question to AI Insights. Purchase orders then orders only the remaining 520, and the transfer appears in the Activity log. Also look at Alerts, Backorders, Reports, Import stock, Notifications and Data sync. Then sign in as the store manager to see the data locked to one store. Approving a transfer changes the data, so run npm.cmd run seed to reset the demo afterwards.');

  // ================= 10. Phone / other device =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Optional: open it on a phone or another computer', { placeholder: 'title' });
  const phoneSteps = [
    'Keep npm.cmd run dev running on this computer.',
    'Put the phone on the same Wi-Fi network as this computer.',
    'Find this computer\'s address: the "Network:" line marked Wi-Fi in step 5, or run ipconfig and read IPv4 Address.',
    'On the phone, open http://<that address>:5173, for example http://192.168.1.20:5173.',
    'If Windows asks to allow Node.js on the network, click Allow (private networks).',
  ];
  for (const [i, t] of phoneSteps.entries()) {
    const y = 1.5 + i * 0.86;
    s.addShape(S.OVAL, { x: 0.6, y, w: 0.45, h: 0.45, fill: { color: C.accent2 }, line: { type: 'none' }, objectName: 'Number dot' });
    text(s, String(i + 1), { x: 0.6, y, w: 0.45, h: 0.45, fontSize: 14, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, t, { x: 1.25, y: y - 0.03, w: 6.3, h: 0.8, fontSize: 15 });
  }
  terminal(s, 7.9, 1.45, 4.85, 1.9, [
    ['ipconfig', 'cmd'],
    ['Wireless LAN adapter Wi-Fi:', 'out'],
    ['  IPv4 Address: 192.168.1.20', 'ok'],
  ]);
  await shot(s, 'mobile-dashboard.png', { left: 0, top: 0, width: 780, height: 1100 }, 9.35, 3.65, 1.95, 'Home on a phone');
  await tip(s, 'warn', 'Office, college and public Wi-Fi often block devices from reaching each other. If the page will not load, try a home network or your phone\'s hotspot.', 0.6, 5.95, 7.0, 0.85);
  s.addNotes('Optional: the app also works on a phone. Leave it running, put the phone on the same Wi-Fi, find this computer\'s address with ipconfig, and open that address with port 5173. If Windows asks whether Node.js may use the network, allow it on private networks. Public and office Wi-Fi often block this; a home network or hotspot works.');

  // ================= 11. Claude =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Optional: switch AI Insights to Claude', { placeholder: 'title' });
  terminal(s, 0.6, 1.45, 6.6, 2.6, [
    ['# server\\.env (open it in Notepad or VS Code)', 'note'],
    ['AI_PROVIDER=llm', 'ok'],
    ['ANTHROPIC_API_KEY=<your key>', 'ok'],
    ['LLM_MODEL=claude-opus-5-5', 'out'],
  ], 'server\\.env');
  const claudeSteps = [
    'Get an API key from platform.claude.com.',
    'Open server\\.env and set the two lines shown on the left.',
    'Stop the app (Ctrl + C) and start it again with npm.cmd run dev.',
    'The AI page badge changes from "Offline assistant" to Claude.',
  ];
  for (const [i, t] of claudeSteps.entries()) {
    const y = 1.5 + i * 0.75;
    s.addShape(S.OVAL, { x: 7.55, y, w: 0.45, h: 0.45, fill: { color: C.accent2 }, line: { type: 'none' }, objectName: 'Number dot' });
    text(s, String(i + 1), { x: 7.55, y, w: 0.45, h: 0.45, fontSize: 14, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, t, { x: 8.2, y: y - 0.03, w: 4.55, h: 0.7, fontSize: 14.5 });
  }
  const safety = [
    [I.key, H.accent5, 'Keep the key secret', 'server\\.env is never committed to git. Do not paste the key into slides or chats.'],
    [I.robot, H.accent3, 'Safe if it fails', 'No key, or Claude errors: the offline writer answers and the page says so.'],
    [I.clock, H.accent2, 'Cost is capped', 'At most 20 AI requests per user per minute (AI_REQUESTS_PER_MINUTE).'],
  ];
  for (const [i, [ic, col, head, desc]] of safety.entries()) {
    const x = 0.6 + i * 4.1;
    card(s, x, 4.5, 3.85, 2.3, { fill: H.lt2, name: `${head} card` });
    await iconCircle(s, ic, x + 0.25, 4.72, 0.6, col, head);
    text(s, head, { x: x + 1.0, y: 4.72, w: 2.7, h: 0.6, fontSize: 15.5, bold: true, color: C.text2, valign: 'middle' });
    text(s, desc, { x: x + 0.25, y: 5.5, w: 3.4, h: 1.2, fontSize: 13.5 });
  }
  s.addNotes('Optional: by default AI Insights uses a free offline writer. To use Claude, put an Anthropic API key in server\\.env, set AI_PROVIDER to llm and restart. Keep the key secret; the file is never committed. If the key is missing or Claude fails, the app falls back to the offline writer and says so, and requests are capped at 20 per user per minute.');

  // ================= 12. Notifications (new in 1.4) =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Optional: send alert notifications by email or chat', { placeholder: 'title' });
  terminal(s, 0.6, 1.45, 6.6, 2.9, [
    ['# server\\.env: set one channel, or both', 'note'],
    ['SMTP_URL=<your SMTP server URL>', 'ok'],
    ['ALERT_EMAIL_FROM=<sender address>', 'ok'],
    ['ALERT_EMAIL_TO=<who gets the alerts>', 'ok'],
    ['ALERT_WEBHOOK_URL=<chat webhook URL>', 'ok'],
    ['NOTIFY_MIN_SEVERITY=High', 'out'],
  ], 'server\\.env');
  const notifySteps = [
    'For email set SMTP_URL, ALERT_EMAIL_FROM and ALERT_EMAIL_TO; for chat set ALERT_WEBHOOK_URL.',
    'NOTIFY_MIN_SEVERITY sets which new alerts are sent (default High).',
    'Stop the app (Ctrl + C) and start it again with npm.cmd run dev.',
    'Sign in as Planner or Ops Head, open Admin → Notifications and send a test.',
  ];
  for (const [i, t] of notifySteps.entries()) {
    const y = 1.5 + i * 0.75;
    s.addShape(S.OVAL, { x: 7.55, y, w: 0.45, h: 0.45, fill: { color: C.accent2 }, line: { type: 'none' }, objectName: 'Number dot' });
    text(s, String(i + 1), { x: 7.55, y, w: 0.45, h: 0.45, fontSize: 14, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, t, { x: 8.2, y: y - 0.03, w: 4.55, h: 0.7, fontSize: 14 });
  }
  const notifyCards = [
    [I.bell, H.accent2, 'Works without setup', 'With no channel set, new alerts are kept in the in-app outbox on the Notifications page.'],
    [I.key, H.accent5, 'Secrets stay in .env', 'SMTP and webhook details live only in server\\.env; the page never shows them.'],
    [I.check, H.accent3, 'See what was sent', 'The Notifications page shows channel status and the history of every message.'],
  ];
  for (const [i, [ic, col, head, desc]] of notifyCards.entries()) {
    const x = 0.6 + i * 4.1;
    card(s, x, 4.6, 3.85, 2.2, { fill: H.lt2, name: `${head} card` });
    await iconCircle(s, ic, x + 0.25, 4.82, 0.6, col, head);
    text(s, head, { x: x + 1.0, y: 4.82, w: 2.7, h: 0.6, fontSize: 15.5, bold: true, color: C.text2, valign: 'middle' });
    text(s, desc, { x: x + 0.25, y: 5.6, w: 3.4, h: 1.1, fontSize: 13.5 });
  }
  s.addNotes('New in version 1.4 and optional: the app can send new alerts at or above a chosen severity, High by default, by email or to a chat webhook. Put the SMTP server URL and the from and to addresses, or a webhook URL, in server\\.env and restart the app. Without any of these nothing breaks: new alerts are kept in an in-app outbox. The Notifications page in the Admin menu, for the Planner and the Ops Head, shows which channels are set up, lets you send a test, and lists every message sent or kept.');

  // ================= 13. Tests and commands =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Check it: tests and other useful commands', { placeholder: 'title' });
  terminal(s, 0.6, 1.45, 6.0, 2.3, [
    ['npm.cmd test', 'cmd'],
    ['server  Tests  262 passed (262)', 'ok'],
    ['client  Tests  106 passed (106)', 'ok'],
  ], 'Run all 368 tests');
  text(s, 'Tests use their own database, so your demo data is never touched.', { x: 0.6, y: 3.85, w: 6, h: 0.3, fontSize: 11, italic: true, color: C.accent6 });
  const cmds = [
    ['npm.cmd run dev', 'Start the API and web app'],
    ['npm.cmd run seed', 'Reset the demo data (stop the app first)'],
    ['npm.cmd test', 'Run all 368 automated tests'],
    ['npm.cmd run typecheck', 'TypeScript checks for both projects'],
    ['npm.cmd run build', 'Production build of both projects'],
    ['npm.cmd run db:studio -w server', 'Browse the database tables'],
  ];
  card(s, 6.9, 1.45, 5.85, 5.35, { name: 'Command table' });
  text(s, 'Command cheat sheet', { x: 7.15, y: 1.6, w: 5.4, h: 0.4, fontSize: 17, bold: true, color: C.text2 });
  for (const [i, [cmd, what]] of cmds.entries()) {
    const y = 2.2 + i * 0.75;
    if (i > 0) s.addShape(S.LINE, { x: 7.15, y: y - 0.08, w: 5.35, h: 0, line: { color: BORDER, width: 0.75 }, objectName: 'Row line' });
    text(s, [{ text: cmd, options: { fontFace: MONO, bold: true, color: H.accent2, fontSize: 13, breakLine: true } }, { text: what, options: { fontSize: 12.5 } }], { x: 7.15, y, w: 5.4, h: 0.65 });
  }
  await checks(s, [
    'All passed? The setup is complete and correct.',
    'Tests need no running app and no internet.',
    'Typecheck and build are for developers changing the code.',
  ], 0.6, 4.4, 6.0, 0.7, 14.5);
  s.addNotes('To confirm everything works, run npm.cmd test: all 368 tests should pass, 262 on the server and 106 in the web app. They use a separate test database. The server tests can also be run against PostgreSQL; docs/DEPLOYMENT.md explains how. The cheat sheet on the right lists the other commands you may need.');

  // ================= 14. Troubleshooting =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('If something goes wrong', { placeholder: 'title' });
  const problems = [
    ['"running scripts is disabled on this system"', 'Type npm.cmd instead of npm.'],
    ['"node" or "npm.cmd" is not recognized', 'Install Node.js (step 1), then close and re-open PowerShell.'],
    ['EPERM ... query_engine-windows.dll.node', 'The app is running and locks a file. Ctrl + C, run the command, start again.'],
    ['Port 5173 or 4000 is already in use', 'Another copy is running in some window. Stop it, or change API_PORT in server\\.env and the proxy in client\\vite.config.ts.'],
    ['Page loads, but data errors / API not reachable', 'Wait for "API ready" in PowerShell, then refresh. Still failing? Run npm.cmd run seed, then npm.cmd run dev.'],
    ['"Invalid environment configuration"', 'Fix the setting named in the message in server\\.env (see server\\.env.example).'],
    ['Sign-in fails', 'Check the email and password (they are case-sensitive), or re-run the seed to restore the demo accounts.'],
    ['Phone cannot open the page', 'Same Wi-Fi? Allowed Node.js in the firewall? Public Wi-Fi may block it (slide 10).'],
    ['Errors or old figures after upgrading', 'Stop the app, run npm.cmd install and npm.cmd run seed, start it again and sign in once more.'],
  ];
  const rowH = 0.56;
  s.addShape(S.RECTANGLE, { x: 0.6, y: 1.35, w: 12.15, h: 0.45, fill: { color: C.text2 }, line: { type: 'none' }, objectName: 'Table header' });
  text(s, 'You see', { x: 0.85, y: 1.35, w: 5, h: 0.45, fontSize: 14, bold: true, color: C.background1, valign: 'middle' });
  text(s, 'Do this', { x: 6.05, y: 1.35, w: 6, h: 0.45, fontSize: 14, bold: true, color: C.background1, valign: 'middle' });
  for (const [i, [see, fix]] of problems.entries()) {
    const y = 1.8 + i * rowH;
    s.addShape(S.RECTANGLE, { x: 0.6, y, w: 12.15, h: rowH, fill: { color: i % 2 ? 'FFFFFF' : H.lt2 }, line: { type: 'none' }, objectName: 'Table row' });
    await glyph(s, I.wrench, H.accent4, 0.8, y + (rowH - 0.26) / 2, 0.26, 'Problem');
    text(s, see, { x: 1.2, y, w: 4.7, h: rowH, fontSize: 13, bold: true, color: C.text2, valign: 'middle' });
    text(s, fix, { x: 6.05, y, w: 6.55, h: rowH, fontSize: 13, valign: 'middle' });
  }
  s.addNotes('The most common problems and their fixes. Most come down to three things: type npm.cmd instead of npm, stop the running app before installing or seeding, and run the seed if the data is missing. After upgrading to version 1.5, stop the app, repeat npm.cmd install and npm.cmd run seed, and start it again. The full list is in the README troubleshooting section and the handover runbook.');

  // ================= 15. New in v1.5 (Phase 2) =================
  s = pres.addSlide({ masterName: 'CONTENT' });
  s.addText('Phase 2 delivered (v1.5): what to look at', { placeholder: 'title' });
  terminal(s, 0.6, 1.45, 6.6, 2.9, [
    ['# server\\.env: optional, to watch the data sync', 'note'],
    ['SYNC_SOURCE=simulated', 'ok'],
    ['SYNC_INTERVAL_MINUTES=15', 'out'],
    ['SYNC_STALE_AFTER_MINUTES=30', 'out'],
  ], 'server\\.env');
  const syncSteps = [
    'Set SYNC_SOURCE=simulated in server\\.env (the default is off).',
    'Stop the app (Ctrl + C) and start it again with npm.cmd run dev.',
    'Sign in as Planner or Ops Head, open Admin → Data sync and click Sync now.',
    'Done? Set SYNC_SOURCE=off and re-run the seed to get the demo figures back.',
  ];
  for (const [i, t] of syncSteps.entries()) {
    const y = 1.5 + i * 0.75;
    s.addShape(S.OVAL, { x: 7.55, y, w: 0.45, h: 0.45, fill: { color: C.accent2 }, line: { type: 'none' }, objectName: 'Number dot' });
    text(s, String(i + 1), { x: 7.55, y, w: 0.45, h: 0.45, fontSize: 14, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, t, { x: 8.2, y: y - 0.03, w: 4.55, h: 0.7, fontSize: 14 });
  }
  const newPages = [
    [I.chart, H.accent3, 'Home', 'Stockout rate (5.3%) makes 7 KPI cards; the trend takes any from–to dates.'],
    [I.cart, H.dk2, 'Act → Backorders', '64 open, 25 fulfilled; filled oldest first when stock arrives, or Fulfil by hand.'],
    [I.calendar, H.accent2, 'Product page', '28-day forecast with suggested reorder point and max stock; Apply writes them.'],
    [I.sync, H.accent4, 'Admin → Data sync', 'Runs, rejected rows with the reason, Sync now; amber banner if data is stale.'],
  ];
  for (const [i, [ic, col, head, desc]] of newPages.entries()) {
    const x = 0.6 + i * 3.08;
    card(s, x, 4.6, 2.91, 2.2, { fill: H.lt2, name: `${head} card` });
    await iconCircle(s, ic, x + 0.2, 4.8, 0.55, col, head);
    text(s, head, { x: x + 0.88, y: 4.8, w: 1.95, h: 0.55, fontSize: 14.5, bold: true, color: C.text2, valign: 'middle' });
    text(s, desc, { x: x + 0.2, y: 5.5, w: 2.55, h: 1.2, fontSize: 12.5 });
  }
  s.addNotes('Version 1.5 completed Phase 2. To watch the new ERP and WMS data sync, which is off by default so the demo figures do not move, set SYNC_SOURCE to simulated in server\\.env and restart the app. Then sign in as the Planner or the Ops Head and open Admin, Data sync: it shows the source and schedule, every run, any rejected rows with the reason, and a Sync now button. If the sync stops succeeding for 30 minutes, an amber banner appears on every page. When you are done, set it back to off and re-run the seed. Other new things to look at: Home has a seventh KPI card, the stockout rate, 5.3 percent, and the trend accepts any date range; Act, Backorders lists 64 open and 25 fulfilled backorders, filled oldest first; and the product page shows a 28-day demand forecast with a suggested reorder point and maximum that a planner can apply. Version 1.5 also adds a production setup with PostgreSQL and Docker, described in docs/DEPLOYMENT.md; it has been run and tested on a test machine, though not yet on a company server, and the sync has only been tested against a simulated feed, not a real ERP.');

  // ================= 16. Quick reference =================
  s = pres.addSlide({ masterName: 'TITLE_DARK' });
  s.addShape(S.OVAL, { x: 9.6, y: -1.8, w: 5.6, h: 5.6, fill: { color: C.accent6 }, line: { type: 'none' }, objectName: 'Decor circle' });
  text(s, 'Quick reference', { x: 0.8, y: 0.7, w: 11, h: 0.9, fontSize: 42, bold: true, color: C.background1, fontFace: 'Century Schoolbook' });
  const ref = [
    ['First time on a computer', ['npm.cmd install', 'npm.cmd run seed', 'npm.cmd run dev']],
    ['Every time after that', ['npm.cmd run dev', 'then open http://localhost:5173', 'Ctrl + C to stop']],
    ['Sign in as', ['sandeep@demo.local   Sandeep@123', 'naruto@demo.local    Naruto@123', 'hinata@demo.local    Hinata@123', '+17 managers: README']],
  ];
  for (const [i, [head, lines]] of ref.entries()) {
    const x = 0.8 + i * 3.95;
    s.addShape(S.ROUNDED_RECTANGLE, { x, y: 2.0, w: 3.75, h: 3.0, rectRadius: 0.08, fill: { color: C.accent6 }, line: { type: 'none' }, objectName: `Reference card ${i + 1}` });
    text(s, head, { x: x + 0.25, y: 2.2, w: 3.3, h: 0.45, fontSize: 18, bold: true, color: ICE });
    text(s, lines.map((t, j) => ({ text: t, options: { breakLine: j < lines.length - 1 } })), { x: x + 0.25, y: 2.85, w: 3.35, h: 2.0, fontSize: i === 2 ? 12.5 : 15, fontFace: MONO, color: H.lt1, paraSpaceAfter: 10 });
  }
  text(s, 'After getting a newer version: npm.cmd install, npm.cmd run seed, then sign in again.', { x: 0.8, y: 5.35, w: 11.5, h: 0.4, fontSize: 15, bold: true, color: ICE });
  text(s, 'More help: README.md (Getting started, Troubleshooting) and docs/deliverables/07-handover-runbook.md', { x: 0.8, y: 5.85, w: 11.5, h: 0.4, fontSize: 15, color: C.background1 });
  text(s, 'Demo-only accounts and simulated data. Do not reuse these passwords anywhere real.', { x: 0.8, y: 6.55, w: 10, h: 0.3, fontSize: 11, italic: true, color: C.background1 });
  s.addNotes('A one-page summary: the three first-time commands, the one command to use after that, the address to open, the demo sign-ins, and what to repeat after an upgrade. More help is in the README and the handover runbook.');

  await pres.writeFile({ fileName: OUT });
  if (!process.env.SKIP_THEME) await applyTheme(OUT, THEME);
  console.log('Wrote', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
