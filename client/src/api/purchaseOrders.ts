/**
 * api/purchaseOrders.ts
 * Draft purchase orders: everything at or below its reorder point, minus what a suggested
 * transfer already covers, grouped by supplier. Downloadable as Excel or CSV.
 */
import { useQuery } from '@tanstack/react-query';
import { apiDownload, apiFetch } from '../lib/api';
import type { StockStatus } from '../lib/types';
import type { Scope } from './transfers';

export interface PurchaseOrderLine {
  productId: number;
  sku: string;
  productName: string;
  category: string;
  locationId: number;
  locationName: string;
  status: StockStatus;
  available: number;
  reorderPoint: number;
  quantity: number;
  unitCost: number;
  lineValue: number;
}

export interface SupplierOrder {
  supplier: string;
  totalUnits: number;
  totalValue: number;
  lines: PurchaseOrderLine[];
}

export interface PurchaseOrderDraft {
  generatedAt: string;
  totalUnits: number;
  totalValue: number;
  lineCount: number;
  suppliers: SupplierOrder[];
}

export interface PurchaseOrderFilters extends Scope {
  category?: string;
}

export function usePurchaseOrderDraft(filters: PurchaseOrderFilters) {
  return useQuery({
    queryKey: ['purchase-orders', 'draft', filters.locationId ?? 'all', filters.region ?? 'all', filters.category ?? 'all'],
    queryFn: ({ signal }) => apiFetch<PurchaseOrderDraft>('/purchase-orders/draft', { query: { ...filters }, signal }),
  });
}

export function downloadPurchaseOrderDraft(filters: PurchaseOrderFilters, format: 'xlsx' | 'csv'): Promise<void> {
  return apiDownload(`/purchase-orders/draft.${format}`, { ...filters }, `purchase-order-draft.${format}`);
}
