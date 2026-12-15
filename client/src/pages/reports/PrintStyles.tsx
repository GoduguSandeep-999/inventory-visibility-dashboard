/**
 * pages/reports/PrintStyles.tsx
 * Print rules for pages meant to be printed or saved as PDF (Reports, Purchase orders).
 * The app frame (sidebar, top bar, footer, skip link, toasts) belongs to the layout, so instead
 * of changing every layout component this page-scoped stylesheet hides it while printing and
 * lets the content use the full A4 width. It only exists while such a page is open.
 * Inside the pages, Tailwind's `print:` variants hide buttons and filters.
 */
const CSS = `
@media print {
  @page { size: A4; margin: 12mm; }
  html, body { background: #fff !important; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  aside, body header, nav, a[href="#main-content"], [aria-live="polite"].fixed, #main-content > footer { display: none !important; }
  #main-content { max-width: none !important; padding: 0 !important; }
  #main-content, #main-content * { box-shadow: none !important; }
  #main-content ~ *, .fixed.inset-0 { display: none !important; }
  div:has(> #main-content) { padding-left: 0 !important; }
  table { page-break-inside: auto; }
  tr { break-inside: avoid; }
  thead { display: table-header-group; }
}
`;

export function PrintStyles() {
  return <style data-print-styles="">{CSS}</style>;
}
