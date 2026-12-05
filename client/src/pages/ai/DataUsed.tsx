/**
 * pages/ai/DataUsed.tsx
 * "Based on 12 items": shows exactly which data an AI answer was written from: the headline
 * metrics and the item rows, with links to each product. This is how users can check an answer
 * against the source before acting on it.
 */
import { Database } from 'lucide-react';
import { Link } from 'react-router';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDaysOfCover, formatNumber } from '../../lib/format';
import type { AIInsightResponse } from '../../lib/types';

export function DataUsed({ basedOn }: { basedOn: AIInsightResponse['basedOn'] }) {
  const { itemCount, totalMatching, metrics, items, description, scope } = basedOn;

  if (itemCount === 0 && metrics.length === 0) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <Database className="h-3.5 w-3.5" aria-hidden="true" />
        No inventory data was needed for this answer.
      </p>
    );
  }

  const label =
    itemCount === 0
      ? `Based on ${metrics.length} metrics`
      : `Based on ${formatNumber(itemCount)} ${itemCount === 1 ? 'item' : 'items'}${
          totalMatching > itemCount ? ` (top ${formatNumber(itemCount)} of ${formatNumber(totalMatching)})` : ''
        }`;

  return (
    <details className="group rounded-lg border border-slate-200 bg-slate-50/70 text-sm">
      <summary className="flex cursor-pointer select-none items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700">
        <Database className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        {label} · {scope}
        <span className="ml-auto text-slate-500 group-open:hidden">Show data</span>
        <span className="ml-auto hidden text-slate-500 group-open:inline">Hide data</span>
      </summary>
      <div className="space-y-3 border-t border-slate-200 px-3 py-3">
        <p className="text-xs text-slate-600">{description}</p>
        {metrics.length > 0 && (
          <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
            {metrics.map((m) => (
              <div key={m.label} className="flex justify-between gap-3 border-b border-slate-100 py-1">
                <dt className="text-slate-600">{m.label}</dt>
                <dd className="text-right font-medium tabular-nums text-slate-900">{m.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-xs">
              <caption className="sr-only">Inventory items used for this answer</caption>
              <thead className="text-slate-500">
                <tr>
                  <th scope="col" className="py-1 pr-3 font-medium">Product</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Location</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Status</th>
                  <th scope="col" className="py-1 pr-3 text-right font-medium">Available</th>
                  <th scope="col" className="py-1 pr-3 text-right font-medium">Cover</th>
                  <th scope="col" className="py-1 text-right font-medium">Suggested</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {items.map((item) => (
                  <tr key={`${item.sku}-${item.locationName}`}>
                    <td className="py-1.5 pr-3">
                      <Link to={`/products/${item.productId}`} className="rounded font-medium text-slate-900 hover:text-primary hover:underline">
                        {item.productName}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap py-1.5 pr-3">{item.locationName}</td>
                    <td className="py-1.5 pr-3"><StatusBadge status={item.status} /></td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{formatNumber(item.available)}</td>
                    <td className="whitespace-nowrap py-1.5 pr-3 text-right tabular-nums">{formatDaysOfCover(item.daysOfCover)}</td>
                    <td className="py-1.5 text-right tabular-nums">{item.suggestedReorderQty > 0 ? formatNumber(item.suggestedReorderQty) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </details>
  );
}
