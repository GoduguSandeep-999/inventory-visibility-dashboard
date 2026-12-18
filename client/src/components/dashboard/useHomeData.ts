/**
 * components/dashboard/useHomeData.ts
 * Data hooks for the Home page that need the region filter and the trend range (`days`),
 * which the shared api/dashboard.ts hooks don't take yet. Their query keys start with
 * 'dashboard', so invalidating dashboardKeys.all (Refresh button, alert updates, transfers)
 * refreshes them too. While a new range or scope loads, the previous data stays on screen.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { periodQuery, type Period } from '../../api/products';
import type { DashboardKpis, DashboardTrends } from '../../lib/types';

export interface HomeScope {
  locationId?: number;
  region?: string;
}

export const TREND_RANGES = [30, 60, 90] as const;
export type TrendRange = (typeof TREND_RANGES)[number];

export function useHomeKpis(scope: HomeScope) {
  return useQuery({
    queryKey: ['dashboard', 'home-kpis', scope.locationId ?? 'all', scope.region ?? 'all'],
    queryFn: ({ signal }) =>
      apiFetch<DashboardKpis>('/dashboard/kpis', { query: { locationId: scope.locationId, region: scope.region }, signal }),
  });
}

export function useHomeTrends(scope: HomeScope, period: Period) {
  return useQuery({
    queryKey: ['dashboard', 'home-trends', scope.locationId ?? 'all', scope.region ?? 'all', period],
    queryFn: ({ signal }) =>
      apiFetch<DashboardTrends>('/dashboard/trends', {
        query: { locationId: scope.locationId, region: scope.region, ...periodQuery(period) },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

export function errorMessage(error: unknown): string | null {
  return error instanceof Error ? error.message : error ? 'Could not load data.' : null;
}
