/**
 * utils/dateRange.ts
 * Chart periods (Phase 2, FR-19): either "the last N days" (?days=90) or a custom range
 * (?from=2026-11-01&to=2026-11-30). Both are turned into the same shape:
 *   from, to   day keys ("2026-11-01"), inclusive, in the server's local time
 *   lookback   how many days back from today the chart data must reach (today counts as 1),
 *              so the existing "rewind from today" code can build the series and then keep
 *              only the days inside the range.
 * Rules for a custom range: both dates given, from <= to, to not after today, and from no
 * more than `maxLookback` days back (the stored history). Anything else is a 400.
 */
import { z } from 'zod';
import { AppError } from './AppError';
import { addDays, dayKey, startOfDay } from './dates';

export interface DateRange {
  from: string;
  to: string;
  /** Days in the range, both ends included. */
  days: number;
  lookback: number;
  custom: boolean;
}

/** Query fields shared by every route that takes a period. */
export const rangeQueryFields = {
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
};

const DAY_MS = 86_400_000;

function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole days from `a` to `b` (local calendar days; DST-safe through rounding). */
function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}

export function resolveDateRange(
  input: { days: number; from?: string; to?: string },
  now: Date,
  maxLookback: number,
): DateRange {
  const today = startOfDay(now);
  if (input.from === undefined && input.to === undefined) {
    return {
      from: dayKey(addDays(today, -(input.days - 1))),
      to: dayKey(today),
      days: input.days,
      lookback: input.days,
      custom: false,
    };
  }
  if (input.from === undefined || input.to === undefined) {
    throw AppError.badRequest('Give both "from" and "to" for a custom date range');
  }
  const from = parseDay(input.from);
  const to = parseDay(input.to);
  if (from > to) throw AppError.badRequest('"from" must be on or before "to"');
  if (to > today) throw AppError.badRequest('"to" cannot be in the future');
  const lookback = daysBetween(from, today) + 1;
  if (lookback > maxLookback) {
    throw AppError.badRequest(`"from" can be at most ${maxLookback} days back (from ${dayKey(addDays(today, -(maxLookback - 1)))})`);
  }
  return { from: input.from, to: input.to, days: daysBetween(from, to) + 1, lookback, custom: true };
}

/** True when a day key falls inside the range (keys sort as text). */
export function inRange(key: string, range: Pick<DateRange, 'from' | 'to'>): boolean {
  return key >= range.from && key <= range.to;
}
