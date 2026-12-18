/**
 * pages/DashboardPage.tsx
 * Home: the first screen after sign-in (the logo links here). Everything follows the location
 * and region chosen in the top bar. Top to bottom:
 *   1. Greeting, today's date, the current scope and data freshness, plus Refresh.
 *   2. Seven KPI cards (each with change vs the last 30 days), incl. the Stockout rate (Phase 2).
 *   3. "Needs action today": suggested transfers, reorders to place, high-severity alerts.
 *   4. [ Stock value trend, 30/60/90 days or a custom range (8 cols) ][ Top 5 at-risk items (4) ]
 *   5. [ Stock health by category (6)             ][ Stock by location, top 10 (6) ]
 *   6. [ Stock ageing / days of cover (7)          ][ Regions (5) ]
 * One column on phones, two on tablets, the 12-column layout above on wide screens.
 * Charts are clickable: a location bar opens that location's inventory; a category segment
 * opens the Inventory explorer filtered to that category and status.
 */
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Boxes, Clock, IndianRupee, Layers, PackageX, RefreshCw, Repeat, XCircle } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAgingReport } from '../api/analytics';
import type { Period } from '../api/products';
import { useDataFreshness } from '../api/status';
import { useCurrentUser } from '../auth/AuthContext';
import { CategoryHealthChart, categoryChartHeight } from '../components/charts/CategoryHealthChart';
import { LocationStockChart, locationChartHeight } from '../components/charts/LocationStockChart';
import { StockAgingChart } from '../components/charts/StockAgingChart';
import { averageValue, StockValueTrendChart } from '../components/charts/StockValueTrendChart';
import { AtRiskList } from '../components/dashboard/AtRiskList';
import { NeedsActionPanel } from '../components/dashboard/NeedsActionPanel';
import { RegionSummaryCard } from '../components/dashboard/RegionSummaryCard';
import {
  errorMessage,
  TREND_RANGES,
  useHomeKpis,
  useHomeTrends,
  type TrendRange,
} from '../components/dashboard/useHomeData';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ChartCard } from '../components/ui/ChartCard';
import { ErrorState } from '../components/ui/EmptyState';
import { KpiCard, type KpiTone, type TrendIntent } from '../components/ui/KpiCard';
import { PeriodPicker, periodLabel, validateRange } from '../components/ui/PeriodPicker';
import { usePageTitle } from '../hooks/usePageTitle';
import { usePersistentState } from '../hooks/usePersistentState';
import { cn } from '../lib/cn';
import {
  formatCurrencyCompact,
  formatDecimal,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  formatSignedNumber,
} from '../lib/format';
import type { DashboardKpis, DailyStockPoint, KpiValue } from '../lib/types';

/** How far back a custom trend range may start (the server allows 180 days). */
const MAX_TREND_LOOKBACK_DAYS = 180;
import { scopeLabel, useLocationScope } from '../state/LocationScope';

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
  { key: 'stockoutRate', tone: 'out', label: 'Stockout rate', icon: PackageX, trend: 'down-is-good', format: (v) => `${formatDecimal(v)}%`, showAbsoluteChange: true, formatChange: (v) => `${formatSignedNumber(Math.round(v * 10) / 10)} pts` },
];

const LOCATION_TOP_N = 10;

function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function trendChange(points: DailyStockPoint[] | undefined): { first: number; last: number; percent: number } | null {
  if (!points || points.length < 2) return null;
  const first = points[0].value;
  const last = points[points.length - 1].value;
  return { first, last, percent: first === 0 ? 0 : ((last - first) / first) * 100 };
}

/** Plain-English summary of the trend, read by screen readers. */
function trendSummary(points: DailyStockPoint[] | undefined): string | undefined {
  const change = trendChange(points);
  if (!change || !points) return undefined;
  return `Stock value moved from ${formatCurrencyCompact(change.first)} to ${formatCurrencyCompact(change.last)} over ${points.length} days (${formatPercent(change.percent, true)}); the average was ${formatCurrencyCompact(averageValue(points))}.`;
}

function FreshnessNote() {
  const { data } = useDataFreshness();
  if (!data?.lastUpdatedAt) return null;
  return (
    <span className={cn('inline-flex items-center gap-1', data.stale && 'font-medium text-amber-800')}>
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      Data updated {formatRelativeTime(data.lastUpdatedAt)}
      {data.stale && ' (may be out of date)'}
    </span>
  );
}

export function DashboardPage() {
  usePageTitle('Home');
  const user = useCurrentUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { locationId, region, currentLocation, setLocationId, isLocked } = useLocationScope();
  const scope = { locationId, region };
  const [storedPeriod, setPeriod] = usePersistentState<Period>('ivd.home.trendPeriod', 90);
  // A remembered custom range can go out of bounds as days pass: fall back to 90 days then.
  const range: Period =
    typeof storedPeriod === 'number'
      ? TREND_RANGES.includes(storedPeriod as TrendRange)
        ? storedPeriod
        : 90
      : storedPeriod && !validateRange(storedPeriod.from, storedPeriod.to, MAX_TREND_LOOKBACK_DAYS)
        ? storedPeriod
        : 90;
  const [showAllLocations, setShowAllLocations] = useState(false);

  const kpis = useHomeKpis(scope);
  const trends = useHomeTrends(scope, range);
  const aging = useAgingReport(scope);
  const refreshing = kpis.isFetching || trends.isFetching;

  const scopeText = scopeLabel(currentLocation, region);
  const firstName = user.name.split(' ')[0];
  const now = new Date();
  const today = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const kpiValue = (key: keyof DashboardKpis['kpis']): KpiValue | undefined => kpis.data?.kpis[key];

  const trendPoints = trends.data?.stockValueTrend;
  const change = trendChange(trendPoints);
  const locationsData = trends.data?.stockByLocation ?? [];
  const visibleLocations = showAllLocations ? locationsData.length : Math.min(LOCATION_TOP_N, locationsData.length);
  const categories = trends.data?.healthByCategory ?? [];
  const bottomHeight = Math.max(locationChartHeight(visibleLocations), categoryChartHeight(categories.length));

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['transfers'] });
    void queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['status'] });
  };

  return (
    <>
      {/* 1. Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{today}</p>
          <h1 className="text-page-title text-slate-900">
            {greeting(now)}, {firstName}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
            <span>
              <span className="sr-only">Showing: </span>
              <span className="font-medium text-slate-800">{scopeText}</span>
            </span>
            <FreshnessNote />
          </p>
        </div>
        <Button variant="secondary" icon={RefreshCw} loading={refreshing && !kpis.isPending} onClick={refresh} className="self-start sm:self-auto">
          Refresh
        </Button>
      </div>

      {/* 2. KPI cards */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        {kpis.isError ? (
          <Card className="sm:col-span-2 lg:col-span-4 2xl:col-span-7">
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

      {/* 3. Needs action today */}
      <NeedsActionPanel className="mt-8" />

      {/* 4-6. Charts */}
      <div className="mt-8 grid grid-cols-12 gap-6">
        <ChartCard
          className="col-span-12 xl:col-span-8"
          title="Stock value trend"
          description={
            change
              ? `At cost, ${periodLabel(range)} · ${formatCurrencyCompact(change.last)} ${typeof range === 'number' ? 'now' : 'at the end'}, ${formatPercent(change.percent, true)} over the period`
              : `At cost, ${periodLabel(range)}`
          }
          actions={
            <PeriodPicker
              label="Trend range"
              value={range}
              presets={TREND_RANGES}
              maxLookbackDays={MAX_TREND_LOOKBACK_DAYS}
              onChange={setPeriod}
            />
          }
          loading={trends.isPending}
          error={errorMessage(trends.error)}
          onRetry={() => void trends.refetch()}
          isEmpty={trendPoints?.length === 0}
          height={300}
        >
          <div className="h-full" role="figure" aria-label={`Stock value trend, ${periodLabel(range)}`}>
            <p className="sr-only">{trendSummary(trendPoints)}</p>
            {trendPoints && <StockValueTrendChart data={trendPoints} />}
          </div>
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
          description="Share of items in each status · click a colour to see those items"
          loading={trends.isPending}
          error={errorMessage(trends.error)}
          onRetry={() => void trends.refetch()}
          isEmpty={categories.length === 0}
          height={bottomHeight}
        >
          <div className="h-full" role="figure" aria-label="Stock health by category">
            <CategoryHealthChart
              data={categories}
              onSelect={(category, status) =>
                navigate(`/inventory?${new URLSearchParams({ category, status }).toString()}`)
              }
            />
          </div>
        </ChartCard>

        <ChartCard
          className="col-span-12 lg:col-span-6"
          title="Stock by location"
          description={
            isLocked
              ? 'Current stock value at cost'
              : `Current stock value at cost · ${showAllLocations || locationsData.length <= LOCATION_TOP_N ? 'all locations' : `top ${LOCATION_TOP_N}`} · click a bar to open it`
          }
          actions={
            locationsData.length > LOCATION_TOP_N && (
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={showAllLocations}
                onClick={() => setShowAllLocations((v) => !v)}
              >
                {showAllLocations ? `Show top ${LOCATION_TOP_N}` : `Show all ${locationsData.length}`}
              </Button>
            )
          }
          loading={trends.isPending}
          error={errorMessage(trends.error)}
          onRetry={() => void trends.refetch()}
          isEmpty={locationsData.length === 0}
          height={bottomHeight}
        >
          <div className="h-full" role="figure" aria-label="Stock value by location">
            <LocationStockChart
              data={locationsData}
              limit={showAllLocations ? undefined : LOCATION_TOP_N}
              onSelect={(row) => {
                // The Inventory explorer reads the location from the global switcher.
                setLocationId(row.locationId);
                navigate(`/inventory?locationId=${row.locationId}`);
              }}
            />
          </div>
        </ChartCard>

        <ChartCard
          className="col-span-12 lg:col-span-7"
          title="Stock ageing"
          description="Stock value by days of cover (how long it lasts at the current sales rate)"
          loading={aging.isPending}
          error={errorMessage(aging.error)}
          onRetry={() => void aging.refetch()}
          isEmpty={aging.data?.buckets.length === 0}
          height={340}
        >
          <div className="h-full" role="figure" aria-label="Stock ageing by days of cover">
            {aging.data && <StockAgingChart report={aging.data} />}
          </div>
        </ChartCard>

        <RegionSummaryCard className="col-span-12 lg:col-span-5" />
      </div>
    </>
  );
}
