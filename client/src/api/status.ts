/**
 * api/status.ts
 * How fresh the data is: when stock last moved or was imported, and (Phase 2) when the ERP/WMS
 * data sync last succeeded. Re-checked every minute.
 */
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';

export interface DataFreshness {
  lastMovementAt: string | null;
  lastImportAt: string | null;
  lastUpdatedAt: string | null;
  minutesSinceUpdate: number | null;
  stale: boolean;
  /** false when the data sync is switched off (the demo default). */
  syncEnabled: boolean;
  lastSyncAt: string | null;
  minutesSinceSync: number | null;
  syncStaleAfterMinutes: number;
  /** The sync is on and has not succeeded for longer than syncStaleAfterMinutes. */
  syncStale: boolean;
}

export function useDataFreshness() {
  return useQuery({
    queryKey: ['status', 'freshness'],
    queryFn: ({ signal }) => apiFetch<DataFreshness>('/status/freshness', { signal }),
    refetchInterval: 60_000,
  });
}
