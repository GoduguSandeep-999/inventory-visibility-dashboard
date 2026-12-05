/**
 * api/alerts.ts
 * Data hooks for the Alerts center.
 *   - useAlerts: every alert in the user's location scope (a few hundred at most), plus summary
 *     counts. The page filters by tab/severity/type in the browser, so switching filters is instant.
 *   - useUpdateAlert: acknowledge or resolve one alert. On success it refreshes the alert list,
 *     the sidebar badge and the dashboard, since all of them show alert-related numbers.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { AlertList, AlertStatus, AlertView } from '../lib/types';
import { dashboardKeys } from './dashboard';

export const alertKeys = {
  all: ['alerts'] as const,
  list: (locationId?: number) => ['alerts', locationId ?? 'all'] as const,
};

export function useAlerts(locationId?: number) {
  return useQuery({
    queryKey: alertKeys.list(locationId),
    queryFn: ({ signal }) => apiFetch<AlertList>('/alerts', { query: { locationId }, signal }),
  });
}

export type AlertAction = Exclude<AlertStatus, 'Open'>;

export function useUpdateAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: AlertAction }) =>
      apiFetch<AlertView>(`/alerts/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: alertKeys.all });
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}
