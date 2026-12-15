/**
 * pages/purchaseOrders/PurchaseOrdersPage.tsx
 * Draft purchase orders: every item at or below its reorder point, grouped by supplier,
 * with the quantity to order. Quantities a suggested transfer already covers are left out
 * (move stock you already own before buying more).
 *   - Totals: suppliers, lines, units, value at cost
 *   - One collapsible card per supplier (a native <details>, so it works with the keyboard and
 *     prints expanded via the print button)
 *   - Category filter; "Download Excel" / "Download CSV" for the same view
 *   - Print-friendly: buttons and the app frame are hidden, every supplier card is expanded
 */
import { ChevronDown, Download, FileSpreadsheet, Info, PackageCheck, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { downloadPurchaseOrderDraft, usePurchaseOrderDraft, type PurchaseOrderLine, type SupplierOrder } from '../../api/purchaseOrders';
import { useCategories } from '../../api/queries';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { SelectField } from '../../components/ui/Fields';
import { PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { formatCurrency, formatCurrencyCompact, formatDateTime, formatNumber } from '../../lib/format';
import { errorText, ScopeTag, StatTile, usePageScope } from '../reports/shared';
import { PrintStyles } from '../reports/PrintStyles';

const LINE_COLUMNS: Column<PurchaseOrderLine>[] = [
  {
    id: 'product',
    header: 'Product',
    cell: (l) => (
      <div className="min-w-[8rem]">
        <p className="font-medium text-slate-900">{l.productName}</p>
        <p className="font-mono text-xs text-slate-500">{l.sku}</p>
      </div>
    ),
  },
  { id: 'location', header: 'Deliver to', cell: (l) => <span className="whitespace-nowrap">{l.locationName}</span> },
  { id: 'status', header: 'Status', hideBelow: 'md', cell: (l) => <StatusBadge status={l.status} /> },
  {
    id: 'available',
    header: 'Available / reorder pt',
    align: 'right',
    hideBelow: 'lg',
    cell: (l) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatNumber(l.available)} / {formatNumber(l.reorderPoint)}
      </span>
    ),
  },
  {
    id: 'quantity',
    header: 'Order qty',
    align: 'right',
    cell: (l) => <span className="font-medium tabular-nums text-slate-900">{formatNumber(l.quantity)}</span>,
  },
  {
    id: 'unitCost',
    header: 'Unit cost',
    align: 'right',
    hideBelow: 'lg',
    cell: (l) => <span className="tabular-nums">{formatCurrency(l.unitCost)}</span>,
  },
  {
    id: 'lineValue',
    header: 'Line value',
    align: 'right',
    hideBelow: 'sm',
    cell: (l) => <span className="tabular-nums">{formatCurrency(l.lineValue)}</span>,
  },
];

function SupplierCard({ order, open }: { order: SupplierOrder; open: boolean }) {
  return (
    <details open={open} className="group rounded-card border border-slate-200/80 bg-white shadow-card print:break-inside-avoid print:shadow-none">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded-card px-4 py-3 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <ChevronDown className="h-4 w-4 -rotate-90 text-slate-500 transition-transform group-open:rotate-0 print:hidden" aria-hidden="true" />
          <span className="font-semibold text-slate-900">{order.supplier}</span>
          <span className="text-sm text-slate-500">
            {formatNumber(order.lines.length)} {order.lines.length === 1 ? 'line' : 'lines'}
          </span>
        </span>
        <span className="text-sm tabular-nums text-slate-600">
          {formatNumber(order.totalUnits)} units ·{' '}
          <span className="font-medium text-slate-900">{formatCurrency(order.totalValue)}</span>
        </span>
      </summary>
      <div className="border-t border-slate-100 p-2 sm:p-3">
        <DataTable
          caption={`Order lines for ${order.supplier}`}
          columns={LINE_COLUMNS}
          rows={order.lines}
          getRowId={(l) => `${l.productId}-${l.locationId}`}
          className="shadow-none"
        />
      </div>
    </details>
  );
}

export function PurchaseOrdersPage() {
  const { scope, label } = usePageScope();
  const [category, setCategory] = useState('');
  const filters = { ...scope, category: category || undefined };
  const draft = usePurchaseOrderDraft(filters);
  const { data: categories = [] } = useCategories();
  const toast = useToast();
  const [downloading, setDownloading] = useState<'xlsx' | 'csv' | null>(null);
  const [expandAll, setExpandAll] = useState(false);

  const data = draft.data;
  const empty = !!data && data.suppliers.length === 0;

  const download = async (format: 'xlsx' | 'csv') => {
    setDownloading(format);
    try {
      await downloadPurchaseOrderDraft(filters, format);
      toast.success(`Downloaded the purchase-order draft (${format === 'xlsx' ? 'Excel' : 'CSV'})`);
    } catch (error) {
      toast.error(errorText(error, 'Download failed. Please try again.'));
    } finally {
      setDownloading(null);
    }
  };

  // Open every supplier card before printing (button or Ctrl+P) so the printout has all lines.
  useEffect(() => {
    const expand = () => flushSync(() => setExpandAll(true));
    window.addEventListener('beforeprint', expand);
    return () => window.removeEventListener('beforeprint', expand);
  }, []);
  const print = () => {
    flushSync(() => setExpandAll(true));
    window.print();
  };

  const disabled = !data || empty || downloading !== null;

  return (
    <>
      <PrintStyles />
      <PageHeader
        title="Purchase orders"
        description={
          <>
            Draft orders by supplier for everything at or below its reorder point. <ScopeTag label={label} />
          </>
        }
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="secondary" icon={FileSpreadsheet} loading={downloading === 'xlsx'} disabled={disabled} onClick={() => void download('xlsx')}>
              Download Excel
            </Button>
            <Button variant="secondary" icon={Download} loading={downloading === 'csv'} disabled={disabled} onClick={() => void download('csv')}>
              Download CSV
            </Button>
            <Button variant="ghost" icon={Printer} disabled={!data || empty} onClick={print}>
              Print
            </Button>
          </div>
        }
      />

      <section aria-label="Purchase order totals" className="grid grid-cols-2 gap-4 lg:grid-cols-4 print:grid-cols-4">
        <StatTile label="Suppliers" value={formatNumber(data?.suppliers.length ?? 0)} loading={draft.isPending} />
        <StatTile label="Order lines" value={formatNumber(data?.lineCount ?? 0)} loading={draft.isPending} />
        <StatTile label="Units to order" value={formatNumber(data?.totalUnits ?? 0)} loading={draft.isPending} />
        <StatTile label="Value at cost" value={formatCurrencyCompact(data?.totalValue ?? 0)} loading={draft.isPending} />
      </section>

      <p className="mt-4 flex items-start gap-2 rounded-lg border border-primary-100 bg-primary-50 px-3 py-2 text-sm text-primary-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Quantities already covered by suggested transfers are excluded: move stock you already own first, then order the rest.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <SelectField label="Category" value={category} onChange={(e) => setCategory(e.target.value)} containerClassName="w-full sm:w-64">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectField>
        {data && !empty && (
          <p className="text-sm text-slate-500">Drafted {formatDateTime(data.generatedAt)}</p>
        )}
      </div>

      <div className="mt-4 space-y-3" aria-busy={draft.isPending || undefined}>
        {draft.isPending ? (
          Array.from({ length: 3 }, (_, i) => (
            <Card key={i} className="flex items-center justify-between p-4">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </Card>
          ))
        ) : draft.isError ? (
          <Card>
            <ErrorState message={errorText(draft.error)} onRetry={() => void draft.refetch()} />
          </Card>
        ) : empty ? (
          <Card>
            <EmptyState
              icon={PackageCheck}
              title="Nothing to order"
              description={
                category
                  ? 'No items in this category are at or below their reorder point, or transfers already cover them.'
                  : 'No items are at or below their reorder point, or suggested transfers already cover them.'
              }
            />
          </Card>
        ) : (
          data?.suppliers.map((order, i) => (
            <SupplierCard key={`${order.supplier}-${expandAll ? 'open' : 'auto'}`} order={order} open={expandAll || i === 0} />
          ))
        )}
      </div>
    </>
  );
}
