/**
 * pages/inventory/inventoryParams.ts
 * The Inventory explorer keeps its filters in the URL (?search=rice&status=Low&page=2).
 * That means a filtered view can be bookmarked or shared, and the back button works.
 * These two functions convert URL <-> filter state, ignoring anything invalid (a hand-edited
 * ?status=Banana falls back to "all statuses" instead of breaking the page).
 * Location is NOT in the URL: it comes from the global location switcher.
 */
import { INVENTORY_SORT_FIELDS, type InventorySortField } from '../../api/inventory';
import type { SortOrder, StockStatus } from '../../lib/types';

export const PAGE_SIZES = [20, 50, 100] as const;
const STATUSES: StockStatus[] = ['Healthy', 'Low', 'OutOfStock', 'Overstock'];

export interface InventoryUrlState {
  search: string;
  category: string;
  status: StockStatus | '';
  sort: InventorySortField;
  order: SortOrder;
  page: number;
  pageSize: number;
}

export const DEFAULT_INVENTORY_STATE: InventoryUrlState = {
  search: '',
  category: '',
  status: '',
  sort: 'productName',
  order: 'asc',
  page: 1,
  pageSize: 20,
};

const positiveInt = (value: string | null, fallback: number) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export function parseInventoryParams(params: URLSearchParams): InventoryUrlState {
  const status = STATUSES.find((s) => s === params.get('status')) ?? '';
  const sort = INVENTORY_SORT_FIELDS.find((f) => f === params.get('sort')) ?? DEFAULT_INVENTORY_STATE.sort;
  const pageSize = PAGE_SIZES.find((n) => n === Number(params.get('pageSize'))) ?? DEFAULT_INVENTORY_STATE.pageSize;
  return {
    search: params.get('search')?.slice(0, 100) ?? '',
    category: params.get('category') ?? '',
    status,
    sort,
    order: params.get('order') === 'desc' ? 'desc' : 'asc',
    page: positiveInt(params.get('page'), 1),
    pageSize,
  };
}

/** Only non-default values go into the URL, keeping it short and readable. */
export function toInventoryParams(state: InventoryUrlState): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of Object.keys(DEFAULT_INVENTORY_STATE) as (keyof InventoryUrlState)[]) {
    const value = state[key];
    if (value !== DEFAULT_INVENTORY_STATE[key] && value !== '') params.set(key, String(value));
  }
  return params;
}

export function hasActiveFilters(state: InventoryUrlState): boolean {
  return state.search !== '' || state.category !== '' || state.status !== '';
}
