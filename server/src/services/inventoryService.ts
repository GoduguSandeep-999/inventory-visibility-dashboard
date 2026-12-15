/**
 * services/inventoryService.ts
 * Builds "inventory rows": one row per product per location, enriched with everything the
 * UI needs (available, status, stock value, average daily sales, days of cover, suggested
 * reorder quantity). The Inventory explorer, CSV export, dashboard, product page and AI
 * assistant all use these rows, so the numbers always match across pages.
 *
 * Design note: status depends on comparing columns with arithmetic (onHand - reserved vs
 * reorderPoint), which Prisma can't express in a `where`. With a few hundred rows we load the
 * scoped rows and filter/sort/paginate in memory: simple and fast. With hundreds of thousands
 * of rows you would move this into SQL (a view or raw query) instead.
 */
import { prisma } from '../db/prisma';
import { LOCATION_TYPES, type LocationType, type StockStatus } from '../domain/constants';
import { addDays } from '../utils/dates';
import {
  averageDailyOutbound,
  daysOfCover,
  DEMAND_WINDOW_DAYS,
  suggestedReorderQuantity,
} from './inventoryMetrics';
import { availableQuantity, getStockStatus } from './stockRules';

export interface InventoryRow {
  id: number;
  productId: number;
  sku: string;
  productName: string;
  category: string;
  supplier: string;
  locationId: number;
  locationName: string;
  locationType: LocationType;
  quantityOnHand: number;
  quantityReserved: number;
  available: number;
  reorderPoint: number;
  maxStock: number;
  unitCost: number;
  unitPrice: number;
  stockValue: number;
  status: StockStatus;
  avgDailyOutbound: number;
  daysOfCover: number | null;
  suggestedReorderQty: number;
  lastUpdated: Date;
}

/**
 * Which locations to include: one id, a list of ids (e.g. every location in a region; an
 * empty list matches nothing), or undefined for all locations.
 */
export type LocationFilter = number | number[] | undefined;

/** Prisma `where` fragment for a LocationFilter on a model with a locationId column. */
export function locationWhere(filter: LocationFilter): { locationId?: number | { in: number[] } } {
  if (filter === undefined) return {};
  return typeof filter === 'number' ? { locationId: filter } : { locationId: { in: filter } };
}

export interface RowScope {
  locationId?: LocationFilter;
  productId?: number;
  category?: string;
}

const toLocationType = (value: string): LocationType =>
  LOCATION_TYPES.find((t) => t === value) ?? 'Store';

/** Load enriched rows for the given scope (location / product / category filters). */
export async function loadInventoryRows(scope: RowScope, now = new Date()): Promise<InventoryRow[]> {
  const locationFilter = locationWhere(scope.locationId);
  const productFilter = scope.productId !== undefined ? { productId: scope.productId } : {};

  const [items, outboundTotals] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: {
        ...locationFilter,
        ...productFilter,
        ...(scope.category ? { product: { category: scope.category } } : {}),
      },
      include: { product: true, location: true },
    }),
    // Units sold per product+location in the last 30 days, in ONE grouped query.
    prisma.stockMovement.groupBy({
      by: ['productId', 'locationId'],
      where: {
        type: 'Outbound',
        timestamp: { gte: addDays(now, -DEMAND_WINDOW_DAYS) },
        ...locationFilter,
        ...productFilter,
      },
      _sum: { quantity: true },
    }),
  ]);

  // Outbound quantities are stored as negatives, so flip the sign to get units sold.
  const soldByKey = new Map<string, number>();
  for (const group of outboundTotals) {
    soldByKey.set(`${group.productId}:${group.locationId}`, -(group._sum.quantity ?? 0));
  }

  return items.map((item) => {
    const avgDaily = averageDailyOutbound(soldByKey.get(`${item.productId}:${item.locationId}`) ?? 0);
    const available = availableQuantity(item);
    return {
      id: item.id,
      productId: item.productId,
      sku: item.product.sku,
      productName: item.product.name,
      category: item.product.category,
      supplier: item.product.supplier,
      locationId: item.locationId,
      locationName: item.location.name,
      locationType: toLocationType(item.location.type),
      quantityOnHand: item.quantityOnHand,
      quantityReserved: item.quantityReserved,
      available,
      reorderPoint: item.reorderPoint,
      maxStock: item.maxStock,
      unitCost: item.product.unitCost,
      unitPrice: item.product.unitPrice,
      stockValue: Math.round(item.quantityOnHand * item.product.unitCost * 100) / 100,
      status: getStockStatus(item),
      avgDailyOutbound: avgDaily,
      daysOfCover: daysOfCover(available, avgDaily),
      suggestedReorderQty: suggestedReorderQuantity(item),
      lastUpdated: item.lastUpdated,
    };
  });
}

// ─── Filtering, sorting, pagination for the Inventory explorer ───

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
  locationId?: LocationFilter;
  category?: string;
  status?: StockStatus;
  search?: string;
  sort: InventorySortField;
  order: 'asc' | 'desc';
}

/** Sorting by status puts the most urgent first: Out, Low, Overstock, Healthy. */
const STATUS_ORDER: Record<StockStatus, number> = { OutOfStock: 0, Low: 1, Overstock: 2, Healthy: 3 };

function sortValue(row: InventoryRow, field: InventorySortField): string | number {
  switch (field) {
    case 'status':
      return STATUS_ORDER[row.status];
    case 'daysOfCover':
      return row.daysOfCover ?? Number.POSITIVE_INFINITY; // "no sales" sorts as the most cover
    case 'lastUpdated':
      return row.lastUpdated.getTime();
    default:
      return row[field];
  }
}

export async function queryInventory(filters: InventoryFilters): Promise<InventoryRow[]> {
  const rows = await loadInventoryRows({ locationId: filters.locationId, category: filters.category });
  const search = filters.search?.trim().toLowerCase();

  const filtered = rows.filter(
    (row) =>
      (!filters.status || row.status === filters.status) &&
      (!search ||
        row.productName.toLowerCase().includes(search) ||
        row.sku.toLowerCase().includes(search)),
  );

  const direction = filters.order === 'desc' ? -1 : 1;
  return filtered.sort((a, b) => {
    const va = sortValue(a, filters.sort);
    const vb = sortValue(b, filters.sort);
    const primary =
      typeof va === 'string' && typeof vb === 'string'
        ? va.localeCompare(vb)
        : Number(va) - Number(vb) || 0;
    // Stable tie-breakers so pages never shuffle between requests.
    return (
      primary * direction ||
      a.productName.localeCompare(b.productName) ||
      a.locationName.localeCompare(b.locationName)
    );
  });
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function paginate<T>(rows: T[], page: number, pageSize: number): Page<T> {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const start = (page - 1) * pageSize;
  return {
    items: rows.slice(start, start + pageSize),
    page,
    pageSize,
    total: rows.length,
    totalPages,
  };
}
