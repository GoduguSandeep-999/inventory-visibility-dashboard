/**
 * pages/alerts/AlertRow.tsx
 * One alert in the list: what is wrong (type, product, location, the numbers behind it), how
 * urgent it is, its status, and the actions this user is allowed to take.
 *   - Acknowledge ("I've seen it, I'm on it"): any role, while the alert is Open.
 *   - Resolve: Planner / Operations Head only. Resolving is final, so it asks for a second click
 *     to confirm. The confirm button takes focus, and Cancel (or Escape) backs out.
 * Managers never see a Resolve button (the API would refuse it anyway with 403).
 */
import { CheckCircle2, Eye } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { AlertAction } from '../../api/alerts';
import { ALERT_TYPE_META, AlertStatusBadge, SeverityBadge } from '../../components/ui/AlertBadges';
import { Button } from '../../components/ui/Button';
import { cn } from '../../lib/cn';
import { formatNumber, formatRelativeTime } from '../../lib/format';
import type { AlertView } from '../../lib/types';

const ICON_TONE = {
  High: 'bg-red-50 text-red-700',
  Medium: 'bg-amber-50 text-amber-700',
  Low: 'bg-slate-100 text-slate-600',
} as const;

/** The numbers that triggered the alert, in plain words. */
function alertDetail(alert: AlertView): string {
  if (alert.type === 'Overstock') {
    return `${formatNumber(alert.quantityOnHand)} on hand · max ${formatNumber(alert.maxStock)}`;
  }
  return `${formatNumber(alert.available)} available · reorder point ${formatNumber(alert.reorderPoint)}`;
}

interface AlertRowProps {
  alert: AlertView;
  canResolve: boolean;
  /** Which action is currently saving for THIS alert, if any. */
  pendingAction: AlertAction | null;
  onAction: (alert: AlertView, action: AlertAction) => void;
}

export function AlertRow({ alert, canResolve, pendingAction, onAction }: AlertRowProps) {
  const [confirming, setConfirming] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const { label: typeLabel, icon: TypeIcon } = ALERT_TYPE_META[alert.type];
  const target = `${alert.productName} at ${alert.locationName}`;
  const busy = pendingAction !== null;

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  return (
    <li className={cn('flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5', alert.status === 'Resolved' && 'bg-slate-50/60')}>
      <div className="flex min-w-0 gap-3">
        <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', ICON_TONE[alert.severity])}>
          <TypeIcon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              to={`/products/${alert.productId}`}
              className="rounded font-medium text-slate-900 hover:text-primary hover:underline"
            >
              {alert.productName}
            </Link>
            <SeverityBadge severity={alert.severity} />
            <AlertStatusBadge status={alert.status} />
          </div>
          <p className="mt-0.5 text-sm text-slate-600">
            <span className="font-medium text-slate-700">{typeLabel}</span> at {alert.locationName}
            <span className="font-mono text-xs text-slate-500"> · {alert.sku}</span>
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-slate-500">
            {alertDetail(alert)} · raised {formatRelativeTime(alert.createdAt)}
            {alert.resolvedAt && <> · resolved {formatRelativeTime(alert.resolvedAt)}</>}
          </p>
        </div>
      </div>

      {alert.status !== 'Resolved' && (
        <div
          className="flex shrink-0 flex-wrap gap-2 pl-12 sm:pl-0"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && confirming) setConfirming(false);
          }}
        >
          {confirming ? (
            <>
              <Button
                ref={confirmRef}
                size="sm"
                icon={CheckCircle2}
                loading={pendingAction === 'Resolved'}
                onClick={() => onAction(alert, 'Resolved')}
                aria-label={`Confirm resolve: alert for ${target}`}
              >
                Confirm resolve
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </>
          ) : (
            <>
              {alert.status === 'Open' && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Eye}
                  loading={pendingAction === 'Acknowledged'}
                  disabled={busy}
                  onClick={() => onAction(alert, 'Acknowledged')}
                  aria-label={`Acknowledge alert for ${target}`}
                >
                  Acknowledge
                </Button>
              )}
              {canResolve && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={CheckCircle2}
                  disabled={busy}
                  onClick={() => setConfirming(true)}
                  aria-label={`Resolve alert for ${target}`}
                >
                  Resolve
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}
