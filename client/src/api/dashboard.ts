/**
 * api/dashboard.ts
 * Data hooks for the Dashboard page. The locationId is part of the query key, so switching
 * location fetches that location's numbers, and switching back is instant (cached).
 */
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { DashboardKpis, DashboardTrends } from '../lib/types';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  kpis: (locationId?: number) => ['dashboard', 'kpis', locationId ?? 'all'] as const,
  trends: (locationId?: number) => ['dashboard', 'trends', locationId ?? 'all'] as const,
};

export function useDashboardKpis(locationId?: number) {
  return useQuery({
    queryKey: dashboardKeys.kpis(locationId),
    queryFn: ({ signal }) => apiFetch<DashboardKpis>('/dashboard/kpis', { query: { locationId }, signal }),
  });
}

export function useDashboardTrends(locationId?: number) {
  return useQuery({
    queryKey: dashboardKeys.trends(locationId),
    queryFn: ({ signal }) => apiFetch<DashboardTrends>('/dashboard/trends', { query: { locationId }, signal }),
  });
}
