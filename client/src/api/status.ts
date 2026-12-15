/**
 * api/status.ts
 * How fresh the data is: when stock last moved or was imported. Re-checked every minute.
 */
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';

export interface DataFreshness {
  lastMovementAt: string | null;
  lastImportAt: string | null;
  lastUpdatedAt: string | null;
  minutesSinceUpdate: number | null;
  stale: boolean;
}

export function useDataFreshness() {
  return useQuery({
    queryKey: ['status', 'freshness'],
    queryFn: ({ signal }) => apiFetch<DataFreshness>('/status/freshness', { signal }),
    refetchInterval: 60_000,
  });
}
