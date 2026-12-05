/**
 * utils/csv.ts
 * Builds CSV text safely.
 *   - Values containing commas, quotes or line breaks are wrapped in quotes, with inner quotes
 *     doubled ("He said ""hi"""). This is the standard CSV escaping rule (RFC 4180).
 *   - CSV/formula injection protection: spreadsheet apps treat a cell starting with = + - @ as
 *     a formula, which can be abused. Text values starting with those characters get a leading
 *     apostrophe so Excel shows them as plain text. Numbers are left alone (-5 stays -5).
 */

export type CsvValue = string | number | null | undefined;

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => CsvValue;
}

export function escapeCsvValue(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  const lines = [
    columns.map((c) => escapeCsvValue(c.header)).join(','),
    ...rows.map((row) => columns.map((c) => escapeCsvValue(c.value(row))).join(',')),
  ];
  return `${lines.join('\r\n')}\r\n`;
}
