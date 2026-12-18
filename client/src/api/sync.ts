/**
 * api/sync.ts
 * The ERP/WMS data sync (Phase 2): settings, run history, rejected rows, and "Sync now".
 * Planner and Operations Head only (the server returns 403 to Store Managers).
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';

export interface SyncStatus {
  enabled: boolean;
  source: 'off' | 'simulated' | 'http';
  intervalMinutes: number;
  staleAfterMinutes: number;
  running: boolean;
  lastSuccessAt: string | null;
}

export interface SyncRun {
  id: number;
  source: string;
  status: 'Running' | 'Succeeded' | 'Failed';
  startedAt: string;
  finishedAt: string | null;
  rowsRead: number;
  rowsApplied: number;
  rowsSkipped: number;
  rowsRejected: number;
  error: string | null;
}

export interface SyncRejection {
  id: number;
  runId: number;
  reference: string;
  /** The source row as JSON text. */
  row: string;
  reason: string;
  createdAt: string;
}

interface PageOf {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface SyncRunResult {
  id: number;
  status: 'Succeeded' | 'Failed';
  rowsRead: number;
  rowsApplied: number;
  rowsSkipped: number;
  rowsRejected: number;
  backordersFulfilled: number;
  error: string | null;
}

export function useSyncStatus() {
  return useQuery({
    queryKey: ['sync', 'status'],
    queryFn: ({ signal }) => apiFetch<SyncStatus>('/sync/status', { signal }),
    refetchInterval: 60_000,
  });
}

export function useSyncRuns(page: number) {
  return useQuery({
    queryKey: ['sync', 'runs', page],
    queryFn: ({ signal }) => apiFetch<PageOf & { runs: SyncRun[] }>('/sync/runs', { query: { page, pageSize: 15 }, signal }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

export function useSyncRejections(page: number) {
  return useQuery({
    queryKey: ['sync', 'rejections', page],
    queryFn: ({ signal }) =>
      apiFetch<PageOf & { rejections: SyncRejection[] }>('/sync/rejections', { query: { page, pageSize: 10 }, signal }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

export function useRunSync() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<SyncRunResult>('/sync/run', { method: 'POST' }),
    // New stock changes everything: KPIs, inventory, alerts, freshness.
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}
