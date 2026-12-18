/**
 * pages/ProductPage.tsx
 * Everything about one product:
 *   - headline numbers: available stock, days of cover, suggested reorder quantity, stock value
 *     (with a short "how is this calculated?" explanation)
 *   - stock at each location (respecting the location switcher / Manager scope)
 *   - closing stock level and daily stock in/out over the last 30/60/90 days
 *   - the 25 most recent movements
 */
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, CalendarClock, ClipboardList, IndianRupee, PackageCheck, PackageX, ShoppingCart, SlidersHorizontal, TrendingUp, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useBackorders } from '../api/backorders';
import { useApplyForecast, useProductForecast, type LocationForecast } from '../api/forecast';
import { useProduct, useProductMovements, type Period } from '../api/products';
import { useCurrentUser } from '../auth/AuthContext';
import { ForecastChart } from '../components/charts/ForecastChart';
import { Button } from '../components/ui/Button';
import { PeriodPicker, periodLabel } from '../components/ui/PeriodPicker';
import { useToast } from '../components/ui/Toast';
import { canAct, errorText } from './reports/shared';
import { DailyMovementChart, StockLevelChart } from '../components/charts/MovementCharts';
import { Card } from '../components/ui/Card';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type Column } from '../components/ui/DataTable';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { KpiCard } from '../components/ui/KpiCard';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ApiError } from '../lib/api';
import { formatCurrency, formatDateTime, formatDaysOfCover, formatDecimal, formatNumber, formatSignedNumber } from '../lib/format';
import type { InventoryRow, MovementType, RecentMovement } from '../lib/types';
import { useLocationScope } from '../state/LocationScope';

const MOVEMENT_META: Record<MovementType, { label: string; icon: LucideIcon }> = {
  Inbound: { label: 'Delivery', icon: ArrowDownToLine },
  Outbound: { label: 'Sale', icon: ArrowUpFromLine },
  Transfer: { label: 'Transfer', icon: ArrowLeftRight },
  Adjustment: { label: 'Adjustment', icon: SlidersHorizontal },
};

const num = (value: number) => <span className="tabular-nums">{formatNumber(value)}</span>;

const LOCATION_COLUMNS: Column<InventoryRow>[] = [
  {
    id: 'location',
    header: 'Location',
    cell: (r) => (
      <div>
        <p className="whitespace-nowrap font-medium text-slate-900">{r.locationName}</p>
        <p className="text-xs text-slate-500">{r.locationType}</p>
      </div>
    ),
  },
  { id: 'onHand', header: 'On hand', align: 'right', cell: (r) => num(r.quantityOnHand) },
  { id: 'reserved', header: 'Reserved', align: 'right', hideBelow: 'xl', cell: (r) => num(r.quantityReserved) },
  { id: 'available', header: 'Available', align: 'right', cell: (r) => num(r.available) },
  { id: 'reorder', header: 'Reorder pt', align: 'right', hideBelow: 'lg', cell: (r) => num(r.reorderPoint) },
  { id: 'max', header: 'Max', align: 'right', hideBelow: 'xl', cell: (r) => num(r.maxStock) },
  { id: 'sales', header: 'Avg sales/day', align: 'right', hideBelow: 'xl', cell: (r) => <span className="tabular-nums">{formatDecimal(r.avgDailyOutbound)}</span> },
  { id: 'cover', header: 'Days of cover', align: 'right', hideBelow: 'sm', cell: (r) => <span className="whitespace-nowrap tabular-nums">{formatDaysOfCover(r.daysOfCover)}</span> },
  { id: 'suggest', header: 'Suggested order', align: 'right', hideBelow: 'sm', cell: (r) => (r.suggestedReorderQty > 0 ? num(r.suggestedReorderQty) : <span className="text-slate-400">—</span>) },
  { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
];

const MOVEMENT_COLUMNS: Column<RecentMovement>[] = [
  { id: 'when', header: 'Date', cell: (m) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(m.timestamp)}</span> },
  {
    id: 'type',
    header: 'Type',
    cell: (m) => {
      const { label, icon: Icon } = MOVEMENT_META[m.type];
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
          {label}
        </span>
      );
    },
  },
  { id: 'location', header: 'Location', hideBelow: 'md', cell: (m) => <span className="whitespace-nowrap">{m.locationName}</span> },
  {
    id: 'qty',
    header: 'Quantity',
    align: 'right',
    cell: (m) => <span className="font-medium tabular-nums text-slate-900">{formatSignedNumber(m.quantity)}</span>,
  },
  { id: 'ref', header: 'Reference', hideBelow: 'sm', cell: (m) => <span className="font-mono text-xs text-slate-600">{m.reference}</span> },
];

const RANGE_PRESETS = [30, 60, 90] as const;
/** The product charts can look back over the 90 days of movement history the server keeps. */
const MOVEMENT_HISTORY_DAYS = 90;

/** Suggested stock levels from the demand forecast, per location, with Apply (Phase 2). */
function ForecastLevels({ rows, loading }: { rows: LocationForecast[]; loading: boolean }) {
  const user = useCurrentUser();
  const mayApply = canAct(user.role);
  const apply = useApplyForecast();
  const toast = useToast();
  const onApply = (row: LocationForecast) =>
    apply.mutate(row.inventoryItemId, {
      onSuccess: (r) =>
        toast.success(
          `${row.locationName}: reorder point ${formatNumber(r.before.reorderPoint)} → ${formatNumber(r.after.reorderPoint)}, max stock ${formatNumber(r.before.maxStock)} → ${formatNumber(r.after.maxStock)}`,
        ),
      onError: (error) => toast.error(errorText(error, 'Could not apply the forecast levels.')),
    });

  const levels = (current: number, suggested: number | undefined) =>
    suggested === undefined ? (
      <span className="tabular-nums">{formatNumber(current)}</span>
    ) : (
      <span className="whitespace-nowrap tabular-nums">
        {formatNumber(current)}
        {suggested !== current && (
          <>
            <span aria-hidden="true" className="px-1 text-slate-400">→</span>
            <span className="sr-only"> suggested </span>
            <strong className="font-semibold text-slate-900">{formatNumber(suggested)}</strong>
          </>
        )}
      </span>
    );

  const columns: Column<LocationForecast>[] = [
    {
      id: 'location',
      header: 'Location',
      cell: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.locationName}</p>
          <p className="text-xs text-slate-500">
            {r.locationType} · lead time {r.leadTimeDays} days
          </p>
        </div>
      ),
    },
    { id: 'demand', header: 'Sells / day', align: 'right', hideBelow: 'sm', cell: (r) => <span className="tabular-nums">{formatDecimal(r.avgDailyDemand)}</span> },
    { id: 'next', header: 'Next 28 days', align: 'right', hideBelow: 'md', cell: (r) => <span className="tabular-nums">{formatNumber(r.forecastUnits)}</span> },
    { id: 'rop', header: 'Reorder point', align: 'right', cell: (r) => levels(r.current.reorderPoint, r.suggested?.reorderPoint) },
    { id: 'max', header: 'Max stock', align: 'right', cell: (r) => levels(r.current.maxStock, r.suggested?.maxStock) },
    ...(mayApply
      ? [
          {
            id: 'apply',
            header: 'Action',
            align: 'right' as const,
            cell: (r: LocationForecast) => {
              const same = !r.suggested || (r.suggested.reorderPoint === r.current.reorderPoint && r.suggested.maxStock === r.current.maxStock);
              return (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={same || apply.isPending}
                  loading={apply.isPending && apply.variables === r.inventoryItemId}
                  onClick={() => onApply(r)}
                  aria-label={`Apply suggested levels at ${r.locationName}`}
                  title={!r.suggested ? 'No sales to forecast from' : same ? 'Already at the suggested levels' : undefined}
                >
                  Apply
                </Button>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <DataTable
      caption="Current and suggested stock levels per location"
      columns={columns}
      rows={rows}
      getRowId={(r) => r.inventoryItemId}
      loading={loading}
      skeletonRows={4}
      empty={<EmptyState title="Nothing to forecast" description="This product isn’t stocked in your view." compact />}
    />
  );
}

function WaitingBackorders({ productId, locationId }: { productId: number; locationId?: number }) {
  const query = useBackorders({ productId, locationId, status: 'Open', pageSize: 1 });
  const s = query.data?.summary;
  if (!s || s.open === 0) return null;
  return (
    <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <ClipboardList className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
      <span>
        <strong>
          {formatNumber(s.open)} customer {s.open === 1 ? 'order is' : 'orders are'} waiting
        </strong>{' '}
        for {formatNumber(s.openUnits)} units of this product.
      </span>
      <Link to="/backorders" className="font-medium underline hover:text-amber-950">
        See backorders
      </Link>
    </p>
  );
}

export function ProductPage() {
  const productId = Number(useParams().productId);
  const { locationId, currentLocation } = useLocationScope();
  const [period, setPeriod] = useState<Period>(90);
  const product = useProduct(productId, locationId);
  const movements = useProductMovements(productId, locationId, period);
  const forecast = useProductForecast(productId, locationId);

  const back = { to: '/inventory', label: 'Back to inventory' };

  if (product.isError) {
    const notFound = product.error instanceof ApiError && product.error.status === 404;
    return (
      <>
        <PageHeader title={notFound ? 'Product not found' : 'Product'} back={back} />
        <Card>
          {notFound ? (
            <EmptyState
              icon={PackageX}
              title="We couldn’t find this product"
              description={
                currentLocation
                  ? `It may not be stocked at ${currentLocation.name}. Try “All locations” in the location switcher.`
                  : 'It may have been removed, or the link is wrong.'
              }
            />
          ) : (
            <ErrorState message={product.error.message} onRetry={() => void product.refetch()} />
          )}
        </Card>
      </>
    );
  }

  const data = product.data;
  const totals = data?.totals;
  const firstRow = data?.locations[0];

  return (
    <>
      {data ? (
        <PageHeader
          title={data.product.name}
          back={back}
          description={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono text-sm">{data.product.sku}</span>
              <span aria-hidden="true">·</span>
              <span>{data.product.category}</span>
              <span aria-hidden="true">·</span>
              <span>Supplier: {data.product.supplier}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Cost {formatCurrency(data.product.unitCost)} / Price {formatCurrency(data.product.unitPrice)}
              </span>
            </span>
          }
        />
      ) : (
        <div className="mb-6 space-y-2" aria-busy="true">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      )}

      {currentLocation && (
        <p className="mb-4 rounded-lg border border-primary-100 bg-primary-50 px-3 py-2 text-sm text-primary-900">
          Showing stock at <strong>{currentLocation.name}</strong> only.
        </p>
      )}

      <WaitingBackorders productId={productId} locationId={locationId} />

      <section aria-label="Key numbers" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          loading={!totals}
          label="Available to sell"
          icon={PackageCheck}
          value={totals ? formatNumber(totals.available) : '—'}
          footnote={totals ? `${formatNumber(totals.quantityOnHand)} on hand · ${formatNumber(totals.quantityReserved)} reserved` : undefined}
        />
        <KpiCard
          loading={!totals}
          label="Days of cover"
          icon={CalendarClock}
          value={totals ? formatDaysOfCover(totals.daysOfCover) : '—'}
          footnote={totals ? `Selling ${formatDecimal(totals.avgDailyOutbound)} units/day (30-day avg)` : undefined}
        />
        <KpiCard
          loading={!totals}
          label="Suggested reorder"
          icon={ShoppingCart}
          value={totals ? `${formatNumber(totals.suggestedReorderQty)} units` : '—'}
          footnote={totals ? (totals.suggestedReorderQty > 0 ? 'For locations at or below reorder point' : 'No location needs a reorder') : undefined}
        />
        <KpiCard
          loading={!totals}
          label="Stock value"
          icon={IndianRupee}
          value={totals ? formatCurrency(totals.stockValue) : '—'}
          footnote="On-hand units × unit cost"
        />
      </section>

      <details className="group mt-4 rounded-card border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-card">
        <summary className="cursor-pointer select-none font-medium text-slate-900">How are these numbers calculated?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <strong>Available</strong> = on hand − reserved (units promised to open orders can’t be sold again).
          </li>
          <li>
            <strong>Days of cover</strong> = available ÷ average units sold per day over the last 30 days.
            “No recent sales” means nothing sold, so stock would last indefinitely.
          </li>
          <li>
            <strong>Suggested reorder</strong>: for each location at or below its reorder point, order enough to refill
            to its maximum stock, rounded down to packs of 5.
          </li>
        </ul>
      </details>

      <h2 className="mb-3 mt-8 text-section text-slate-900">Stock by location</h2>
      <DataTable
        caption="Stock of this product at each location"
        columns={LOCATION_COLUMNS}
        rows={data?.locations ?? []}
        getRowId={(r) => r.id}
        loading={product.isPending}
        skeletonRows={6}
        empty={<EmptyState title="Not stocked" description="This product isn’t stocked at any location in your view." compact />}
      />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-section text-slate-900">Movement history</h2>
        <PeriodPicker label="Time range" value={period} presets={RANGE_PRESETS} maxLookbackDays={MOVEMENT_HISTORY_DAYS} onChange={setPeriod} />
      </div>
      <div className="mt-3 grid grid-cols-1 gap-6">
        <ChartCard
          title="Closing stock level"
          description={`Units on hand at the end of each day, ${periodLabel(period)}`}
          loading={movements.isPending}
          error={movements.error ? movements.error.message : null}
          onRetry={() => void movements.refetch()}
          height={220}
        >
          {movements.data && (
            <StockLevelChart
              data={movements.data.daily}
              reorderPoint={data && data.locations.length === 1 && firstRow ? firstRow.reorderPoint : undefined}
            />
          )}
        </ChartCard>
        <ChartCard
          title="Daily stock in and out"
          description="Units received and units sold or transferred out, per day"
          loading={movements.isPending}
          error={movements.error ? movements.error.message : null}
          onRetry={() => void movements.refetch()}
          height={240}
        >
          {movements.data && <DailyMovementChart data={movements.data.daily} />}
        </ChartCard>
      </div>

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-section text-slate-900">Demand forecast</h2>
        {forecast.data && <p className="text-sm text-slate-600">{forecast.data.method}</p>}
      </div>
      <div className="mt-3 grid grid-cols-1 gap-6">
        <ChartCard
          title="Units sold and forecast"
          description={
            forecast.data
              ? `About ${formatNumber(forecast.data.totalForecastUnits)} units expected in the next ${forecast.data.horizonDays} days`
              : 'Next 28 days, from the last 90 days of sales'
          }
          loading={forecast.isPending}
          error={forecast.error ? forecast.error.message : null}
          onRetry={() => void forecast.refetch()}
          height={240}
        >
          {forecast.data && <ForecastChart data={forecast.data.series} />}
        </ChartCard>
        <div>
          <h3 className="mb-2 flex items-center gap-2 font-semibold text-slate-900">
            <TrendingUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Suggested stock levels
          </h3>
          <p className="mb-3 text-sm text-slate-600">
            Reorder point = demand during the supplier lead time + safety stock for a 95% service level. Max stock = reorder point + 14 days of
            demand. Nothing changes until you press Apply.
          </p>
          <ForecastLevels rows={forecast.data?.locations ?? []} loading={forecast.isPending} />
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-section text-slate-900">Recent movements</h2>
      <DataTable
        caption="Most recent stock movements for this product"
        columns={MOVEMENT_COLUMNS}
        rows={movements.data?.recent ?? []}
        getRowId={(m) => m.id}
        loading={movements.isPending}
        skeletonRows={8}
        error={movements.isError ? <ErrorState message={movements.error.message} onRetry={() => void movements.refetch()} compact /> : undefined}
        empty={<EmptyState title="No movements yet" description="Nothing has moved in the selected period." compact />}
      />
    </>
  );
}
