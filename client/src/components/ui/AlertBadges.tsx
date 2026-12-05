/**
 * components/ui/AlertBadges.tsx
 * Badges for alerts, each with an icon AND a text label (never colour alone):
 *   - SeverityBadge: High (red) / Medium (amber) / Low (grey)
 *   - AlertStatusBadge: Open / Acknowledged / Resolved
 * ALERT_TYPE_META gives each alert type its label and icon, matching the stock status badges.
 */
import { AlertOctagon, AlertTriangle, CheckCircle2, CircleDot, Eye, Info, Layers, XCircle, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { AlertSeverity, AlertStatus, AlertType } from '../../lib/types';

const pill = 'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset';

export const SEVERITY_META: Record<AlertSeverity, { label: string; icon: LucideIcon; className: string }> = {
  High: { label: 'High', icon: AlertOctagon, className: 'bg-red-50 text-red-800 ring-red-600/20' },
  Medium: { label: 'Medium', icon: AlertTriangle, className: 'bg-amber-50 text-amber-800 ring-amber-600/25' },
  Low: { label: 'Low', icon: Info, className: 'bg-slate-100 text-slate-700 ring-slate-500/20' },
};

export const SEVERITY_ORDER: AlertSeverity[] = ['High', 'Medium', 'Low'];

export function SeverityBadge({ severity, className }: { severity: AlertSeverity; className?: string }) {
  const { label, icon: Icon, className: tone } = SEVERITY_META[severity];
  return (
    <span className={cn(pill, tone, className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
      <span className="sr-only"> severity</span>
    </span>
  );
}

const STATUS_META: Record<AlertStatus, { icon: LucideIcon; className: string }> = {
  Open: { icon: CircleDot, className: 'bg-primary-50 text-primary-900 ring-primary-600/20' },
  Acknowledged: { icon: Eye, className: 'bg-slate-100 text-slate-700 ring-slate-500/20' },
  Resolved: { icon: CheckCircle2, className: 'bg-white text-slate-600 ring-slate-300' },
};

export function AlertStatusBadge({ status, className }: { status: AlertStatus; className?: string }) {
  const { icon: Icon, className: tone } = STATUS_META[status];
  return (
    <span className={cn(pill, tone, className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {status}
    </span>
  );
}

export const ALERT_TYPE_META: Record<AlertType, { label: string; icon: LucideIcon }> = {
  OutOfStock: { label: 'Out of stock', icon: XCircle },
  LowStock: { label: 'Low stock', icon: AlertTriangle },
  Overstock: { label: 'Overstock', icon: Layers },
};
