/**
 * api/transfers.ts
 * Suggested stock transfers (move surplus from one location to another that is short) and
 * the action that carries one out. A transfer changes stock, alerts and the dashboard, so a
 * successful transfer refreshes all of them.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { StockStatus } from '../lib/types';

export interface Scope {
  locationId?: number;
  region?: string;
}

export interface TransferSuggestion {
  id: string;
  productId: number;
  sku: string;
  productName: string;
  category: string;
  fromLocationId: number;
  fromLocationName: string;
  fromAvailable: number;
  fromStatus: StockStatus;
  toLocationId: number;
  toLocationName: string;
  toAvailable: number;
  toReorderPoint: number;
  toStatus: 'OutOfStock' | 'Low';
  quantity: number;
  unitCost: number;
  value: number;
  reason: string;
}

export interface TransferSuggestionList {
  items: TransferSuggestion[];
  summary: { count: number; units: number; value: number };
}

export interface TransferRequest {
  productId: number;
  fromLocationId: number;
  toLocationId: number;
  quantity: number;
}

export interface TransferResult extends TransferRequest {
  reference: string;
  movedAt: string;
}

export const transferKeys = {
  all: ['transfers'] as const,
  suggestions: (scope: Scope, limit?: number) =>
    ['transfers', 'suggestions', scope.locationId ?? 'all', scope.region ?? 'all', limit ?? 50] as const,
};

export function useTransferSuggestions(scope: Scope, limit = 50) {
  return useQuery({
    queryKey: transferKeys.suggestions(scope, limit),
    queryFn: ({ signal }) =>
      apiFetch<TransferSuggestionList>('/transfers/suggestions', { query: { ...scope, limit }, signal }),
  });
}

export function useCreateTransfer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TransferRequest) => apiFetch<TransferResult>('/transfers', { method: 'POST', body }),
    // Stock moved: every stock-derived number on screen may have changed.
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}
