/**
 * components/layout/ScopeControls.tsx
 * Small controls that sit next to the location switcher:
 *   - RegionSwitcher: narrow every page to one region (North / South / East / West / Central).
 *     Hidden for Store Managers, who are locked to their own store.
 *   - DataFreshness: "Data updated 5 min ago" from GET /status/freshness. Turns amber with a
 *     warning icon when the data is more than a day old (stale). Hidden if the check fails,
 *     so a missing endpoint never clutters the top bar.
 */
import { AlertTriangle, Clock, Globe2 } from 'lucide-react';
import { useId } from 'react';
import { useDataFreshness } from '../../api/status';
import { cn } from '../../lib/cn';
import { formatDateTime, formatRelativeTime } from '../../lib/format';
import { isRegion, REGIONS, useLocationScope } from '../../state/LocationScope';

export function RegionSwitcher({ showLabel = false, className }: { showLabel?: boolean; className?: string }) {
  const { region, setRegion, isLocked } = useLocationScope();
  const selectId = useId();
  if (isLocked) return null;

  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={selectId} className={showLabel ? 'mb-1 block text-sm font-medium text-slate-700' : 'sr-only'}>
        Region
      </label>
      <div className="relative">
        <Globe2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
        <select
          id={selectId}
          value={region ?? ''}
          onChange={(e) => setRegion(isRegion(e.target.value) ? e.target.value : undefined)}
          className="h-9 w-full cursor-pointer rounded-lg border border-slate-300 bg-white pl-9 pr-8 text-sm text-slate-700"
        >
          <option value="">All regions</option>
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function DataFreshness({ className }: { className?: string }) {
  const { data, isError } = useDataFreshness();
  if (isError || !data) return null;

  const when = data.lastUpdatedAt;
  const text = when ? `Data updated ${formatRelativeTime(when)}` : 'No stock updates yet';
  const Icon = data.stale ? AlertTriangle : Clock;

  return (
    <p
      className={cn(
        'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium',
        data.stale ? 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25' : 'text-slate-500',
        className,
      )}
      title={when ? `Last stock movement or import: ${formatDateTime(when)}` : undefined}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {text}
      {data.stale && <span className="sr-only"> (more than a day old, may be out of date)</span>}
    </p>
  );
}
