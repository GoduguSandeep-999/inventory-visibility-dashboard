/**
 * api/inventory.ts
 * Data hooks for the Inventory explorer.
 * `placeholderData: keepPreviousData` keeps the current rows on screen while the next page
 * or filter loads, so the table doesn't flash empty on every click.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiDownload, apiFetch } from '../lib/api';
import type { InventoryRow, Page, SortOrder, StockStatus } from '../lib/types';

/** Must match INVENTORY_SORT_FIELDS on the server. */
export const INVENTORY_SORT_FIELDS = [
  'productName',
  'sku',
  'category',
  'locationName',
  'quantityOnHand',
  'available',
  'stockValue',
  'daysOfCover',
  'status',
  'lastUpdated',
] as const;
export type InventorySortField = (typeof INVENTORY_SORT_FIELDS)[number];

export interface InventoryFilters {
  search?: string;
  locationId?: number;
  category?: string;
  status?: StockStatus;
  sort: InventorySortField;
  order: SortOrder;
}

export interface InventoryQuery extends InventoryFilters {
  page: number;
  pageSize: number;
}

export function useInventory(query: InventoryQuery) {
  return useQuery({
    queryKey: ['inventory', query],
    queryFn: ({ signal }) => apiFetch<Page<InventoryRow>>('/inventory', { query: { ...query }, signal }),
    placeholderData: keepPreviousData,
  });
}

/** Downloads the CURRENT filtered view (all pages) as CSV. */
export function exportInventoryCsv(filters: InventoryFilters): Promise<void> {
  return apiDownload('/inventory/export', { ...filters }, 'inventory.csv');
}
