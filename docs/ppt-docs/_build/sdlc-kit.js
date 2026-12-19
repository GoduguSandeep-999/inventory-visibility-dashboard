// Shared slide kit for the SDLC document pack (docs/ppt-docs).
// Every deck uses the same theme, layouts and helpers, so the pack looks like one set.
// Motif: an 8-step "SDLC phase tracker" in the top-right corner of every slide.
const path = require('path');
const pptxgen = require('pptxgenjs');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const sharp = require('sharp');
const Fa = require('react-icons/fa');
const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js');

const PROJECT = path.resolve(__dirname, '../../..');
const SHOTS = `${PROJECT}/docs/screenshots`;
const OUT_DIR = path.resolve(__dirname, '..');

const AUTHOR = 'Sandeep Godugu';
const DATE = '18 Dec 2026';
// v1.0 (9 Dec 2026): first issue. v1.1 (11 Dec 2026): figures refreshed for the 120-product catalogue and the enhanced AI assistant. v1.2 (13 Dec 2026): test figures updated (196 tests, incl. the OpenAPI contract test). v1.3 (15 Dec 2026): figures refreshed for 18 locations (5 warehouses, 13 stores) and 180 products. v1.4 (17 Dec 2026): app v1.4.0 (transfers, purchase orders, import, notifications, activity log, new Home page; released 15 Dec 2026) and figures refreshed for the v1.4 data (re-measured 17 Dec 2026). v1.5 (18 Dec 2026): app v1.5.0, Phase 2 (ERP/WMS data sync, backorders, demand forecast, stockout-rate KPI, custom date range, PostgreSQL and Docker setup); 368 tests, 40 endpoints, 11 tables.
const VERSION = '1.5';
const PRODUCT = 'Inventory Visibility Dashboard';

const THEME = {
  name: 'IVD SDLC Pack',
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
const ZEBRA = 'F6F8FD';

// One colour per SDLC phase (used for the tracker, kicker and accents of that deck).
const PHASES = [
  { n: 1, name: 'Planning', color: '3E7CD8' },
  { n: 2, name: 'Requirements', color: '7B5CC4' },
  { n: 3, name: 'Design', color: '1F8FA0' },
  { n: 4, name: 'Development', color: '2E9E6B' },
  { n: 5, name: 'Testing', color: 'C9801F' },
  { n: 6, name: 'Deployment', color: 'C0453B' },
  { n: 7, name: 'Maintenance', color: '4F6BA8' },
  { n: 8, name: 'Closure', color: '1E2761' },
];

// Words that colour a status cell in tables.
const STATUS = [
  [/^(pass|built|done|met|mitigated|yes|achieved|complete|ready|fixed|0 variance)/i, '2E9E6B'],
  [/^(partial|pending|open|in progress|amber|mitigating|planned|to do)/i, 'C9801F'],
  [/^(phase 2|not built|deferred|accepted|n\/a|documented)/i, '6B7A99'],
  [/^(fail|blocked|high|red)/i, 'C0453B'],
];
const statusColor = (t) => (STATUS.find(([re]) => re.test(String(t).trim())) || [null, null])[1];

const ICONS = {};
function icon(name) {
  if (!ICONS[name]) {
    const I = Fa[name];
    if (!I) throw new Error(`Unknown icon ${name}`);
    ICONS[name] = I;
  }
  return ICONS[name];
}
const iconCache = new Map();
async function iconData(name, hex, px = 256) {
  const k = `${name}-${hex}`;
  if (!iconCache.has(k)) {
    const svg = renderToStaticMarkup(React.createElement(icon(name), { color: `#${hex}`, size: px }));
    const buf = await sharp(Buffer.from(svg)).resize(px, px, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    iconCache.set(k, 'image/png;base64,' + buf.toString('base64'));
  }
  return iconCache.get(k);
}

// Screenshot cropped from the top to the frame's aspect ratio.
const shotCache = new Map();
async function shotData(file, w, h) {
  const k = `${file}-${(w / h).toFixed(3)}`;
  if (!shotCache.has(k)) {
    const img = sharp(`${SHOTS}/${file}`);
    const m = await img.metadata();
    const ratio = w / h;
    let cw = m.width, ch = Math.round(m.width / ratio);
    if (ch > m.height) { ch = m.height; cw = Math.round(m.height * ratio); }
    const buf = await sharp(`${SHOTS}/${file}`).extract({ left: Math.round((m.width - cw) / 2), top: 0, width: cw, height: ch })
      .resize({ width: Math.min(cw, 1400) }).png().toBuffer();
    shotCache.set(k, 'image/png;base64,' + buf.toString('base64'));
  }
  return shotCache.get(k);
}

// The options after docTitle are for decks outside the SDLC pack (the Required Docs decks); their
// defaults keep every SDLC pack deck exactly as before.
function createDeck({
  phase, docId, docTitle,
  version = VERSION, date = DATE,
  versionNote = '(app v1.5.0, Phase 2: data sync, backorders, forecast, PostgreSQL and Docker setup)',
  reviewedBy = 'Harish, [Manager name]',
  kicker: defaultKicker, coverKicker, outDir = OUT_DIR,
}) {
  const P = PHASES.find((p) => p.n === phase) || { n: 0, name: 'Overview', color: '3E7CD8' };
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.title = `${PRODUCT}: ${docTitle}`;
  pres.subject = P.n ? `SDLC phase ${P.n}: ${P.name}` : 'SDLC document pack';
  pres.author = AUTHOR;
  pres.company = 'Inventory Visibility Dashboard project';
  const C = pres.SchemeColor;
  const S = pres.shapes;
  const FOOT = `${PRODUCT}  ·  ${docId}  ${docTitle}  ·  v${version}  ·  ${date}`;

  pres.defineSlideMaster({
    title: 'TITLE_DARK',
    background: { color: C.text2 },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 2.35, w: 11.7, h: 1.5, fontSize: 44, bold: true, color: C.background1, align: 'left', valign: 'bottom', margin: 0 }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 3.95, w: 11.2, h: 0.9, fontSize: 20, color: ICE, valign: 'top', margin: 0 }, text: '' } },
    ],
  });
  pres.defineSlideMaster({
    title: 'CONTENT',
    background: { color: 'FFFFFF' },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.52, w: 9.9, h: 0.75, fontSize: 28, bold: true, color: C.text2, align: 'left', valign: 'middle', margin: 0 }, text: '' } },
      { text: { text: FOOT, options: { x: 0.6, y: 7.05, w: 10, h: 0.28, fontSize: 9, color: MUTED, margin: 0, isTextBox: true } } },
      { line: { x: 0.6, y: 6.95, w: 12.13, h: 0, line: { color: BORDER, width: 0.75 } } },
    ],
    slideNumber: { x: 12.13, y: 7.05, w: 0.6, h: 0.28, fontSize: 9, color: MUTED, align: 'right' },
  });

  // ---------- primitives ----------
  const shadow = () => ({ type: 'outer', color: '1E2761', opacity: 0.1, blur: 6, offset: 2, angle: 90 });
  const card = (s, x, y, w, h, o = {}) => s.addShape(S.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: o.r ?? 0.08,
    fill: { color: o.fill ?? 'FFFFFF' },
    line: o.noLine ? { type: 'none' } : { color: o.line ?? BORDER, width: o.lineW ?? 0.75 },
    shadow: o.noShadow ? undefined : shadow(),
    objectName: o.name ?? 'Card',
  });
  const text = (s, t, o) => s.addText(t, { isTextBox: true, margin: 0, valign: 'top', color: C.text1, fontSize: 14, ...o });
  const iconCircle = async (s, name, x, y, d, fill, iconHex = 'FFFFFF', label = 'Icon') => {
    s.addShape(S.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: 'none' }, objectName: `${label} circle` });
    const p = d * 0.25;
    s.addImage({ data: await iconData(name, iconHex), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: label, objectName: `${label} icon` });
  };

  // SDLC tracker: 8 numbered dots, the current phase filled and labelled.
  const tracker = (s, dark = false, x0 = 10.72, y0 = 0.42) => {
    const step = 0.29, d = 0.22;
    PHASES.forEach((ph, i) => {
      const cur = ph.n === P.n;
      const done = ph.n < P.n;
      const x = x0 + i * step;
      if (i > 0) s.addShape(S.LINE, { x: x - step + d, y: y0 + d / 2, w: step - d, h: 0, line: { color: dark ? '4A5590' : BORDER, width: 1 }, objectName: 'Tracker link' });
      s.addShape(S.OVAL, {
        x, y: y0, w: d, h: d,
        fill: { color: cur ? (dark && P.color === H.dk2 ? '3E7CD8' : P.color) : done ? (dark ? '4A5590' : 'C9D3EA') : (dark ? H.dk2 : 'FFFFFF') },
        line: { color: cur ? (dark && P.color === H.dk2 ? '3E7CD8' : P.color) : dark ? '6A76B0' : 'B8C3DD', width: 1 },
        objectName: `Tracker phase ${ph.n}`,
      });
      text(s, String(ph.n), { x, y: y0, w: d, h: d, fontSize: 8, bold: true, align: 'center', valign: 'middle', color: cur ? 'FFFFFF' : dark ? ICE : MUTED });
    });
    text(s, P.n ? `SDLC phase ${P.n} of 8 · ${P.name}` : 'SDLC document pack', {
      x: x0 - 0.2, y: y0 + 0.28, w: step * 8 + 0.2, h: 0.22, fontSize: 9, align: 'right', color: dark ? ICE : MUTED,
    });
  };

  const content = (title, kicker, notes) => {
    const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: currentSection });
    s.addText(title, { placeholder: 'title' });
    text(s, (kicker ?? defaultKicker ?? (P.n ? `PHASE ${P.n} · ${P.name.toUpperCase()}` : 'SDLC DOCUMENT PACK')), {
      x: 0.6, y: 0.26, w: 8, h: 0.26, fontSize: 11, bold: true, color: P.color, charSpacing: 2,
    });
    tracker(s);
    if (notes) s.addNotes(notes);
    return s;
  };

  let currentSection = 'Overview';
  const section = (title) => { currentSection = title; pres.addSection({ title }); };

  // ---------- slide types ----------
  const api = {
    pres, C, S, P, text, card, iconCircle, content, section,

    async titleSlide({ title, subtitle, notes }) {
      section('Cover');
      const s = pres.addSlide({ masterName: 'TITLE_DARK', sectionTitle: currentSection });
      s.addText(title, { placeholder: 'title' });
      s.addText(subtitle, { placeholder: 'body' });
      text(s, coverKicker ?? (P.n ? `SDLC PHASE ${P.n} · ${P.name.toUpperCase()}` : 'SDLC DOCUMENT PACK'), {
        x: 0.8, y: 1.85, w: 8, h: 0.4, fontSize: 14, bold: true, color: P.n === 8 ? ICE : P.color, charSpacing: 3,
      });
      text(s, PRODUCT, { x: 0.8, y: 0.55, w: 8, h: 0.4, fontSize: 16, bold: true, color: 'FFFFFF' });
      tracker(s, true, 10.2, 0.6);
      s.addShape(S.LINE, { x: 0.8, y: 5.45, w: 11.7, h: 0, line: { color: '4A5590', width: 1 }, objectName: 'Divider' });
      const meta = [
        ['Prepared by', AUTHOR], ['Document ID', docId], ['Version', version], ['Date', date],
      ];
      meta.forEach(([k, v], i) => {
        text(s, k.toUpperCase(), { x: 0.8 + i * 2.95, y: 5.65, w: 2.8, h: 0.25, fontSize: 10, color: '8F9BC9', charSpacing: 1 });
        text(s, v, { x: 0.8 + i * 2.95, y: 5.92, w: 2.8, h: 0.35, fontSize: 15, bold: true, color: 'FFFFFF' });
      });
      if (notes) s.addNotes(notes);
      return s;
    },

    // Document control: metadata table, purpose and related documents.
    async docControl({ purpose, audience, related, sources, notes }) {
      section('Document control');
      const s = content('Document control', null, notes);
      const rows = [
        ['Document ID', docId], ['Title', docTitle], ['Project', PRODUCT],
        ['SDLC phase', P.n ? `${P.n} of 8: ${P.name}` : 'All phases'],
        ['Version', `${version} ${versionNote}`], ['Date', date], ['Prepared by', AUTHOR],
        ['Reviewed by', reviewedBy], ['Audience', audience],
      ];
      s.addTable(rows.map(([k, v], i) => [
        { text: k, options: { bold: true, color: H.dk2, fill: { color: i % 2 ? 'FFFFFF' : ZEBRA } } },
        { text: v, options: { color: H.dk1, fill: { color: i % 2 ? 'FFFFFF' : ZEBRA } } },
      ]), { x: 0.6, y: 1.55, w: 6.6, colW: [1.7, 4.9], fontSize: 12, rowH: 0.42, valign: 'middle', margin: [0, 0.1, 0, 0.1], border: { type: 'solid', pt: 0.5, color: BORDER } });

      card(s, 7.55, 1.55, 5.18, 2.3, { name: 'Purpose card' });
      await iconCircle(s, 'FaBullseye', 7.8, 1.78, 0.5, P.color, 'FFFFFF', 'Purpose');
      text(s, 'Purpose', { x: 8.45, y: 1.85, w: 4, h: 0.4, fontSize: 16, bold: true, color: H.dk2, fontFace: THEME.headFontFace });
      text(s, purpose, { x: 7.8, y: 2.4, w: 4.7, h: 1.35, fontSize: 12.5, color: MUTED });

      card(s, 7.55, 4.05, 5.18, 2.7, { name: 'Related documents card' });
      await iconCircle(s, 'FaLink', 7.8, 4.28, 0.5, P.color, 'FFFFFF', 'Related');
      text(s, 'Source and related documents', { x: 8.45, y: 4.35, w: 4.2, h: 0.4, fontSize: 16, bold: true, color: H.dk2, fontFace: THEME.headFontFace });
      const items = [...(sources || []).map((t) => ({ t, src: true })), ...(related || []).map((t) => ({ t }))];
      text(s, items.map((it, i) => ({
        text: it.t, options: { bullet: { indent: 14 }, breakLine: i < items.length - 1, color: it.src ? H.dk1 : MUTED, fontSize: 11.5 },
      })), { x: 7.8, y: 4.9, w: 4.75, h: 1.8, paraSpaceAfter: 3 });
      return s;
    },

    // Grid of icon cards: [{icon, head, body, color?}]
    async cards(s, items, { x = 0.6, y = 1.6, w = 12.13, h = 5.15, cols, gap = 0.25, iconSize = 0.55, headSize = 15, bodySize = 12, fill } = {}) {
      const n = items.length;
      cols = cols ?? (n <= 4 ? n : Math.ceil(n / 2));
      const rows = Math.ceil(n / cols);
      const cw = (w - gap * (cols - 1)) / cols;
      const ch = (h - gap * (rows - 1)) / rows;
      for (let i = 0; i < n; i++) {
        const it = items[i];
        const cx = x + (i % cols) * (cw + gap);
        const cy = y + Math.floor(i / cols) * (ch + gap);
        const col = it.color ?? P.color;
        card(s, cx, cy, cw, ch, { name: `${it.head} card`, fill });
        await iconCircle(s, it.icon, cx + 0.22, cy + 0.22, iconSize, col, 'FFFFFF', it.head);
        text(s, it.head, { x: cx + 0.22 + iconSize + 0.15, y: cy + 0.22, w: cw - iconSize - 0.6, h: iconSize, fontSize: headSize, bold: true, color: H.dk2, valign: 'middle', fontFace: THEME.headFontFace });
        const body = Array.isArray(it.body)
          ? it.body.map((b, j) => ({ text: b, options: { bullet: { indent: 12 }, breakLine: j < it.body.length - 1 } }))
          : it.body;
        text(s, body, { x: cx + 0.22, y: cy + 0.32 + iconSize, w: cw - 0.44, h: ch - iconSize - 0.5, fontSize: bodySize, color: MUTED, paraSpaceAfter: 3 });
      }
    },

    // Styled table. header: [..], rows: [[..]], opts.statusCols: column indexes to colour.
    table(s, header, rows, { x = 0.6, y = 1.6, w = 12.13, colW, fontSize = 11.5, rowH = 0.38, statusCols = [], boldCol0 = true, headFill } = {}) {
      const hdr = header.map((t) => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: headFill ?? H.dk2 } } }));
      const body = rows.map((r, i) => r.map((c, j) => {
        const sc = statusCols.includes(j) ? statusColor(c) : null;
        return {
          text: String(c),
          options: {
            fill: { color: i % 2 ? ZEBRA : 'FFFFFF' },
            color: sc ?? (j === 0 && boldCol0 ? H.dk2 : H.dk1),
            bold: !!sc || (j === 0 && boldCol0),
          },
        };
      }));
      s.addTable([hdr, ...body], {
        x, y, w, colW, fontSize, rowH, valign: 'middle', margin: [0, 0.08, 0, 0.08],
        border: { type: 'solid', pt: 0.5, color: BORDER }, autoPage: false,
      });
    },

    // Row of big-number callouts: [{value, label, color?}]
    stats(s, items, { x = 0.6, y = 1.6, w = 12.13, h = 1.55, gap = 0.25, valueSize = 34 } = {}) {
      const n = items.length;
      const cw = (w - gap * (n - 1)) / n;
      items.forEach((it, i) => {
        const cx = x + i * (cw + gap);
        card(s, cx, y, cw, h, { name: `${it.label} stat` });
        s.addShape(S.RECTANGLE, { x: cx, y: y + 0.18, w: 0.07, h: h - 0.36, fill: { color: it.color ?? P.color }, line: { type: 'none' }, objectName: 'Stat marker' });
        text(s, it.value, { x: cx + 0.25, y: y + 0.15, w: cw - 0.4, h: h * 0.5, fontSize: valueSize, bold: true, color: it.color ?? P.color, valign: 'middle', fontFace: THEME.headFontFace });
        text(s, it.label, { x: cx + 0.25, y: y + h * 0.58, w: cw - 0.4, h: h * 0.38, fontSize: 12, color: MUTED });
      });
    },

    // Horizontal process: numbered chevron headers with text cards below.
    flow(s, steps, { x = 0.6, y = 1.65, w = 12.13, bodyH = 3.0, bodySize = 11.5, headH = 0.7 } = {}) {
      const n = steps.length;
      const gap = 0.08;
      const cw = (w - gap * (n - 1)) / n;
      steps.forEach((st, i) => {
        const cx = x + i * (cw + gap);
        s.addShape(i === 0 ? S.PENTAGON : S.CHEVRON, {
          x: cx, y, w: cw, h: headH, fill: { color: i % 2 ? P.color : H.dk2 }, line: { type: 'none' }, objectName: `Step ${i + 1}`,
        });
        // A chevron's notch is half its height deep; start the label past it so the step number stays on the fill.
        const pad = i === 0 ? 0.15 : headH * 0.5 + 0.08;
        text(s, [{ text: `${i + 1}  `, options: { bold: true, color: ICE } }, { text: st.head, options: { bold: true, color: 'FFFFFF' } }], {
          x: cx + pad, y, w: cw - pad - headH * 0.5, h: headH, fontSize: n > 6 ? 11 : 13, valign: 'middle',
        });
        if (st.body) {
          card(s, cx, y + headH + 0.2, cw, bodyH, { name: `Step ${i + 1} detail`, noShadow: true, fill: ZEBRA });
          const body = Array.isArray(st.body)
            ? st.body.map((b, j) => ({ text: b, options: { bullet: { indent: 10 }, breakLine: j < st.body.length - 1 } }))
            : st.body;
          text(s, body, { x: cx + 0.12, y: y + headH + 0.32, w: cw - 0.24, h: bodyH - 0.24, fontSize: bodySize, color: H.dk1, paraSpaceAfter: 3 });
        }
      });
    },

    // Two side-by-side lists with coloured headers.
    async twoLists(s, left, right, { y = 1.6, h = 5.15 } = {}) {
      const w = 5.94;
      for (const [i, col] of [left, right].entries()) {
        const x = 0.6 + i * (w + 0.25);
        card(s, x, y, w, h, { name: `${col.head} list` });
        await iconCircle(s, col.icon, x + 0.25, y + 0.22, 0.55, col.color ?? P.color, 'FFFFFF', col.head);
        text(s, col.head, { x: x + 0.95, y: y + 0.22, w: w - 1.2, h: 0.55, fontSize: 17, bold: true, color: H.dk2, valign: 'middle', fontFace: THEME.headFontFace });
        text(s, col.items.map((t, j) => ({ text: t, options: { bullet: { indent: 14 }, breakLine: j < col.items.length - 1 } })), {
          x: x + 0.3, y: y + 0.95, w: w - 0.6, h: h - 1.15, fontSize: col.size ?? 13, color: H.dk1, paraSpaceAfter: 6,
        });
      }
    },

    async shot(s, file, x, y, w, h, alt) {
      card(s, x - 0.04, y - 0.04, w + 0.08, h + 0.08, { name: 'Screenshot frame', r: 0.04 });
      s.addImage({ data: await shotData(file, w, h), x, y, w, h, altText: alt, objectName: `Screenshot ${file}` });
    },

    callout(s, t, { x = 0.6, y = 6.25, w = 12.13, h = 0.55, color, size = 12 } = {}) {
      const col = color ?? P.color;
      s.addShape(S.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.06, fill: { color: 'FFFFFF' }, line: { color: col, width: 1 }, objectName: 'Callout' });
      s.addShape(S.RECTANGLE, { x, y, w: 0.08, h, fill: { color: col }, line: { type: 'none' }, objectName: 'Callout marker' });
      text(s, t, { x: x + 0.25, y, w: w - 0.4, h, fontSize: size, color: H.dk1, valign: 'middle' });
    },

    // Boxes-and-arrows diagram. nodes: {id,x,y,w,h,head,sub,fill,color}; edges: [from,to,label]
    diagram(s, nodes, edges = []) {
      const by = Object.fromEntries(nodes.map((n) => [n.id, n]));
      for (const [a, b, label, o = {}] of edges) {
        const A = by[a], B = by[b];
        let x1, y1, x2, y2;
        if (A.x + A.w <= B.x) { x1 = A.x + A.w; x2 = B.x; y1 = y2 = Math.max(A.y, B.y) + Math.min(A.h, B.h) / 2; }
        else if (B.x + B.w <= A.x) { x1 = A.x; x2 = B.x + B.w; y1 = y2 = Math.max(A.y, B.y) + Math.min(A.h, B.h) / 2; }
        else if (A.y + A.h <= B.y) { y1 = A.y + A.h; y2 = B.y; x1 = x2 = Math.max(A.x, B.x) + Math.min(A.w, B.w) / 2; }
        else { y1 = A.y; y2 = B.y + B.h; x1 = x2 = Math.max(A.x, B.x) + Math.min(A.w, B.w) / 2; }
        if (o.dx) { x1 += o.dx; x2 += o.dx; }
        s.addShape(S.LINE, {
          x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
          flipH: x2 < x1, flipV: y2 < y1,
          line: { color: o.color ?? '8A96B8', width: 1.5, endArrowType: 'triangle', dashType: o.dash ? 'dash' : 'solid' },
          objectName: `Arrow ${a} to ${b}`,
        });
        if (label) {
          const horiz = y1 === y2;
          text(s, label, horiz
            ? { x: Math.min(x1, x2), y: y1 - 0.3, w: Math.abs(x2 - x1), h: 0.26, fontSize: 9.5, align: 'center', color: MUTED, italic: true }
            : { x: x1 + 0.08, y: Math.min(y1, y2), w: 1.9, h: Math.abs(y2 - y1), fontSize: 9.5, valign: 'middle', color: MUTED, italic: true });
        }
      }
      for (const n of nodes) {
        const col = n.color ?? H.dk2;
        s.addShape(S.ROUNDED_RECTANGLE, {
          x: n.x, y: n.y, w: n.w, h: n.h, rectRadius: 0.08,
          fill: { color: n.fill ?? 'FFFFFF' }, line: { color: col, width: 1.25, dashType: n.dash ? 'dash' : 'solid' },
          shadow: n.fill ? undefined : shadow(), objectName: `${n.head} box`,
        });
        const runs = [{ text: n.head, options: { bold: true, fontSize: n.headSize ?? 13, color: n.fill && n.fill !== 'FFFFFF' && !n.lightFill ? 'FFFFFF' : col, breakLine: !!n.sub } }];
        if (n.sub) runs.push({ text: n.sub, options: { fontSize: n.subSize ?? 10.5, color: n.fill && n.fill !== 'FFFFFF' && !n.lightFill ? ICE : MUTED } });
        text(s, runs, { x: n.x + 0.1, y: n.y + 0.05, w: n.w - 0.2, h: n.h - 0.1, align: n.align ?? 'center', valign: n.valign ?? 'middle', paraSpaceAfter: 2 });
      }
    },

    // Entry criteria / exit criteria side by side.
    async criteria({ entry, exit, notes }) {
      section('Entry and exit criteria');
      const s = content('Phase entry and exit criteria', null, notes);
      await api.twoLists(s,
        { head: 'Entry criteria (to start)', icon: 'FaSignInAlt', items: entry, color: H.dk2, size: 16 },
        { head: 'Exit criteria (to finish)', icon: 'FaFlagCheckered', items: exit, color: P.color, size: 16 });
      return s;
    },

    // Approval table. extraRows: [[name, role]]
    async signoff({ rows, statement, notes }) {
      section('Approval');
      const s = content('Review and approval', null, notes);
      text(s, statement, { x: 0.6, y: 1.55, w: 12.13, h: 0.7, fontSize: 13.5, color: MUTED });
      const body = rows.map(([n, r]) => [n, r, '[ ] Approved    [ ] Changes requested', '', '']);
      api.table(s, ['Name', 'Role', 'Decision', 'Signature', 'Date'], body,
        { y: 2.35, colW: [2.6, 2.8, 3.43, 1.9, 1.4], rowH: 0.62, fontSize: 12 });
      api.callout(s, `Prepared by ${AUTHOR} on ${date}. Comments and change requests are recorded against version ${version} and answered in the next version.`, { y: 6.2 });
      return s;
    },

    async save(fileName) {
      const out = path.join(outDir, fileName);
      await pres.writeFile({ fileName: out });
      await applyTheme(out, THEME);
      return out;
    },
  };
  return api;
}

module.exports = { createDeck, PHASES, THEME, H, MUTED, BORDER, ICE, ZEBRA, AUTHOR, DATE, PRODUCT };
