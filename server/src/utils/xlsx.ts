/**
 * utils/xlsx.ts
 * Excel in and out.
 *   - toXlsx: builds a formatted .xlsx file (bold frozen header, sensible widths, number formats).
 *     Text cells starting with = + - @ get a leading apostrophe, like the CSV export, so a
 *     product name can never run as a formula.
 *   - readSheet: reads an uploaded .xlsx or .csv into rows keyed by the header row.
 */
import ExcelJS from 'exceljs';

export interface XlsxColumn<T> {
  header: string;
  value: (row: T) => string | number | null | undefined;
  /** Excel number format, e.g. '#,##0' or '"₹"#,##0'. */
  numFmt?: string;
  width?: number;
}

export async function toXlsx<T>(sheetName: string, columns: XlsxColumn<T>[], rows: T[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Inventory Visibility Dashboard';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(sheetName.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });

  sheet.columns = columns.map((c, i) => ({
    header: c.header,
    key: `c${i}`,
    width: c.width ?? Math.min(40, Math.max(10, c.header.length + 4)),
    style: c.numFmt ? { numFmt: c.numFmt } : {},
  }));
  for (const row of rows) {
    sheet.addRow(
      columns.map((c) => {
        const v = c.value(row);
        if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) return `'${v}`;
        return v ?? null;
      }),
    );
  }
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };

  const data = await workbook.xlsx.writeBuffer();
  return Buffer.from(data as ArrayBuffer);
}

/** Splits CSV text into rows of cells (RFC 4180: quoted cells, doubled quotes, line breaks in quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/**
 * Reads an uploaded file into rows keyed by header text (trimmed, as written in the file).
 * Supports .xlsx (first worksheet) and .csv. Throws an Error with a plain message otherwise.
 */
export async function readSheet(buffer: Buffer, fileName: string): Promise<Record<string, string>[]> {
  let table: string[][];
  if (/\.xlsx$/i.test(fileName)) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new Error('The Excel file has no worksheet');
    table = [];
    sheet.eachRow({ includeEmpty: false }, (r) => {
      const values = Array.isArray(r.values) ? r.values.slice(1) : [];
      table.push(
        values.map((v) => {
          if (v === null || v === undefined) return '';
          if (typeof v === 'object' && 'result' in v) return String(v.result ?? '');
          if (typeof v === 'object' && 'text' in v) return String(v.text ?? '');
          return String(v);
        }),
      );
    });
  } else if (/\.csv$/i.test(fileName)) {
    table = parseCsv(buffer.toString('utf8'));
  } else {
    throw new Error('Upload a .csv or .xlsx file');
  }
  const [header, ...body] = table;
  if (!header) return [];
  const keys = header.map((h) => h.trim());
  return body.map((cells) => Object.fromEntries(keys.map((k, i) => [k, (cells[i] ?? '').trim()])));
}
