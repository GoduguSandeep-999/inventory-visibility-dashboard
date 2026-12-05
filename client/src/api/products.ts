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

export function useProductMovements(productId: number, locationId: number | undefined, days: number) {
  return useQuery({
    queryKey: ['product', productId, locationId ?? 'all', 'movements', days],
    queryFn: ({ signal }) =>
      apiFetch<ProductMovements>(`/products/${productId}/movements`, { query: { locationId, days }, signal }),
    enabled: Number.isInteger(productId) && productId > 0,
    placeholderData: keepPreviousData,
  });
}
