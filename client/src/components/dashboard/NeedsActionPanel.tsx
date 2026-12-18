/**
 * components/dashboard/NeedsActionPanel.tsx
 * "Needs action today": the three things a planner can do something about right now, each in
 * its own tile with a headline number, the top few rows, and a link to the page that acts on it.
 *   1. Suggested transfers: move surplus stock to locations that are short (count, units, ₹).
 *   2. Reorders to place: the draft purchase order (₹ total, suppliers, lines).
 *   3. High-severity open alerts.
 *   4. Customers waiting: open backorders (Phase 2).
 * Every tile loads on its own, so a slow or failing endpoint never blanks the others, and each
 * has a friendly empty state ("Nothing to move today").
 */
import { ArrowLeftRight, ArrowRight, BellRing, CheckCircle2, ClipboardList, ShoppingCart, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useAlerts } from '../../api/alerts';
import { useBackorders } from '../../api/backorders';
import { usePurchaseOrderDraft } from '../../api/purchaseOrders';
import { useTransferSuggestions } from '../../api/transfers';
import { cn } from '../../lib/cn';
import { formatCurrency, formatCurrencyCompact, formatNumber, formatRelativeTime } from '../../lib/format';
import { useLocationScope } from '../../state/LocationScope';
import { Card } from '../ui/Card';
import { EmptyState, ErrorState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';
import { StatusBadge } from '../ui/StatusBadge';
import { errorMessage } from './useHomeData';

type Tone = 'blue' | 'amber' | 'red';

const TONE: Record<Tone, string> = {
  blue: 'bg-primary-50 text-primary ring-primary-600/10',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/15',
  red: 'bg-red-50 text-red-700 ring-red-600/15',
};

interface TileProps {
  title: string;
  icon: LucideIcon;
  tone: Tone;
  link: { to: string; label: string };
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  isEmpty: boolean;
  empty: { title: string; description: string };
  /** The big number and its supporting stats. */
  stats?: { label: string; value: string; title?: string }[];
  children?: ReactNode;
}

function Tile({ title, icon: Icon, tone, link, loading, error, onRetry, isEmpty, empty, stats, children }: TileProps) {
  return (
    <Card className="flex flex-col">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
        <span className={cn('rounded-lg p-2 ring-1 ring-inset', TONE[tone])}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <h3 className="min-w-0 flex-1 truncate font-semibold text-slate-900">{title}</h3>
      </div>

      <div className="flex flex-1 flex-col px-5 py-4" aria-busy={loading || undefined}>
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-7 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
            <span className="sr-only">Loading {title.toLowerCase()}</span>
          </div>
        ) : error ? (
          <ErrorState message={errorMessage(error) ?? undefined} onRetry={onRetry} compact />
        ) : isEmpty ? (
          <EmptyState icon={CheckCircle2} title={empty.title} description={empty.description} compact className="flex-1" />
        ) : (
          <>
            {stats && (
              <dl className="flex flex-wrap items-end gap-x-5 gap-y-1">
                {stats.map((s, i) => (
                  <div key={s.label} className="flex flex-col-reverse">
                    <dt className="text-xs text-slate-500">{s.label}</dt>
                    <dd
                      className={cn('font-semibold tabular-nums text-slate-900', i === 0 ? 'text-2xl leading-8' : 'text-base')}
                      title={s.title}
                    >
                      {s.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {children}
          </>
        )}
      </div>

      <div className="mt-auto border-t border-slate-100 px-5 py-3">
        <Link
          to={link.to}
          className="inline-flex items-center gap-1 rounded text-sm font-medium text-primary hover:underline"
        >
          {link.label}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}

function TransfersTile() {
  const { locationId, region } = useLocationScope();
  const query = useTransferSuggestions({ locationId, region });
  const summary = query.data?.summary;
  const top = query.data?.items.slice(0, 3) ?? [];

  return (
    <Tile
      title="Suggested transfers"
      icon={ArrowLeftRight}
      tone="blue"
      link={{ to: '/transfers', label: 'Review all transfers' }}
      loading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={!summary || summary.count === 0}
      empty={{ title: 'Nothing to move today', description: 'No location is short of stock that another location can spare.' }}
      stats={
        summary && [
          { label: summary.count === 1 ? 'transfer' : 'transfers', value: formatNumber(summary.count) },
          { label: 'units', value: formatNumber(summary.units) },
          { label: 'value at cost', value: formatCurrencyCompact(summary.value), title: formatCurrency(summary.value) },
        ]
      }
    >
      <ul className="mt-4 divide-y divide-slate-100">
        {top.map((t) => (
          <li key={t.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{t.productName}</p>
              <p className="truncate text-xs text-slate-600">
                {formatNumber(t.quantity)} units · {t.fromLocationName}
                <span aria-hidden="true"> → </span>
                <span className="sr-only"> to </span>
                {t.toLocationName}
              </p>
            </div>
            <Link
              to="/transfers"
              className="shrink-0 rounded text-xs font-medium text-primary hover:underline"
              aria-label={`Review transfer of ${t.productName} to ${t.toLocationName}`}
            >
              Review
            </Link>
          </li>
        ))}
      </ul>
    </Tile>
  );
}

function ReordersTile() {
  const { locationId, region } = useLocationScope();
  const query = usePurchaseOrderDraft({ locationId, region });
  const draft = query.data;
  const suppliers = draft?.suppliers ?? [];
  const max = Math.max(1, ...suppliers.map((s) => s.totalValue));

  return (
    <Tile
      title="Reorders to place"
      icon={ShoppingCart}
      tone="amber"
      link={{ to: '/purchase-orders', label: 'Open purchase-order draft' }}
      loading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={!draft || draft.lineCount === 0}
      empty={{ title: 'Nothing to reorder today', description: 'Every item is above its reorder point or covered by a transfer.' }}
      stats={
        draft && [
          { label: 'to order at cost', value: formatCurrencyCompact(draft.totalValue), title: formatCurrency(draft.totalValue) },
          { label: suppliers.length === 1 ? 'supplier' : 'suppliers', value: formatNumber(suppliers.length) },
          { label: draft.lineCount === 1 ? 'line' : 'lines', value: formatNumber(draft.lineCount) },
        ]
      }
    >
      <ul className="mt-4 space-y-2.5">
        {suppliers.slice(0, 3).map((s) => (
          <li key={s.supplier}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-slate-700">{s.supplier}</span>
              <span className="shrink-0 font-medium tabular-nums text-slate-900">{formatCurrencyCompact(s.totalValue)}</span>
            </div>
            <span className="mt-1 block h-1.5 rounded-full bg-slate-100" aria-hidden="true">
              <span className="block h-full rounded-full bg-amber-500" style={{ width: `${(s.totalValue / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </Tile>
  );
}

function AlertsTile() {
  const { locationId, region, locations } = useLocationScope();
  const query = useAlerts(locationId);
  const inRegion = (id: number) => !region || locations.find((l) => l.id === id)?.region === region;
  const high = (query.data?.alerts ?? [])
    .filter((a) => a.status === 'Open' && a.severity === 'High' && inRegion(a.locationId))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const outCount = high.filter((a) => a.type === 'OutOfStock').length;

  return (
    <Tile
      title="High-severity alerts"
      icon={BellRing}
      tone="red"
      link={{ to: '/alerts?severity=High', label: 'Go to alerts' }}
      loading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={high.length === 0}
      empty={{ title: 'No urgent alerts', description: 'There are no open high-severity alerts right now.' }}
      stats={[
        { label: high.length === 1 ? 'open alert' : 'open alerts', value: formatNumber(high.length) },
        { label: 'out of stock', value: formatNumber(outCount) },
      ]}
    >
      <ul className="mt-4 divide-y divide-slate-100">
        {high.slice(0, 3).map((a) => (
          <li key={a.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0">
            <div className="min-w-0">
              <Link
                to={`/products/${a.productId}`}
                className="block truncate rounded text-sm font-medium text-slate-900 hover:text-primary hover:underline"
              >
                {a.productName}
              </Link>
              <p className="truncate text-xs text-slate-600">
                {a.locationName} · {formatRelativeTime(a.createdAt)}
              </p>
            </div>
            <StatusBadge status={a.type === 'OutOfStock' ? 'OutOfStock' : a.type === 'Overstock' ? 'Overstock' : 'Low'} className="shrink-0" />
          </li>
        ))}
      </ul>
    </Tile>
  );
}

function BackordersTile() {
  const { locationId, region } = useLocationScope();
  const query = useBackorders({ locationId, region, status: 'Open', pageSize: 3 });
  const summary = query.data?.summary;
  const top = query.data?.backorders ?? [];

  return (
    <Tile
      title="Customers waiting"
      icon={ClipboardList}
      tone="amber"
      link={{ to: '/backorders', label: 'See all backorders' }}
      loading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={!summary || summary.open === 0}
      empty={{ title: 'No customer is waiting', description: 'Every customer order in this view has been filled.' }}
      stats={
        summary && [
          { label: summary.open === 1 ? 'open backorder' : 'open backorders', value: formatNumber(summary.open) },
          { label: 'units', value: formatNumber(summary.openUnits) },
          { label: 'sales value', value: formatCurrencyCompact(summary.openValue), title: formatCurrency(summary.openValue) },
        ]
      }
    >
      <ul className="mt-4 divide-y divide-slate-100">
        {top.map((b) => (
          <li key={b.id} className="py-2.5 first:pt-0">
            <Link
              to={`/products/${b.product.id}`}
              className="block truncate rounded text-sm font-medium text-slate-900 hover:text-primary hover:underline"
            >
              {b.product.name}
            </Link>
            <p className="truncate text-xs text-slate-600">
              {formatNumber(b.quantity)} units · {b.location.name} · waiting {b.ageDays === 0 ? 'since today' : `${b.ageDays} d`}
            </p>
          </li>
        ))}
      </ul>
    </Tile>
  );
}

export function NeedsActionPanel({ className }: { className?: string }) {
  return (
    <section aria-labelledby="needs-action-heading" className={className}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="needs-action-heading" className="text-section text-slate-900">
          Needs action today
        </h2>
        <p className="hidden text-sm text-slate-500 sm:block">Suggestions refresh as stock moves</p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
        <TransfersTile />
        <ReordersTile />
        <AlertsTile />
        <BackordersTile />
      </div>
    </section>
  );
}
