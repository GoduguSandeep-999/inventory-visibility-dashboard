/**
 * pages/backorders/BackordersPage.tsx
 * Backorders (Phase 2, FR-14 / US-19): customer orders waiting because the item was out of
 * stock. Follows the location / region chosen in the top bar; Store Managers see their store.
 *   - Summary: open orders, units and value customers are waiting for, fulfilled in 30 days.
 *   - Table: open first, oldest first; available stock shows whether an order can ship now.
 *   - "Fulfil" (Planner / Ops Head, only when stock covers the order) ships it: the stock goes
 *     down by the ordered quantity. Orders are also fulfilled automatically, oldest first, once
 *     new stock covers them (checked every 5 minutes and after every data sync).
 */
import { CheckCircle2, ClipboardList, Info, PackageCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useBackorders, useFulfilBackorder, type Backorder } from '../../api/backorders';
import { useCurrentUser } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useToast } from '../../components/ui/Toast';
import { cn } from '../../lib/cn';
import { formatCurrency, formatCurrencyCompact, formatDate, formatNumber } from '../../lib/format';
import { canAct, errorText, ScopeTag, StatTile, usePageScope } from '../reports/shared';

type StatusFilter = 'Open' | 'Fulfilled' | 'All';
const PAGE_SIZE = 20;

const STATUS_STYLE: Record<Backorder['status'], string> = {
  Open: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  Fulfilled: 'bg-green-50 text-green-800 ring-green-600/20',
};

export function BackordersPage() {
  const user = useCurrentUser();
  const mayFulfil = canAct(user.role);
  const { scope, label } = usePageScope();
  const [status, setStatus] = useState<StatusFilter>('Open');
  const [page, setPage] = useState(1);
  const query = useBackorders({ ...scope, status: status === 'All' ? undefined : status, page, pageSize: PAGE_SIZE });
  const fulfil = useFulfilBackorder();
  const toast = useToast();
  const data = query.data;
  const summary = data?.summary;

  const onFulfil = (b: Backorder) =>
    fulfil.mutate(b.id, {
      onSuccess: () => toast.success(`Fulfilled ${b.customerRef}: ${formatNumber(b.quantity)} × ${b.product.name}`),
      onError: (error) => toast.error(errorText(error, 'Could not fulfil this backorder.')),
    });

  const columns: Column<Backorder>[] = [
    {
      id: 'order',
      header: 'Order',
      cell: (b) => (
        <span className="whitespace-nowrap font-mono text-xs text-slate-700">{b.customerRef}</span>
      ),
    },
    {
      id: 'product',
      header: 'Product',
      cell: (b) => (
        <div className="min-w-0">
          <Link to={`/products/${b.product.id}`} className="font-medium text-slate-900 hover:text-primary hover:underline">
            {b.product.name}
          </Link>
          <p className="text-xs text-slate-500">
            {b.product.sku} · {b.location.name}
          </p>
        </div>
      ),
    },
    { id: 'qty', header: 'Quantity', align: 'right', cell: (b) => <span className="tabular-nums">{formatNumber(b.quantity)}</span> },
    {
      id: 'available',
      header: 'Available now',
      align: 'right',
      hideBelow: 'md',
      cell: (b) =>
        b.status === 'Open' ? (
          <span className={cn('tabular-nums', b.canFulfil ? 'font-medium text-green-700' : 'text-slate-700')}>
            {formatNumber(b.available)}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      id: 'waiting',
      header: 'Ordered',
      hideBelow: 'sm',
      cell: (b) => (
        <span className="whitespace-nowrap text-slate-700">
          {formatDate(b.createdAt)}
          {b.status === 'Open' && (
            <span className="block text-xs text-slate-500">
              waiting {b.ageDays === 0 ? 'since today' : `${b.ageDays} ${b.ageDays === 1 ? 'day' : 'days'}`}
            </span>
          )}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (b) => (
        <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STATUS_STYLE[b.status])}>
          {b.status}
          {b.fulfilledAt && <span className="sr-only"> on {formatDate(b.fulfilledAt)}</span>}
        </span>
      ),
    },
    ...(mayFulfil
      ? [
          {
            id: 'action',
            header: 'Action',
            align: 'right' as const,
            cell: (b: Backorder) =>
              b.status === 'Open' ? (
                <Button
                  size="sm"
                  variant={b.canFulfil ? 'primary' : 'secondary'}
                  icon={PackageCheck}
                  disabled={!b.canFulfil || fulfil.isPending}
                  loading={fulfil.isPending && fulfil.variables === b.id}
                  onClick={() => onFulfil(b)}
                  aria-label={`Fulfil ${b.customerRef}, ${b.quantity} × ${b.product.name}`}
                  title={b.canFulfil ? undefined : 'Not enough stock yet'}
                >
                  Fulfil
                </Button>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Backorders"
        description={
          <>
            Customer orders waiting for stock. Reorder these first. <ScopeTag label={label} />
          </>
        }
      />

      <section aria-label="Backorder summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Open backorders" value={formatNumber(summary?.open ?? 0)} loading={query.isPending} />
        <StatTile label="Units customers are waiting for" value={formatNumber(summary?.openUnits ?? 0)} loading={query.isPending} />
        <StatTile
          label="Sales value waiting"
          value={<span title={formatCurrency(summary?.openValue ?? 0)}>{formatCurrencyCompact(summary?.openValue ?? 0)}</span>}
          hint="At selling price"
          loading={query.isPending}
        />
        <StatTile label="Fulfilled in the last 30 days" value={formatNumber(summary?.fulfilledLast30Days ?? 0)} loading={query.isPending} />
      </section>

      <p className="mt-4 flex items-start gap-2 rounded-lg border border-primary-100 bg-primary-50 px-3 py-2 text-sm text-primary-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        {mayFulfil
          ? 'Orders are fulfilled automatically, oldest first, as soon as new stock covers them. Use Fulfil to ship one straight away.'
          : 'Orders are fulfilled automatically, oldest first, as soon as new stock covers them. Planners and the Operations Head can also fulfil them by hand.'}
      </p>

      <div className="mb-3 mt-6 flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<StatusFilter>
          label="Show"
          value={status}
          options={[
            { value: 'Open', label: 'Open' },
            { value: 'Fulfilled', label: 'Fulfilled' },
            { value: 'All', label: 'All' },
          ]}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
        <p className="text-sm text-slate-600" aria-live="polite">
          {data ? `${formatNumber(data.total)} ${data.total === 1 ? 'order' : 'orders'}${status === 'Open' ? ', oldest first' : ''}` : ''}
        </p>
      </div>

      <DataTable
        caption="Backorders"
        columns={columns}
        rows={data?.backorders ?? []}
        getRowId={(b) => b.id}
        loading={query.isPending}
        skeletonRows={6}
        error={query.isError ? <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} /> : undefined}
        empty={
          <EmptyState
            icon={status === 'Open' ? CheckCircle2 : ClipboardList}
            title={status === 'Open' ? 'No customer is waiting' : 'No backorders here'}
            description={status === 'Open' ? 'Every customer order in this view has been filled.' : 'Try another filter or location.'}
          />
        }
        pagination={
          data && data.totalPages > 1
            ? { page: data.page, pageSize: data.pageSize, total: data.total, totalPages: data.totalPages, onPageChange: setPage }
            : undefined
        }
      />
    </>
  );
}
