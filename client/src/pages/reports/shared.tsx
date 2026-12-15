/**
 * pages/reports/shared.tsx
 * Small pieces shared by the v1.4 pages (Transfers, Purchase orders, Reports, Import,
 * Notifications, Activity log), so they look and behave the same:
 *   - usePageScope(): the current location / region from the top bar, plus a readable label
 *   - StatTile: one number in a summary strip, with a skeleton while loading
 *   - ScopeTag: "All locations", a store name, or "All locations · South region"
 *   - RoleRestricted: the empty state shown to a role that may not use a page
 *   - errorText(): the server's friendly message, or a fallback
 */
import { Lock, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import type { Role } from '../../lib/types';
import { scopeLabel, useLocationScope } from '../../state/LocationScope';

export function usePageScope() {
  const { locationId, region, currentLocation } = useLocationScope();
  return {
    locationId,
    region,
    /** Pass straight to the API hooks (undefined = no filter). */
    scope: { locationId, region },
    label: scopeLabel(currentLocation, region),
  };
}

/** Planners and the Ops Head may act (approve, import, send); Store Managers may only look. */
export function canAct(role: Role): boolean {
  return role === 'Planner' || role === 'OpsHead';
}

export function errorText(error: unknown, fallback = 'We couldn’t load this data.'): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function ScopeTag({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700',
        className,
      )}
    >
      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">Scope: </span>
      {label}
    </span>
  );
}

interface StatTileProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  loading?: boolean;
  tone?: string;
}

export function StatTile({ label, value, hint, loading = false, tone }: StatTileProps) {
  return (
    <Card className="p-4 print:break-inside-avoid print:shadow-none">
      <p className="text-sm text-slate-600">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-20" />
      ) : (
        <p className={cn('mt-1 text-2xl font-semibold tabular-nums text-slate-900', tone)}>{value}</p>
      )}
      {hint && !loading && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

export function RoleRestricted({ feature }: { feature: string }) {
  return (
    <Card>
      <EmptyState
        icon={Lock}
        title="Not available for your role"
        description={`${feature} is used by Inventory Planners and the Operations Head. Ask one of them if something needs changing.`}
      />
    </Card>
  );
}
