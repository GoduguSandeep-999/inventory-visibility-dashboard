/**
 * utils/dates.ts
 * Small date helpers for daily charts. Days are bucketed in the server's local time zone,
 * so "today" matches what users in that time zone expect.
 */

export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/** "2026-12-05" in local time. Used as the key for one day in a chart. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The last `days` day keys, oldest first, ending with today. */
export function dayKeysEndingToday(days: number, now = new Date()): string[] {
  const today = startOfDay(now);
  return Array.from({ length: days }, (_, i) => dayKey(addDays(today, i - (days - 1))));
}
