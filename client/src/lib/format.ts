/**
 * lib/format.ts
 * Number, money and date formatting, used everywhere so the whole app looks consistent.
 * Uses the Indian numbering system (en-IN): 1,23,456 and ₹1.56 Cr / ₹4.2 L.
 */

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const numberFormatter = new Intl.NumberFormat('en-IN');
const decimalFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const dateFormatter = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const shortDateFormatter = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

/** Unicode minus sign: the same width as "+", so signed numbers line up. */
const MINUS = '−';

/** ₹12,34,567 */
export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

/** Short form for KPI cards and chart axes: ₹1.56 Cr, ₹4.2 L, ₹12.5K, ₹950. */
export function formatCurrencyCompact(value: number): string {
  const sign = value < 0 ? MINUS : '';
  const abs = Math.abs(value);
  const trim = (n: number, digits: number) => String(Number(n.toFixed(digits)));
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7, 2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5, 1)} L`;
  if (abs >= 1e3) return `${sign}₹${trim(abs / 1e3, 1)}K`;
  return `${sign}${currencyFormatter.format(abs)}`;
}

/** 1,23,456 */
export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** 12.3 (at most one decimal). */
export function formatDecimal(value: number): string {
  return decimalFormatter.format(value);
}

/** +12.5% / −3% / 0% */
export function formatPercent(value: number, signed = false): string {
  const text = `${decimalFormatter.format(Math.abs(value))}%`;
  if (!signed || value === 0) return value < 0 ? `${MINUS}${text}` : text;
  return `${value > 0 ? '+' : MINUS}${text}`;
}

/** +12 / −3 / 0 */
export function formatSignedNumber(value: number): string {
  if (value === 0) return '0';
  return `${value > 0 ? '+' : MINUS}${numberFormatter.format(Math.abs(value))}`;
}

export function formatDate(value: string | Date): string {
  return dateFormatter.format(new Date(value));
}

/** "5 Dec": for chart axes. */
export function formatShortDate(value: string | Date): string {
  return shortDateFormatter.format(new Date(value));
}

export function formatDateTime(value: string | Date): string {
  return dateTimeFormatter.format(new Date(value));
}

/** "just now", "5 min ago", "3 h ago", "2 days ago" */
export function formatRelativeTime(value: string | Date, now = new Date()): string {
  const minutes = Math.round((now.getTime() - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

/** Days of cover for display. null means nothing sold recently (cover is unlimited). */
export function formatDaysOfCover(days: number | null): string {
  if (days === null) return 'No recent sales';
  return `${decimalFormatter.format(days)} ${days === 1 ? 'day' : 'days'}`;
}
