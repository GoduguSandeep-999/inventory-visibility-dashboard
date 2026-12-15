/**
 * pages/transfers/TransfersPage.tsx
 * Suggested transfers: move surplus stock from a location that has too much to one that is
 * out of stock or running low, before buying more.
 *   - Summary strip: number of suggestions, units and value at cost
 *   - Filters: category and search (product name or SKU), applied on this page
 *   - Table: product, from → to (available + status at each end), quantity, value, reason
 *   - "Approve transfer" (Planner / Ops Head) opens a confirm dialog where the quantity can be
 *     lowered; on success a toast shows the TRF reference and every stock figure refreshes.
 *   Store Managers see the suggestions that involve their store, without the Approve button
 *   (the server refuses it for them anyway).
 */
import { ArrowLeftRight, ArrowRight, CheckCircle2, Info, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useCategories } from '../../api/queries';
import { useCreateTransfer, useTransferSuggestions, type TransferSuggestion } from '../../api/transfers';
import { useCurrentUser } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { SelectField, TextField } from '../../components/ui/Fields';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { formatCurrency, formatCurrencyCompact, formatNumber } from '../../lib/format';
import { canAct, errorText, ScopeTag, StatTile, usePageScope } from '../reports/shared';
import { ApproveTransferDialog, maxTransferQuantity } from './ApproveTransferDialog';

/** Category + free-text filter (product name or SKU), case-insensitive. */
export function filterSuggestions(items: TransferSuggestion[], category: string, search: string): TransferSuggestion[] {
  const term = search.trim().toLowerCase();
  return items.filter(
    (s) =>
      (!category || s.category === category) &&
      (!term || s.productName.toLowerCase().includes(term) || s.sku.toLowerCase().includes(term)),
  );
}

function Endpoint({ name, available, status }: { name: string; available: number; status: TransferSuggestion['fromStatus'] }) {
  return (
    <div className="min-w-[9rem]">
      <p className="font-medium text-slate-900">{name}</p>
      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <span className="tabular-nums">{formatNumber(available)} available</span>
        <StatusBadge status={status} />
      </p>
    </div>
  );
}

export function TransfersPage() {
  const user = useCurrentUser();
  const mayApprove = canAct(user.role);
  const { scope, label } = usePageScope();
  const suggestions = useTransferSuggestions(scope);
  const { data: categories = [] } = useCategories();
  const createTransfer = useCreateTransfer();
  const toast = useToast();

  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [approving, setApproving] = useState<TransferSuggestion | null>(null);

  const all = suggestions.data?.items ?? [];
  const visible = useMemo(() => filterSuggestions(all, category, search), [all, category, search]);
  const filtered = category !== '' || search.trim() !== '';
  const summary = suggestions.data?.summary;

  const confirm = (quantity: number) => {
    if (!approving) return;
    const s = approving;
    createTransfer.mutate(
      { productId: s.productId, fromLocationId: s.fromLocationId, toLocationId: s.toLocationId, quantity },
      {
        onSuccess: (result) => {
          setApproving(null);
          toast.success(
            `${result.reference}: moved ${formatNumber(result.quantity)} × ${s.productName} from ${s.fromLocationName} to ${s.toLocationName}`,
          );
        },
        onError: (error) => toast.error(errorText(error, 'The transfer failed. Please try again.')),
      },
    );
  };

  const columns: Column<TransferSuggestion>[] = [
    {
      id: 'product',
      header: 'Product',
      cell: (s) => (
        <div className="min-w-[8rem]">
          <Link to={`/products/${s.productId}`} className="rounded font-medium text-slate-900 hover:text-primary hover:underline">
            {s.productName}
          </Link>
          <p className="font-mono text-xs text-slate-500">{s.sku}</p>
        </div>
      ),
    },
    {
      id: 'route',
      header: 'From → To',
      cell: (s) => (
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-3">
          <Endpoint name={s.fromLocationName} available={s.fromAvailable} status={s.fromStatus} />
          <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-400 md:block" aria-label="to" />
          <span className="text-xs text-slate-500 md:hidden">to</span>
          <Endpoint name={s.toLocationName} available={s.toAvailable} status={s.toStatus} />
        </div>
      ),
    },
    {
      id: 'quantity',
      header: 'Quantity',
      align: 'right',
      cell: (s) => <span className="font-medium tabular-nums text-slate-900">{formatNumber(s.quantity)}</span>,
    },
    {
      id: 'value',
      header: 'Value',
      align: 'right',
      hideBelow: 'sm',
      cell: (s) => <span className="tabular-nums">{formatCurrency(s.value)}</span>,
    },
    {
      id: 'reason',
      header: 'Why',
      hideBelow: 'lg',
      cell: (s) => <p className="min-w-[14rem] max-w-sm text-xs text-slate-600">{s.reason}</p>,
    },
  ];
  if (mayApprove) {
    columns.push({
      id: 'action',
      header: 'Action',
      align: 'right',
      cell: (s) => (
        <Button
          size="sm"
          icon={CheckCircle2}
          onClick={() => setApproving(s)}
          disabled={maxTransferQuantity(s) < 1}
          aria-label={`Approve transfer of ${s.productName} from ${s.fromLocationName} to ${s.toLocationName}`}
        >
          Approve transfer
        </Button>
      ),
    });
  }

  return (
    <>
      <PageHeader
        title="Transfers"
        description={
          <>
            Move surplus stock to locations that are short, before buying more. <ScopeTag label={label} />
          </>
        }
      />

      <section aria-label="Transfer summary" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="Suggested transfers" value={formatNumber(summary?.count ?? 0)} loading={suggestions.isPending} />
        <StatTile label="Units to move" value={formatNumber(summary?.units ?? 0)} loading={suggestions.isPending} />
        <StatTile
          label="Value at cost"
          value={formatCurrencyCompact(summary?.value ?? 0)}
          hint="Stock put to work instead of bought again"
          loading={suggestions.isPending}
        />
      </section>

      {!mayApprove && (
        <p className="mt-4 flex items-start gap-2 rounded-lg border border-primary-100 bg-primary-50 px-3 py-2 text-sm text-primary-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          You can see transfers that involve your store. Approving them is done by Inventory Planners and the Operations Head.
        </p>
      )}

      <Card className="mb-4 mt-6 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end">
          <TextField
            label="Search"
            type="search"
            leadingIcon={Search}
            placeholder="Product name or SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <SelectField label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
          <Button
            variant="ghost"
            icon={X}
            disabled={!filtered}
            onClick={() => {
              setCategory('');
              setSearch('');
            }}
          >
            Clear
          </Button>
        </div>
      </Card>

      <p className="mb-3 text-sm text-slate-600" aria-live="polite">
        {suggestions.data
          ? filtered
            ? `${formatNumber(visible.length)} of ${formatNumber(all.length)} suggestions match your filters`
            : `${formatNumber(all.length)} ${all.length === 1 ? 'suggestion' : 'suggestions'}, out-of-stock first`
          : suggestions.isPending
            ? 'Loading suggestions…'
            : ''}
      </p>

      <DataTable
        caption="Suggested stock transfers"
        columns={columns}
        rows={visible}
        getRowId={(s) => s.id}
        loading={suggestions.isPending}
        skeletonRows={6}
        error={
          suggestions.isError ? (
            <ErrorState message={errorText(suggestions.error)} onRetry={() => void suggestions.refetch()} />
          ) : undefined
        }
        empty={
          filtered ? (
            <EmptyState
              icon={Search}
              title="No suggestions match your filters"
              description="Try another category or search term."
            />
          ) : (
            <EmptyState
              icon={ArrowLeftRight}
              title="No transfers needed"
              description="No location that is short can be topped up from another location's surplus right now."
            />
          )
        }
      />

      {approving && (
        <ApproveTransferDialog
          suggestion={approving}
          pending={createTransfer.isPending}
          onCancel={() => setApproving(null)}
          onConfirm={confirm}
        />
      )}
    </>
  );
}
