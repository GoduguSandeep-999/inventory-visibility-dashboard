/**
 * pages/DashboardPage.tsx
 * The overview: six KPI cards (each with change vs the last 30 days), the 90-day stock value
 * trend, the top 5 at-risk items, stock health by category and stock by location.
 * Everything follows the location chosen in the top bar.
 *
 * Layout on a 12-column grid:
 *   KPI cards ......................... 1 / 2 / 3 / 6 per row as the screen widens
 *   [ Stock value trend (8 cols) ][ At-risk list (4) ]
 *   [ Health by category (6)     ][ Stock by location (6) ]
 */
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Boxes, IndianRupee, Layers, RefreshCw, Repeat, XCircle } from 'lucide-react';
import { dashboardKeys, useDashboardKpis, useDashboardTrends } from '../api/dashboard';
import { CategoryHealthChart } from '../components/charts/CategoryHealthChart';
import { LocationStockChart } from '../components/charts/LocationStockChart';
import { StockValueTrendChart } from '../components/charts/StockValueTrendChart';
import { AtRiskList } from '../components/dashboard/AtRiskList';
import { Button } from '../components/ui/Button';
import { ChartCard } from '../components/ui/ChartCard';
import { ErrorState } from '../components/ui/EmptyState';
import { KpiCard, type KpiTone, type TrendIntent } from '../components/ui/KpiCard';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import {
  formatCurrencyCompact,
  formatDecimal,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  formatSignedNumber,
} from '../lib/format';
import type { DashboardKpis, DashboardTrends, KpiValue } from '../lib/types';
import { useLocationScope } from '../state/LocationScope';

interface KpiDefinition {
  key: keyof DashboardKpis['kpis'];
  label: string;
  icon: typeof Boxes;
  trend: TrendIntent;
  tone: KpiTone;
  format: (value: number) => string;
  /** Counts read better as "+12" than "+600%", so they show the absolute change. */
  showAbsoluteChange?: boolean;
  formatChange: (value: number) => string;
}

const signedCurrency = (v: number) => `${v > 0 ? '+' : ''}${formatCurrencyCompact(v)}`;

const KPIS: KpiDefinition[] = [
  { key: 'totalSkus', tone: 'primary', label: 'SKUs in stock', icon: Boxes, trend: 'up-is-good', format: formatNumber, showAbsoluteChange: true, formatChange: formatSignedNumber },
  { key: 'totalStockValue', tone: 'primary', label: 'Total stock value', icon: IndianRupee, trend: 'neutral', format: formatCurrencyCompact, formatChange: signedCurrency },
  { key: 'lowStockItems', tone: 'low', label: 'Low-stock items', icon: AlertTriangle, trend: 'down-is-good', format: formatNumber, showAbsoluteChange: true, formatChange: formatSignedNumber },
  { key: 'outOfStockItems', tone: 'out', label: 'Out-of-stock items', icon: XCircle, trend: 'down-is-good', format: formatNumber, showAbsoluteChange: true, formatChange: formatSignedNumber },
  { key: 'overstockItems', tone: 'over', label: 'Overstock items', icon: Layers, trend: 'down-is-good', format: formatNumber, showAbsoluteChange: true, formatChange: formatSignedNumber },
  { key: 'inventoryTurnover', tone: 'healthy', label: 'Inventory turnover', icon: Repeat, trend: 'up-is-good', format: (v) => `${formatDecimal(v)}× / yr`, formatChange: (v) => formatSignedNumber(Math.round(v * 10) / 10) },
];

function errorMessage(error: unknown): string | null {
  return error instanceof Error ? error.message : error ? 'Could not load data.' : null;
}

/** Plain-English summary of the trend, read by screen readers. */
function trendSummary(trends: DashboardTrends | undefined): string | undefined {
  const points = trends?.stockValueTrend;
  if (!points || points.length < 2) return undefined;
  const first = points[0].value;
  const last = points[points.length - 1].value;
  const change = first === 0 ? 0 : ((last - first) / first) * 100;
  return `Stock value moved from ${formatCurrencyCompact(first)} to ${formatCurrencyCompact(last)} over ${points.length} days (${formatPercent(change, true)}).`;
}

export function DashboardPage() {
  const { locationId, currentLocation } = useLocationScope();
  const queryClient = useQueryClient();
  const kpis = useDashboardKpis(locationId);
  const trends = useDashboardTrends(locationId);
  // Both bottom charts share a height that grows with the number of locations (one bar each).
  const chartHeight = Math.max(300, 90 + 22 * (trends.data?.stockByLocation.length ?? 0));
  const refreshing = kpis.isFetching || trends.isFetching;

  const scopeLabel = currentLocation?.name ?? 'All locations';
  const kpiValue = (key: keyof DashboardKpis['kpis']): KpiValue | undefined => kpis.data?.kpis[key];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          <>
            {scopeLabel}
            {kpis.data && <> · updated {formatRelativeTime(kpis.data.asOf)}</>}
          </>
        }
        actions={
          <Button
            variant="secondary"
            icon={RefreshCw}
            loading={refreshing && !kpis.isPending}
            onClick={() => void queryClient.invalidateQueries({ queryKey: dashboardKeys.all })}
          >
            Refresh
          </Button>
        }
      />

      {/* KPI cards */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {kpis.isError ? (
          <Card className="sm:col-span-2 lg:col-span-3 2xl:col-span-6">
            <ErrorState message={errorMessage(kpis.error) ?? undefined} onRetry={() => void kpis.refetch()} compact />
          </Card>
        ) : (
          KPIS.map((def) => {
            const value = kpiValue(def.key);
            return (
              <KpiCard
                key={def.key}
                loading={kpis.isPending}
                label={def.label}
                icon={def.icon}
                value={value ? def.format(value.value) : '—'}
                change={value ? { value: value.change, percent: def.showAbsoluteChange ? null : value.changePercent } : undefined}
                formatChange={def.formatChange}
                trend={def.trend}
                tone={def.tone}
              />
            );
          })
        )}
      </section>

      <div className="mt-6 grid grid-cols-12 gap-6">
        <ChartCard
          className="col-span-12 xl:col-span-8"
          title="Stock value trend"
          description={`Closing stock value at cost, last 90 days · ${scopeLabel}`}
          loading={trends.isPending}
          error={errorMessage(trends.error)}
          onRetry={() => void trends.refetch()}
          isEmpty={trends.data?.stockValueTrend.length === 0}
          height={300}
        >
          <p className="sr-only">{trendSummary(trends.data)}</p>
          {trends.data && <StockValueTrendChart data={trends.data.stockValueTrend} />}
        </ChartCard>

        <AtRiskList
          className="col-span-12 xl:col-span-4"
          items={kpis.data?.topAtRisk}
          loading={kpis.isPending}
          error={errorMessage(kpis.error)}
          onRetry={() => void kpis.refetch()}
        />

        <ChartCard
          className="col-span-12 lg:col-span-6"
          title="Stock health by category"
          description="Number of items in each status"
          loading={trends.isPending}
          error={errorMessage(trends.error)}
          onRetry={() => void trends.refetch()}
          isEmpty={trends.data?.healthByCategory.length === 0}
          height={chartHeight}
        >
          {trends.data && <CategoryHealthChart data={trends.data.healthByCategory} />}
        </ChartCard>

        <ChartCard
          className="col-span-12 lg:col-span-6"
          title="Stock by location"
          description="Current stock value at cost"
          loading={trends.isPending}
          error={errorMessage(trends.error)}
          onRetry={() => void trends.refetch()}
          isEmpty={trends.data?.stockByLocation.length === 0}
          height={chartHeight}
        >
          {trends.data && <LocationStockChart data={trends.data.stockByLocation} />}
        </ChartCard>
      </div>
    </>
  );
}
