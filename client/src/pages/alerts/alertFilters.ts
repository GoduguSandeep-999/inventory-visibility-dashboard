/**
 * pages/alerts/alertFilters.ts
 * Filtering and grouping for the Alerts center (pure functions, unit-tested).
 *   - "Active" means Open + Acknowledged: everything still needing attention.
 *   - Alerts are grouped by severity (High -> Medium -> Low); inside each group the API's order
 *     is kept (Open before Acknowledged, newest first).
 */
import type { AlertSeverity, AlertType, AlertView } from '../../lib/types';

export const ALERT_TABS = ['Active', 'Open', 'Acknowledged', 'Resolved', 'All'] as const;
export type AlertTab = (typeof ALERT_TABS)[number];

export interface AlertFilterState {
  tab: AlertTab;
  severity: AlertSeverity | 'All';
  type: AlertType | 'All';
}

export function matchesTab(alert: AlertView, tab: AlertTab): boolean {
  switch (tab) {
    case 'Active':
      return alert.status !== 'Resolved';
    case 'All':
      return true;
    default:
      return alert.status === tab;
  }
}

/** Alerts for the chosen tab and type (severity is applied separately, so its counts stay visible). */
export function filterByTabAndType(alerts: AlertView[], state: Omit<AlertFilterState, 'severity'>): AlertView[] {
  return alerts.filter((a) => matchesTab(a, state.tab) && (state.type === 'All' || a.type === state.type));
}

export function countBySeverity(alerts: AlertView[]): Record<AlertSeverity, number> {
  const counts: Record<AlertSeverity, number> = { High: 0, Medium: 0, Low: 0 };
  for (const a of alerts) counts[a.severity] += 1;
  return counts;
}

export function groupBySeverity(alerts: AlertView[]): { severity: AlertSeverity; alerts: AlertView[] }[] {
  return (['High', 'Medium', 'Low'] as const)
    .map((severity) => ({ severity, alerts: alerts.filter((a) => a.severity === severity) }))
    .filter((group) => group.alerts.length > 0);
}

export function tabCount(alerts: AlertView[], tab: AlertTab): number {
  return alerts.filter((a) => matchesTab(a, tab)).length;
}
