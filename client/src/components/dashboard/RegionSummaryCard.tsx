/**
 * components/dashboard/RegionSummaryCard.tsx
 * Stock value per region (North / South / East / West / Central) with a health mini-bar for
 * each: what share of that region's items are Healthy / Low / Out of stock / Overstock.
 * The value bar is scaled to the largest region; the health bar is a 100% split.
 * Planners and Ops Heads can click a region to filter the whole app to it (same as the
 * region switcher in the top bar); clicking the selected region clears the filter.
 */
import { MapPinned } from 'lucide-react';
import { useRegionSummary, type RegionSummary } from '../../api/analytics';
import { cn } from '../../lib/cn';
import { formatCurrency, formatCurrencyCompact, formatNumber, formatPercent } from '../../lib/format';
import type { StockStatus } from '../../lib/types';
import { isRegion, useLocationScope } from '../../state/LocationScope';
import { ChartLegend } from '../charts/chartTheme';
import { Card } from '../ui/Card';
import { EmptyState, ErrorState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';
import { STATUS_META, STATUS_ORDER } from '../ui/StatusBadge';
import { errorMessage } from './useHomeData';

const COUNT_KEY: Record<StockStatus, keyof RegionSummary> = {
  Healthy: 'healthy',
  Low: 'low',
  OutOfStock: 'outOfStock',
  Overstock: 'overstock',
};

function HealthBar({ region }: { region: RegionSummary }) {
  const counts = STATUS_ORDER.map((s) => ({ status: s, count: Number(region[COUNT_KEY[s]]) }));
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  const summary = counts
    .map((c) => `${STATUS_META[c.status].label} ${formatPercent(total ? (c.count / total) * 100 : 0)}`)
    .join(', ');
  return (
    <span className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Stock health: ${summary}`}>
      {total > 0 &&
        counts.map((c) =>
          c.count > 0 ? (
            <span
              key={c.status}
              className="h-full border-r border-white last:border-r-0"
              style={{ width: `${(c.count / total) * 100}%`, backgroundColor: STATUS_META[c.status].chartColor }}
              title={`${STATUS_META[c.status].label}: ${formatNumber(c.count)}`}
            />
          ) : null,
        )}
    </span>
  );
}

export function RegionSummaryCard({ className }: { className?: string }) {
  const { locationId, region: selected, setRegion, isLocked } = useLocationScope();
  const query = useRegionSummary(locationId);
  const regions = query.data?.regions ?? [];
  const max = Math.max(1, ...regions.map((r) => r.value));
  const grand = regions.reduce((sum, r) => sum + r.value, 0);

  return (
    <Card className={cn('flex flex-col p-5', className)}>
      <div className="mb-3">
        <h2 className="text-section text-slate-900">Regions</h2>
        <p className="mt-0.5 text-sm text-slate-600">
          Stock value and health by region{!isLocked && ' · select a region to filter'}
        </p>
      </div>

      {query.isPending ? (
        <ul className="space-y-4" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-2 w-full" />
            </li>
          ))}
        </ul>
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error) ?? undefined} onRetry={() => void query.refetch()} compact />
      ) : regions.length === 0 ? (
        <EmptyState icon={MapPinned} title="No regions" description="There is no stock in the current selection." compact />
      ) : (
        <>
          <ChartLegend items={STATUS_ORDER.map((s) => ({ label: STATUS_META[s].label, color: STATUS_META[s].chartColor }))} />
          <ul className="mt-3 space-y-1">
            {regions.map((r) => {
              const active = selected === r.region;
              const body = (
                <>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-medium text-slate-900">
                      {r.region}
                      <span className="ml-1.5 text-xs font-normal text-slate-500">
                        {r.locations} {r.locations === 1 ? 'location' : 'locations'}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900" title={formatCurrency(r.value)}>
                      {formatCurrencyCompact(r.value)}
                      <span className="ml-1 text-xs font-normal text-slate-500">
                        {formatPercent(grand ? (r.value / grand) * 100 : 0)}
                      </span>
                    </span>
                  </span>
                  <span className="mt-1.5 block h-1.5 w-full rounded-full bg-slate-100" aria-hidden="true">
                    <span className="block h-full rounded-full bg-primary-600" style={{ width: `${(r.value / max) * 100}%` }} />
                  </span>
                  <span className="mt-1.5 block">
                    <HealthBar region={r} />
                  </span>
                </>
              );
              return (
                <li key={r.region}>
                  {isLocked || !isRegion(r.region) ? (
                    <div className="rounded-lg px-2 py-2">{body}</div>
                  ) : (
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRegion(active || !isRegion(r.region) ? undefined : r.region)}
                      className={cn(
                        'block w-full rounded-lg px-2 py-2 text-left transition-colors',
                        active ? 'bg-primary-50 ring-1 ring-inset ring-primary-200' : 'hover:bg-slate-50',
                      )}
                    >
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Card>
  );
}
