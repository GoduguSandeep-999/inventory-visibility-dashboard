/**
 * services/ai/format.ts
 * Number formatting for AI text and grounding metrics (Indian style: ₹1,23,456 and ₹1.56 Cr).
 * The SAME formatted strings go into the facts and into the mock answers, so a reader can match
 * every number in an answer to the "data used" panel.
 */
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

export const formatINR = (value: number): string => inr.format(value);
export const formatNum = (value: number): string => num.format(value);

export function formatINRCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const trim = (n: number, d: number) => String(Number(n.toFixed(d)));
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7, 2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5, 1)} L`;
  return `${sign}${inr.format(abs)}`;
}

export function formatCover(days: number | null): string {
  if (days === null) return 'no recent sales';
  return `${num.format(days)} ${days === 1 ? 'day' : 'days'}`;
}

export function formatSignedPercent(value: number | null): string {
  if (value === null) return 'n/a';
  return `${value > 0 ? '+' : ''}${num.format(value)}%`;
}
