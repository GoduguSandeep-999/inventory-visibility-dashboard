// Shared set-up for the Required Docs decks (docs/Required Docs): the SDLC pack's kit and theme, with the
// pack's own version, date, reviewers, labels and output folder, plus a "Where this document fits" slide.
// Build them with: NODE_PATH=<node_modules> PPTX_SKILL=<pptx skill> node docs/ppt-docs/_build/build-required-docs.js [1-5]
const path = require('path');
const { createDeck, H, MUTED } = require('./sdlc-kit');

const OUT_DIR = path.resolve(__dirname, '../../Required Docs');
const DATE = '18 Dec 2026'; // the date of version 1.0 of the five documents

// The five documents in file order. `phase` is the SDLC phase the document belongs to (the tracker shows it).
const DOCS = [
  { n: 1, short: 'PRD', title: 'Product Requirements Document', phase: 2, file: '01-PRD', answers: 'Why the product exists, for whom, what it must do and how success is measured' },
  { n: 2, short: 'User Stories', title: 'User Stories and Acceptance Criteria', phase: 2, file: '02-User-Stories', answers: 'What each role needs, with testable criteria, releases and a backlog' },
  { n: 3, short: 'HLD', title: 'High-Level Design', phase: 3, file: '03-HLD', answers: 'Components, flows, data, security and deployment' },
  { n: 4, short: 'LLD', title: 'Low-Level Design', phase: 3, file: '04-LLD', answers: 'Modules, tables, endpoints, algorithms, configuration and tests' },
  { n: 5, short: 'NFR', title: 'Non-Functional Requirements', phase: 2, file: '05-NFR', answers: 'Speed, security, accessibility and reliability: targets, measures, results' },
];

// Chart text in the theme's body font (pptxgenjs hard-codes Arial otherwise).
const chartText = { catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', dataLabelFontFace: '+mn-lt', titleFontFace: '+mn-lt', legendFontFace: '+mn-lt' };

function rdDeck(n) {
  const doc = DOCS.find((x) => x.n === n);
  const d = createDeck({
    phase: doc.phase,
    docId: `IVD-RD-0${n}`,
    docTitle: doc.title,
    version: '1.0',
    date: DATE,
    versionNote: '(first issue; describes app v1.5.0)',
    reviewedBy: 'Harish (mentor), Meera (product owner)',
    kicker: `REQUIRED DOCS · ${doc.short.toUpperCase()}`,
    coverKicker: `REQUIRED DOCS · ${n} OF 5 · ${doc.short.toUpperCase()}`,
    outDir: OUT_DIR,
  });
  d.doc = doc;
  d.chartText = chartText;

  // The five documents as cards, this one filled in its phase colour.
  d.packSlide = async () => {
    d.section('The Required Docs pack');
    const s = d.content('Where this document fits', null,
      `The Required Docs pack has five documents. This deck summarises ${doc.file}.md; the Markdown document holds the full detail and the links to its sources.`);
    const w = 2.25, gap = 0.22, y = 1.65, h = 3.35;
    for (const x of DOCS) {
      const cx = 0.6 + (x.n - 1) * (w + gap);
      const cur = x.n === n;
      d.card(s, cx, y, w, h, { name: `${x.short} document`, fill: cur ? d.P.color : 'FFFFFF', line: cur ? d.P.color : undefined });
      s.addShape(d.S.OVAL, { x: cx + 0.22, y: y + 0.25, w: 0.62, h: 0.62, fill: { color: cur ? 'FFFFFF' : H.dk2 }, line: { type: 'none' }, objectName: `Document ${x.n} number` });
      d.text(s, `0${x.n}`, { x: cx + 0.22, y: y + 0.25, w: 0.62, h: 0.62, fontSize: 16, bold: true, align: 'center', valign: 'middle', color: cur ? d.P.color : 'FFFFFF', fontFace: 'Century Schoolbook' });
      d.text(s, x.short, { x: cx + 0.22, y: y + 1.02, w: w - 0.4, h: 0.45, fontSize: 19, bold: true, color: cur ? 'FFFFFF' : H.dk2, fontFace: 'Century Schoolbook' });
      d.text(s, x.title, { x: cx + 0.22, y: y + 1.5, w: w - 0.4, h: 0.62, fontSize: 11, bold: true, color: cur ? 'FFFFFF' : MUTED });
      d.text(s, x.answers, { x: cx + 0.22, y: y + 2.15, w: w - 0.4, h: 1.1, fontSize: 11.5, color: cur ? 'FFFFFF' : H.dk1 });
    }
    d.callout(s, 'Suggested reading order: PRD → User Stories → NFR → HLD → LLD. Each document is a Markdown file in docs/Required Docs with a deck of the same name.', { y: 5.3, h: 0.6 });
    d.callout(s, `You are here: ${doc.short} (${doc.file}.md). The SDLC tracker at the top right shows its phase: ${doc.phase === 2 ? 'Requirements' : 'Design'}.`, { y: 6.05, h: 0.6, color: H.dk2 });
    return s;
  };

  d.saveDeck = () => d.save(`${doc.file}.pptx`);
  return d;
}

module.exports = { rdDeck, DOCS, chartText, H, MUTED };
