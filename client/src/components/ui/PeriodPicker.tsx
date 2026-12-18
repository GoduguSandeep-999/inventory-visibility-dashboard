/**
 * components/ui/PeriodPicker.tsx
 * Pick a chart period (Phase 2, FR-19): one of the preset "last N days" options, or "Custom"
 * with a From and To date. The custom range is applied as soon as both dates are valid:
 * From on or before To, To not in the future, and From no further back than `maxLookbackDays`
 * (the history the server keeps). A problem is shown under the dates and nothing is applied.
 */
import { useId, useState } from 'react';
import type { Period } from '../../api/products';
import { formatShortDate } from '../../lib/format';
import { SegmentedControl } from './SegmentedControl';

/** "2026-12-18" in local time. */
export function localDayKey(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** A day key as a local date (new Date("2026-11-01") would be UTC midnight). */
const asLocal = (key: string) => new Date(`${key}T00:00:00`);

function daysAgo(days: number, now = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return localDayKey(d);
}

/** Days in a period, both ends included. */
export function periodDays(period: Period): number {
  if (typeof period === 'number') return period;
  const ms = asLocal(period.to).getTime() - asLocal(period.from).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

/** "last 90 days" or "1 Nov – 30 Nov" for headings and screen readers. */
export function periodLabel(period: Period): string {
  if (typeof period === 'number') return `last ${period} days`;
  return period.from === period.to
    ? formatShortDate(asLocal(period.from))
    : `${formatShortDate(asLocal(period.from))} – ${formatShortDate(asLocal(period.to))}`;
}

/** Returns a problem with a custom range, or null when it is valid. */
export function validateRange(from: string, to: string, maxLookbackDays: number, now = new Date()): string | null {
  if (!from || !to) return 'Choose both dates.';
  if (from > to) return 'The start date must be on or before the end date.';
  if (to > localDayKey(now)) return 'The end date can’t be in the future.';
  const earliest = daysAgo(maxLookbackDays - 1, now);
  if (from < earliest) return `The start date can be at most ${maxLookbackDays} days back (${formatShortDate(asLocal(earliest))}).`;
  return null;
}

interface PeriodPickerProps {
  label: string;
  value: Period;
  presets: readonly number[];
  maxLookbackDays: number;
  onChange: (period: Period) => void;
}

export function PeriodPicker({ label, value, presets, maxLookbackDays, onChange }: PeriodPickerProps) {
  const id = useId();
  const custom = typeof value !== 'number';
  const [draft, setDraft] = useState(() =>
    custom ? value : { from: daysAgo(Math.min(29, maxLookbackDays - 1)), to: localDayKey(new Date()) },
  );
  const [showCustom, setShowCustom] = useState(custom);
  const problem = showCustom ? validateRange(draft.from, draft.to, maxLookbackDays) : null;

  const choose = (option: number | 'custom') => {
    if (option === 'custom') {
      setShowCustom(true);
      if (!validateRange(draft.from, draft.to, maxLookbackDays)) onChange(draft);
      return;
    }
    setShowCustom(false);
    onChange(option);
  };

  const edit = (next: { from: string; to: string }) => {
    setDraft(next);
    if (!validateRange(next.from, next.to, maxLookbackDays)) onChange(next);
  };

  const today = localDayKey(new Date());
  const earliest = daysAgo(maxLookbackDays - 1);

  return (
    <div className="flex flex-col items-end gap-2">
      <SegmentedControl<number | 'custom'>
        label={label}
        value={showCustom ? 'custom' : (value as number)}
        options={[...presets.map((d) => ({ value: d, label: `${d}d` })), { value: 'custom' as const, label: 'Custom' }]}
        onChange={choose}
      />
      {showCustom && (
        <fieldset className="flex flex-col items-end gap-1">
          <legend className="sr-only">{label}: custom dates</legend>
          <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-slate-600">
            <label htmlFor={`${id}-from`}>From</label>
            <input
              id={`${id}-from`}
              type="date"
              value={draft.from}
              min={earliest}
              max={today}
              onChange={(e) => edit({ ...draft, from: e.target.value })}
              aria-invalid={problem ? true : undefined}
              aria-describedby={problem ? `${id}-problem` : undefined}
              className="h-7 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <label htmlFor={`${id}-to`}>To</label>
            <input
              id={`${id}-to`}
              type="date"
              value={draft.to}
              min={earliest}
              max={today}
              onChange={(e) => edit({ ...draft, to: e.target.value })}
              aria-invalid={problem ? true : undefined}
              aria-describedby={problem ? `${id}-problem` : undefined}
              className="h-7 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          {problem && (
            <p id={`${id}-problem`} role="alert" className="text-xs text-red-700">
              {problem}
            </p>
          )}
        </fieldset>
      )}
    </div>
  );
}
