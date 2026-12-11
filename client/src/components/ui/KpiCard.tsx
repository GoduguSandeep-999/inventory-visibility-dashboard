/**
 * components/ui/KpiCard.tsx
 * One headline number with its change vs the last period, e.g.
 *     Out-of-stock items
 *     14
 *     ▲ +12  vs last 30 days
 *
 * Whether "up" is good depends on the metric: more stock value is neutral, more out-of-stock
 * items is BAD, higher turnover is GOOD. `trend` says which, and the delta is coloured
 * green/red/grey to match. The arrow icon and the +/− sign carry the same meaning, so colour
 * is never the only signal, and a screen-reader sentence spells it out.
 */
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatPercent } from '../../lib/format';
import { Card } from './Card';
import { Skeleton } from './Skeleton';

export type TrendIntent = 'up-is-good' | 'down-is-good' | 'neutral';

/** Colour family of the icon tile and accent strip (matches the stock-status colours). */
export type KpiTone = 'primary' | 'healthy' | 'low' | 'out' | 'over';

const TONES: Record<KpiTone, { tile: string; strip: string }> = {
  primary: { tile: 'bg-primary-50 text-primary ring-primary-600/10', strip: 'bg-primary' },
  healthy: { tile: 'bg-green-50 text-green-700 ring-green-600/15', strip: 'bg-green-600' },
  low: { tile: 'bg-amber-50 text-amber-700 ring-amber-600/15', strip: 'bg-amber-500' },
  out: { tile: 'bg-red-50 text-red-700 ring-red-600/15', strip: 'bg-red-600' },
  over: { tile: 'bg-purple-50 text-purple-700 ring-purple-600/15', strip: 'bg-purple-600' },
};

interface KpiCardProps {
  label: string;
  /** Already formatted, e.g. "₹1.56 Cr". */
  value: string;
  icon?: LucideIcon;
  /** Raw change and % change vs the previous period. */
  change?: { value: number; percent: number | null };
  /** How to show the absolute change when there's no % (e.g. previous value was 0). */
  formatChange?: (value: number) => string;
  trend?: TrendIntent;
  tone?: KpiTone;
  periodLabel?: string;
  /** Small explanatory line under the value (used when there is no period change). */
  footnote?: string;
  loading?: boolean;
}

function deltaTone(change: number, trend: TrendIntent): string {
  if (change === 0 || trend === 'neutral') return 'text-slate-600';
  const good = trend === 'up-is-good' ? change > 0 : change < 0;
  return good ? 'text-green-700' : 'text-red-700';
}

export function KpiCard({
  label,
  value,
  icon: Icon,
  change,
  formatChange = (v) => String(v),
  trend = 'neutral',
  tone = 'primary',
  periodLabel = 'vs last 30 days',
  footnote,
  loading = false,
}: KpiCardProps) {
  if (loading) {
    return (
      <Card className="p-5" aria-busy="true">
        <span className="sr-only">Loading {label}</span>
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-4 h-8 w-24" />
        <Skeleton className="mt-3 h-4 w-36" />
      </Card>
    );
  }

  const DeltaIcon = !change || change.value === 0 ? Minus : change.value > 0 ? TrendingUp : TrendingDown;
  const deltaText = !change
    ? null
    : change.value === 0
      ? 'No change'
      : change.percent !== null
        ? formatPercent(change.percent, true)
        : formatChange(change.value);
  const direction = !change || change.value === 0 ? 'unchanged' : change.value > 0 ? 'up' : 'down';

  return (
    <Card className="relative flex flex-col overflow-hidden p-5 transition-shadow hover:shadow-md">
      <span className={cn('absolute inset-x-0 top-0 h-1', TONES[tone].strip)} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        {/* A label, not a heading: headings here would skip a level after the page's h1. */}
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        {Icon && (
          <span className={cn('rounded-lg p-2 ring-1 ring-inset', TONES[tone].tile)}>
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-1 text-[28px] font-semibold leading-9 tracking-tight tabular-nums text-slate-900">{value}</p>
      {change && deltaText && (
        <p className="mt-2 flex items-center gap-1.5 text-sm">
          <span className={cn('inline-flex items-center gap-1 font-medium tabular-nums', deltaTone(change.value, trend))}>
            <DeltaIcon className="h-4 w-4" aria-hidden="true" />
            <span aria-hidden="true">{deltaText}</span>
          </span>
          <span className="text-slate-500" aria-hidden="true">
            {periodLabel}
          </span>
          <span className="sr-only">
            {label} is {direction}
            {direction !== 'unchanged' ? ` ${deltaText}` : ''} {periodLabel}
          </span>
        </p>
      )}
      {footnote && <p className="mt-2 text-sm text-slate-500">{footnote}</p>}
    </Card>
  );
}
