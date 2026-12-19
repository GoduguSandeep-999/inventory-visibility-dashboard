// Builds the Required Docs decks into docs/Required Docs, one next to each document.
// Needs the same tools as build-all.js (pptxgenjs, sharp, react@18, react-dom@18 and react-icons on NODE_PATH,
// and PPTX_SKILL set to the pptx skill folder). Run:
//   NODE_PATH=<node_modules> PPTX_SKILL=<pptx skill> node docs/ppt-docs/_build/build-required-docs.js [deck numbers 1-5...]
const fs = require('fs');
const path = require('path');

(async () => {
  const want = process.argv.slice(2).map((n) => n.padStart(2, '0'));
  const files = fs.readdirSync(__dirname).filter((f) => /^rd-\d\d-.*\.js$/.test(f)).sort()
    .filter((f) => !want.length || want.includes(f.slice(3, 5)));
  for (const f of files) {
    const out = await require(path.join(__dirname, f))();
    console.log('built', path.basename(out));
  }
})().catch((e) => { console.error(e); process.exit(1); });
