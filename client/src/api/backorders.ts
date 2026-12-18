/**
 * api/backorders.ts
 * Backorders (Phase 2): customer orders waiting for stock, and fulfilling one by hand.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';

export interface Backorder {
  id: number;
  customerRef: string;
  status: 'Open' | 'Fulfilled';
  quantity: number;
  createdAt: string;
  fulfilledAt: string | null;
  ageDays: number;
  available: number;
  canFulfil: boolean;
  product: { id: number; sku: string; name: string; category: string; unitPrice: number };
  location: { id: number; name: string; type: string };
}

export interface BackorderList {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  summary: { open: number; openUnits: number; openValue: number; fulfilledLast30Days: number };
  backorders: Backorder[];
}

export interface BackorderQuery {
  locationId?: number;
  region?: string;
  status?: 'Open' | 'Fulfilled';
  productId?: number;
  page?: number;
  pageSize?: number;
}

export function useBackorders(query: BackorderQuery) {
  return useQuery({
    queryKey: ['backorders', query],
    queryFn: ({ signal }) => apiFetch<BackorderList>('/backorders', { query: { ...query }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useFulfilBackorder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiFetch<{ id: number; status: 'Fulfilled' }>(`/backorders/${id}/fulfil`, { method: 'POST' }),
    // Stock went down: refresh backorders, inventory, KPIs and alerts.
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}
