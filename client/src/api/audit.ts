/**
 * api/audit.ts
 * The activity log (who did what, when). Planners and the Ops Head only.
 */
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';

export interface AuditEntry {
  id: number;
  at: string;
  userName: string;
  role: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  details: Record<string, unknown> | null;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function useAuditLog(params: { action?: string; page: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['audit', params.action ?? 'all', params.page, params.pageSize ?? 25],
    queryFn: ({ signal }) =>
      apiFetch<Paged<AuditEntry>>('/audit', { query: { pageSize: 25, ...params }, signal }),
  });
}
