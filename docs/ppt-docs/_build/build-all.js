// Builds the SDLC document pack into docs/ppt-docs.
// Needs pptxgenjs, sharp, react@18, react-dom@18 and react-icons on NODE_PATH, and PPTX_SKILL set
// to the pptx skill folder (for apply_theme.js). Run:
//   NODE_PATH=<node_modules> PPTX_SKILL=<pptx skill> node docs/ppt-docs/_build/build-all.js [deck numbers...]
const fs = require('fs');
const path = require('path');

(async () => {
  const want = process.argv.slice(2);
  const files = fs.readdirSync(__dirname).filter((f) => /^deck-\d\d-.*\.js$/.test(f)).sort()
    .filter((f) => !want.length || want.includes(f.slice(5, 7)));
  for (const f of files) {
    const out = await require(path.join(__dirname, f))();
    console.log('built', path.basename(out));
  }
})().catch((e) => { console.error(e); process.exit(1); });
