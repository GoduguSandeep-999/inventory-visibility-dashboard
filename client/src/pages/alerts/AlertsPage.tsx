/**
 * pages/alerts/AlertsPage.tsx
 * The Alerts center. Alerts are created automatically by the server whenever an item crosses
 * its reorder point (Low / Out of stock) or its max stock (Overstock), and closed automatically
 * when the problem goes away. Here people review them and record what they've done.
 *
 *   - Summary cards: open, acknowledged, and active alerts by severity
 *   - Tabs: Active (default) / Open / Acknowledged / Resolved / All
 *   - Filters: severity and alert type (kept in the URL, like the Inventory explorer)
 *   - List grouped by severity, High first, with Acknowledge / Resolve actions
 */
import { BellOff, Info, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { useAlerts, useUpdateAlert, type AlertAction } from '../../api/alerts';
import { useCurrentUser } from '../../auth/AuthContext';
import { ALERT_TYPE_META, SEVERITY_META, SEVERITY_ORDER } from '../../components/ui/AlertBadges';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { SelectField } from '../../components/ui/Fields';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';
import { ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';
import type { AlertSeverity, AlertType, AlertView } from '../../lib/types';
import { useLocationScope } from '../../state/LocationScope';
import { AlertRow } from './AlertRow';
import {
  ALERT_TABS,
  countBySeverity,
  filterByTabAndType,
  groupBySeverity,
  tabCount,
  type AlertFilterState,
  type AlertTab,
} from './alertFilters';

const ALERT_TYPES: AlertType[] = ['OutOfStock', 'LowStock', 'Overstock'];

function readFilters(params: URLSearchParams): AlertFilterState {
  return {
    tab: ALERT_TABS.find((t) => t === params.get('tab')) ?? 'Active',
    severity: SEVERITY_ORDER.find((s) => s === params.get('severity')) ?? 'All',
    type: ALERT_TYPES.find((t) => t === params.get('type')) ?? 'All',
  };
}

function SummaryCard({ label, value, tone, loading }: { label: string; value: number | undefined; tone?: string; loading: boolean }) {
  return (
    <Card className="p-4">
      <p className="text-sm text-slate-600">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-12" />
      ) : (
        <p className={cn('mt-1 text-2xl font-semibold tabular-nums text-slate-900', tone)}>{formatNumber(value ?? 0)}</p>
      )}
    </Card>
  );
}

export function AlertsPage() {
  const user = useCurrentUser();
  const { locationId, currentLocation } = useLocationScope();
  const alerts = useAlerts(locationId);
  const updateAlert = useUpdateAlert();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const canResolve = user.role !== 'Manager';

  const setFilter = (patch: Partial<AlertFilterState>) => {
    const next = { ...filters, ...patch };
    const query = new URLSearchParams();
    if (next.tab !== 'Active') query.set('tab', next.tab);
    if (next.severity !== 'All') query.set('severity', next.severity);
    if (next.type !== 'All') query.set('type', next.type);
    setParams(query, { replace: true });
  };

  const all = alerts.data?.alerts ?? [];
  // Recomputed only when the data, tab or type changes (severity is applied below so its counts stay visible).
  const forTab = useMemo(
    () => filterByTabAndType(all, { tab: filters.tab, type: filters.type }),
    [all, filters.tab, filters.type],
  );
  const severityCounts = countBySeverity(forTab);
  const visible = filters.severity === 'All' ? forTab : forTab.filter((a) => a.severity === filters.severity);
  const groups = groupBySeverity(visible);
  const summary = alerts.data?.summary;

  const runAction = (alert: AlertView, action: AlertAction) => {
    updateAlert.mutate(
      { id: alert.id, status: action },
      {
        onSuccess: () =>
          toast.success(`${action === 'Resolved' ? 'Resolved' : 'Acknowledged'}: ${alert.productName} at ${alert.locationName}`),
        onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Could not update the alert. Please try again.'),
      },
    );
  };

  const pendingFor = (alert: AlertView): AlertAction | null =>
    updateAlert.isPending && updateAlert.variables?.id === alert.id ? updateAlert.variables.status : null;

  return (
    <>
      <PageHeader
        title="Alerts"
        description={`Stock problems that need attention · ${currentLocation?.name ?? 'All locations'}`}
      />

      <section aria-label="Alert summary" className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <SummaryCard label="Open" value={summary?.open} loading={alerts.isPending} />
        <SummaryCard label="Acknowledged" value={summary?.acknowledged} loading={alerts.isPending} />
        <SummaryCard label="High severity" value={summary?.high} tone="text-red-700" loading={alerts.isPending} />
        <SummaryCard label="Medium severity" value={summary?.medium} tone="text-amber-700" loading={alerts.isPending} />
        <SummaryCard label="Low severity" value={summary?.low} loading={alerts.isPending} />
      </section>
      <p className="mt-2 text-xs text-slate-500">Severity counts include open and acknowledged alerts.</p>

      {!canResolve && (
        <p className="mt-4 flex items-start gap-2 rounded-lg border border-primary-100 bg-primary-50 px-3 py-2 text-sm text-primary-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          You can acknowledge alerts for your store. Resolving alerts is done by Inventory Planners and the Operations Head.
        </p>
      )}

      <details className="mt-4 rounded-card border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-card">
        <summary className="cursor-pointer select-none font-medium text-slate-900">How are alerts created?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><strong>Out of stock</strong> (High): nothing available to sell.</li>
          <li><strong>Low stock</strong>: available is at or below the reorder point. High if at or below half of it, otherwise Medium.</li>
          <li><strong>Overstock</strong>: on hand is above max stock. Medium if more than 1.5× max, otherwise Low.</li>
          <li>The server re-checks every item every 5 minutes. When a problem clears, its alert is resolved automatically.</li>
          <li>After you resolve an alert, the same problem on that item isn’t raised again for 24 hours (time for the reorder to arrive). A worse problem, like low stock becoming out of stock, is still raised right away.</li>
        </ul>
      </details>

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="overflow-x-auto">
            <SegmentedControl<AlertTab>
              label="Alert status"
              value={filters.tab}
              onChange={(tab) => setFilter({ tab })}
              options={ALERT_TABS.map((tab) => ({ value: tab, label: `${tab} (${tabCount(all, tab)})` }))}
            />
          </div>
          <SegmentedControl<AlertSeverity | 'All'>
            label="Severity"
            value={filters.severity}
            onChange={(severity) => setFilter({ severity })}
            options={[
              { value: 'All', label: `All (${forTab.length})` },
              ...SEVERITY_ORDER.map((s) => ({ value: s, label: `${SEVERITY_META[s].label} (${severityCounts[s]})` })),
            ]}
          />
        </div>
        <SelectField
          label="Alert type"
          hideLabel
          value={filters.type}
          onChange={(e) => setFilter({ type: e.target.value as AlertType | 'All' })}
          containerClassName="w-full sm:w-56"
        >
          <option value="All">All alert types</option>
          {ALERT_TYPES.map((t) => (
            <option key={t} value={t}>
              {ALERT_TYPE_META[t].label}
            </option>
          ))}
        </SelectField>
      </div>

      <p className="sr-only" aria-live="polite">
        {alerts.data ? `${visible.length} alerts shown` : ''}
      </p>

      {/* List */}
      <div className="mt-4 space-y-6">
        {alerts.isPending ? (
          <Card aria-busy="true">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex gap-3 border-b border-slate-100 p-5 last:border-0">
                <Skeleton className="h-9 w-9" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </Card>
        ) : alerts.isError ? (
          <Card>
            <ErrorState message={alerts.error.message} onRetry={() => void alerts.refetch()} />
          </Card>
        ) : groups.length === 0 ? (
          <Card>
            {filters.tab === 'Active' && filters.severity === 'All' && filters.type === 'All' ? (
              <EmptyState icon={ShieldCheck} title="All clear" description="No stock problems need attention right now." />
            ) : (
              <EmptyState icon={BellOff} title="No alerts match these filters" description="Try another status tab, severity or alert type." />
            )}
          </Card>
        ) : (
          groups.map((group) => {
            const { icon: Icon, label } = SEVERITY_META[group.severity];
            const headingId = `severity-${group.severity}`;
            return (
              <section key={group.severity} aria-labelledby={headingId}>
                <h2 id={headingId} className="mb-2 flex items-center gap-2 text-section text-slate-900">
                  <Icon className="h-5 w-5 text-slate-500" aria-hidden="true" />
                  {label} severity
                  <span className="text-sm font-normal tabular-nums text-slate-500">({group.alerts.length})</span>
                </h2>
                <Card className="overflow-hidden">
                  <ul className="divide-y divide-slate-100">
                    {group.alerts.map((alert) => (
                      <AlertRow
                        key={alert.id}
                        alert={alert}
                        canResolve={canResolve}
                        pendingAction={pendingFor(alert)}
                        onAction={runAction}
                      />
                    ))}
                  </ul>
                </Card>
              </section>
            );
          })
        )}
      </div>
    </>
  );
}
