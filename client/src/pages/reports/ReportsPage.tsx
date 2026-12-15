/**
 * pages/reports/ReportsPage.tsx
 * A one-page stock report for the current scope (location / region from the top bar), laid
 * out to print on A4 or be saved as PDF with the browser's print dialog:
 *   1. Headline KPIs (SKUs, stock value, low / out of stock / overstock, turnover)
 *   2. Top at-risk items
 *   3. Actions: suggested transfers and the purchase-order draft (top suppliers)
 *   4. Stock ageing: days of inventory, cash tied up in slow stock, age buckets, slow movers
 * Each block loads on its own, so one slow or failing endpoint doesn't blank the report.
 * Printing: <PrintStyles/> hides the app frame; `print:` classes hide buttons.
 */
import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useAgingReport } from '../../api/analytics';
import { usePurchaseOrderDraft } from '../../api/purchaseOrders';
import { useTransferSuggestions, type Scope } from '../../api/transfers';
import { useCurrentUser } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiFetch } from '../../lib/api';
import { cn } from '../../lib/cn';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDateTime,
  formatDaysOfCover,
  formatDecimal,
  formatNumber,
} from '../../lib/format';
import type { DashboardKpis } from '../../lib/types';
import { PrintStyles } from './PrintStyles';
import { errorText, ScopeTag, StatTile, usePageScope } from './shared';

/** KPIs for location AND region (the shared dashboard hook only takes a location). */
function useReportKpis(scope: Scope) {
  return useQuery({
    queryKey: ['dashboard', 'kpis', 'report', scope.locationId ?? 'all', scope.region ?? 'all'],
    queryFn: ({ signal }) => apiFetch<DashboardKpis>('/dashboard/kpis', { query: { ...scope }, signal }),
  });
}

interface SectionProps {
  title: string;
  description?: string;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  children: ReactNode;
  className?: string;
}

function Section({ title, description, loading, error, onRetry, children, className }: SectionProps) {
  const id = `report-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  return (
    <section aria-labelledby={id} className={cn('print:break-inside-avoid', className)}>
      <h2 id={id} className="text-section text-slate-900">
        {title}
      </h2>
      {description && <p className="mb-3 text-sm text-slate-600">{description}</p>}
      {loading ? (
        <Card className="space-y-3 p-4" aria-busy="true">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </Card>
      ) : error ? (
        <Card>
          <ErrorState compact message={errorText(error)} onRetry={onRetry} />
        </Card>
      ) : (
        children
      )}
    </section>
  );
}

const th = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600';
const thRight = cn(th, 'text-right');
const td = 'px-3 py-2';
const tdRight = 'px-3 py-2 text-right tabular-nums';

function SimpleTable({ caption, head, children }: { caption: string; head: ReactNode; children: ReactNode }) {
  return (
    <Card className="overflow-hidden print:shadow-none">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-slate-50">
            <tr>{head}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">{children}</tbody>
        </table>
      </div>
    </Card>
  );
}

export function ReportsPage() {
  const user = useCurrentUser();
  const { scope, label } = usePageScope();
  const kpis = useReportKpis(scope);
  const transfers = useTransferSuggestions(scope);
  const po = usePurchaseOrderDraft(scope);
  const aging = useAgingReport(scope);

  const k = kpis.data?.kpis;
  const atRisk = (kpis.data?.topAtRisk ?? []).slice(0, 10);
  const generated = kpis.data?.asOf ?? new Date().toISOString();

  return (
    <div className="print:text-[12px]">
      <PrintStyles />
      <PageHeader
        title="Stock report"
        description={
          <>
            A one-page summary to print or save as PDF. <ScopeTag label={label} />
          </>
        }
        actions={
          <Button icon={Printer} onClick={() => window.print()} className="print:hidden">
            Print / Save as PDF
          </Button>
        }
      />

      <p className="-mt-4 mb-6 text-sm text-slate-500">
        Scope: <span className="font-medium text-slate-700">{label}</span> · Generated {formatDateTime(generated)} by {user.name} ·
        Figures at cost in ₹
      </p>

      <div className="space-y-8 print:space-y-5">
        <section aria-label="Key figures" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6 print:grid-cols-6 print:gap-2">
          {kpis.isError ? (
            <Card className="col-span-full">
              <ErrorState compact message={errorText(kpis.error)} onRetry={() => void kpis.refetch()} />
            </Card>
          ) : (
            <>
              <StatTile label="SKUs tracked" value={formatNumber(k?.totalSkus.value ?? 0)} loading={kpis.isPending} />
              <StatTile label="Stock value" value={formatCurrencyCompact(k?.totalStockValue.value ?? 0)} loading={kpis.isPending} />
              <StatTile label="Low stock" value={formatNumber(k?.lowStockItems.value ?? 0)} tone="text-amber-700" loading={kpis.isPending} />
              <StatTile label="Out of stock" value={formatNumber(k?.outOfStockItems.value ?? 0)} tone="text-red-700" loading={kpis.isPending} />
              <StatTile label="Overstock" value={formatNumber(k?.overstockItems.value ?? 0)} tone="text-purple-700" loading={kpis.isPending} />
              <StatTile
                label="Turnover"
                value={`${formatDecimal(k?.inventoryTurnover.value ?? 0)}× / yr`}
                hint={kpis.data ? `based on the last ${kpis.data.periodDays} days` : undefined}
                loading={kpis.isPending}
              />
            </>
          )}
        </section>

        <Section
          title="Top at-risk items"
          description="Out of stock or closest to running out, most urgent first."
          loading={kpis.isPending}
          error={kpis.isError ? kpis.error : null}
          onRetry={() => void kpis.refetch()}
        >
          {atRisk.length === 0 ? (
            <Card className="p-4 text-sm text-slate-600">No items are at risk in this scope.</Card>
          ) : (
            <SimpleTable
              caption="Top at-risk items"
              head={
                <>
                  <th scope="col" className={th}>Product</th>
                  <th scope="col" className={th}>Location</th>
                  <th scope="col" className={thRight}>Available</th>
                  <th scope="col" className={cn(thRight, 'hidden sm:table-cell print:table-cell')}>Reorder pt</th>
                  <th scope="col" className={cn(thRight, 'hidden md:table-cell print:table-cell')}>Days of cover</th>
                  <th scope="col" className={th}>Status</th>
                </>
              }
            >
              {atRisk.map((r) => (
                <tr key={r.id}>
                  <td className={td}>
                    <Link to={`/products/${r.productId}`} className="font-medium text-slate-900 hover:text-primary hover:underline">
                      {r.productName}
                    </Link>
                    <span className="block font-mono text-xs text-slate-500">{r.sku}</span>
                  </td>
                  <td className={td}>{r.locationName}</td>
                  <td className={tdRight}>{formatNumber(r.available)}</td>
                  <td className={cn(tdRight, 'hidden sm:table-cell print:table-cell')}>{formatNumber(r.reorderPoint)}</td>
                  <td className={cn(tdRight, 'hidden md:table-cell print:table-cell')}>{formatDaysOfCover(r.daysOfCover)}</td>
                  <td className={td}>
                    <StatusBadge status={r.status} />
                  </td>
                </tr>
              ))}
            </SimpleTable>
          )}
        </Section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 print:grid-cols-2 print:gap-4">
          <Section
            title="Suggested transfers"
            description="Surplus that can cover shortages elsewhere."
            loading={transfers.isPending}
            error={transfers.isError ? transfers.error : null}
            onRetry={() => void transfers.refetch()}
          >
            <Card className="p-4 print:shadow-none">
              <dl className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <dt className="text-slate-600">Transfers</dt>
                  <dd className="text-lg font-semibold tabular-nums text-slate-900">{formatNumber(transfers.data?.summary.count ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">Units</dt>
                  <dd className="text-lg font-semibold tabular-nums text-slate-900">{formatNumber(transfers.data?.summary.units ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">Value</dt>
                  <dd className="text-lg font-semibold tabular-nums text-slate-900">
                    {formatCurrencyCompact(transfers.data?.summary.value ?? 0)}
                  </dd>
                </div>
              </dl>
              {(transfers.data?.items.length ?? 0) > 0 && (
                <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm text-slate-700">
                  {transfers.data?.items.slice(0, 3).map((s) => (
                    <li key={s.id}>
                      <span className="font-medium text-slate-900">{formatNumber(s.quantity)} × {s.productName}</span>: {s.fromLocationName} →{' '}
                      {s.toLocationName}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </Section>

          <Section
            title="Purchase-order draft"
            description="To order after transfers, by supplier."
            loading={po.isPending}
            error={po.isError ? po.error : null}
            onRetry={() => void po.refetch()}
          >
            <Card className="p-4 print:shadow-none">
              <dl className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <dt className="text-slate-600">Lines</dt>
                  <dd className="text-lg font-semibold tabular-nums text-slate-900">{formatNumber(po.data?.lineCount ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">Units</dt>
                  <dd className="text-lg font-semibold tabular-nums text-slate-900">{formatNumber(po.data?.totalUnits ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">Value</dt>
                  <dd className="text-lg font-semibold tabular-nums text-slate-900">{formatCurrencyCompact(po.data?.totalValue ?? 0)}</dd>
                </div>
              </dl>
              {(po.data?.suppliers.length ?? 0) > 0 && (
                <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm text-slate-700">
                  {po.data?.suppliers.slice(0, 3).map((s) => (
                    <li key={s.supplier} className="flex justify-between gap-2">
                      <span className="font-medium text-slate-900">{s.supplier}</span>
                      <span className="tabular-nums">{formatCurrency(s.totalValue)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </Section>
        </div>

        <Section
          title="Stock ageing"
          description="How long current stock will last, and cash tied up in slow-moving items (out-of-stock items excluded)."
          loading={aging.isPending}
          error={aging.isError ? aging.error : null}
          onRetry={() => void aging.refetch()}
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] print:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div className="space-y-3">
              <StatTile
                label="Days of inventory"
                value={aging.data?.dio === null || aging.data?.dio === undefined ? '—' : formatDecimal(aging.data.dio)}
                hint="Stock value ÷ average daily cost of sales (30 days)"
              />
              <StatTile
                label="Tied up in slow stock"
                value={formatCurrencyCompact(aging.data?.tiedUpValue ?? 0)}
                hint="Over 90 days of cover, or no sales in 30 days"
                tone="text-purple-700"
              />
            </div>
            <SimpleTable
              caption="Stock by days of cover"
              head={
                <>
                  <th scope="col" className={th}>Days of cover</th>
                  <th scope="col" className={thRight}>Items</th>
                  <th scope="col" className={thRight}>Value</th>
                </>
              }
            >
              {(aging.data?.buckets ?? []).map((b) => (
                <tr key={b.key}>
                  <td className={td}>{b.label}</td>
                  <td className={tdRight}>{formatNumber(b.items)}</td>
                  <td className={tdRight}>{formatCurrency(b.value)}</td>
                </tr>
              ))}
            </SimpleTable>
          </div>
          {(aging.data?.slowMovers.length ?? 0) > 0 && (
            <div className="mt-4">
              <SimpleTable
                caption="Slowest-moving stock by value"
                head={
                  <>
                    <th scope="col" className={th}>Slow mover</th>
                    <th scope="col" className={cn(th, 'hidden sm:table-cell print:table-cell')}>Location</th>
                    <th scope="col" className={thRight}>Value</th>
                    <th scope="col" className={cn(thRight, 'hidden md:table-cell print:table-cell')}>Days of cover</th>
                  </>
                }
              >
                {aging.data?.slowMovers.slice(0, 5).map((m) => (
                  <tr key={`${m.productId}-${m.locationId}`}>
                    <td className={td}>
                      <span className="font-medium text-slate-900">{m.productName}</span>
                      <span className="block font-mono text-xs text-slate-500">{m.sku}</span>
                    </td>
                    <td className={cn(td, 'hidden sm:table-cell print:table-cell')}>{m.locationName}</td>
                    <td className={tdRight}>{formatCurrency(m.value)}</td>
                    <td className={cn(tdRight, 'hidden md:table-cell print:table-cell')}>{formatDaysOfCover(m.daysOfCover)}</td>
                  </tr>
                ))}
              </SimpleTable>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
