/**
 * components/dashboard/AtRiskList.tsx
 * "Top 5 at-risk items": the items most likely to cost sales right now (out of stock first,
 * then low stock with the fewest days of cover; ranking done by the API).
 * Quick actions per item:
 *   - Details: open the product page
 *   - Copy reorder line: copies "SKU, product, location, quantity" to paste into a purchase
 *     order or email
 */
import { ClipboardCopy, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { formatDaysOfCover, formatNumber } from '../../lib/format';
import type { InventoryRow } from '../../lib/types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState, ErrorState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

interface AtRiskListProps {
  items: InventoryRow[] | undefined;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  className?: string;
}

export function AtRiskList({ items, loading, error, onRetry, className }: AtRiskListProps) {
  const toast = useToast();

  const copyReorderLine = async (item: InventoryRow) => {
    const line = `${item.sku}, ${item.productName}, ${item.locationName}, ${item.suggestedReorderQty} units`;
    try {
      await navigator.clipboard.writeText(line);
      toast.success(`Copied reorder line for ${item.productName}`);
    } catch {
      toast.error('Couldn’t copy to the clipboard. Your browser may have blocked it.');
    }
  };

  return (
    <Card className={className}>
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div>
          <h2 className="text-section text-slate-900">Top 5 at-risk items</h2>
          <p className="mt-0.5 text-sm text-slate-600">Most likely to cause lost sales</p>
        </div>
        <Link to="/inventory?sort=status" className="shrink-0 rounded text-sm font-medium text-primary hover:underline">
          View all
        </Link>
      </div>

      {loading ? (
        <ul className="space-y-4 p-5 pt-2" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} compact />
      ) : !items || items.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Nothing at risk"
          description="Every item is above its reorder point."
          compact
        />
      ) : (
        <ol className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="px-5 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/products/${item.productId}`}
                    className="block truncate rounded font-medium text-slate-900 hover:text-primary hover:underline"
                  >
                    {item.productName}
                  </Link>
                  <p className="truncate text-sm text-slate-600">{item.locationName}</p>
                </div>
                <StatusBadge status={item.status} className="shrink-0" />
              </div>
              <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                <div className="flex gap-1">
                  <dt>Available</dt>
                  <dd className="font-medium tabular-nums text-slate-900">
                    {formatNumber(item.available)} / {formatNumber(item.reorderPoint)}
                  </dd>
                </div>
                <div className="flex gap-1">
                  <dt>Cover</dt>
                  <dd className="font-medium tabular-nums text-slate-900">{formatDaysOfCover(item.daysOfCover)}</dd>
                </div>
                <div className="flex gap-1">
                  <dt>Suggested order</dt>
                  <dd className="font-medium tabular-nums text-slate-900">{formatNumber(item.suggestedReorderQty)}</dd>
                </div>
              </dl>
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={ClipboardCopy}
                  onClick={() => void copyReorderLine(item)}
                  aria-label={`Copy reorder line for ${item.productName} at ${item.locationName}`}
                >
                  Copy reorder line
                </Button>
                <Link
                  to={`/products/${item.productId}`}
                  className="inline-flex h-8 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  aria-label={`Details for ${item.productName}`}
                >
                  Details
                </Link>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
