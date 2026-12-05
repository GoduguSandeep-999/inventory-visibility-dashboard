/**
 * components/ui/StatusBadge.tsx
 * Shows an item's stock status. Status is NEVER shown by colour alone (accessibility):
 * every badge has an icon AND a text label, so it works for colour-blind users and in print.
 *   Healthy = green, Low = amber, Out of stock = red, Overstock = purple
 * STATUS_META is exported so charts and filters use the same labels and colours.
 */
import { AlertTriangle, CheckCircle2, Layers, XCircle, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { StockStatus } from '../../lib/types';

interface StatusMeta {
  label: string;
  icon: LucideIcon;
  /** Badge styles: tinted background, dark text (AA contrast), matching ring. */
  badgeClass: string;
  /**
   * Solid colour for chart bars and legend dots. This set was checked with a palette validator:
   * every adjacent pair is distinguishable with normal vision and the common colour-blindness types.
   */
  chartColor: string;
}

export const STATUS_META: Record<StockStatus, StatusMeta> = {
  Healthy: {
    label: 'Healthy',
    icon: CheckCircle2,
    badgeClass: 'bg-green-50 text-green-800 ring-green-600/20',
    chartColor: '#15803D',
  },
  Low: {
    label: 'Low stock',
    icon: AlertTriangle,
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    chartColor: '#F59E0B',
  },
  OutOfStock: {
    label: 'Out of stock',
    icon: XCircle,
    badgeClass: 'bg-red-50 text-red-800 ring-red-600/20',
    chartColor: '#C81E1E',
  },
  Overstock: {
    label: 'Overstock',
    icon: Layers,
    badgeClass: 'bg-purple-50 text-purple-800 ring-purple-600/20',
    chartColor: '#9333EA',
  },
};

/** Display order used by filters, legends and stacked charts. */
export const STATUS_ORDER: StockStatus[] = ['Healthy', 'Low', 'OutOfStock', 'Overstock'];

export function StatusBadge({ status, className }: { status: StockStatus; className?: string }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        meta.badgeClass,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
