/**
 * api/products.ts
 * Data hooks for the Product detail page: the product with its stock per location, and its
 * movement history (30/60/90 days).
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { ProductDetail, ProductMovements } from '../lib/types';

export function useProduct(productId: number, locationId?: number) {
  return useQuery({
    queryKey: ['product', productId, locationId ?? 'all'],
    queryFn: ({ signal }) =>
      apiFetch<ProductDetail>(`/products/${productId}`, { query: { locationId }, signal }),
    enabled: Number.isInteger(productId) && productId > 0,
  });
}

/** A chart period: the last N days, or a custom from/to range (Phase 2). */
export type Period = number | { from: string; to: string };

export function periodQuery(period: Period): { days?: number; from?: string; to?: string } {
  return typeof period === 'number' ? { days: period } : { from: period.from, to: period.to };
}

export function useProductMovements(productId: number, locationId: number | undefined, period: Period) {
  return useQuery({
    queryKey: ['product', productId, locationId ?? 'all', 'movements', period],
    queryFn: ({ signal }) =>
      apiFetch<ProductMovements>(`/products/${productId}/movements`, { query: { locationId, ...periodQuery(period) }, signal }),
    enabled: Number.isInteger(productId) && productId > 0,
    placeholderData: keepPreviousData,
  });
}
