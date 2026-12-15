/**
 * services/analyticsService.ts
 * Two management views of the stock:
 *
 * 1. STOCK AGEING: how long current stock will last, and how much cash sits in slow stock.
 *    - Each item (except out-of-stock ones) goes into a bucket by its days of cover, the same
 *      number the Inventory page shows (available ÷ average daily sales over 30 days):
 *      0–7, 8–30, 31–60, 61–90, over 90 days, or "no sales in 30 days".
 *    - Tied-up value = stock value of items with over 90 days of cover or no sales.
 *    - DIO (days of inventory outstanding) for the whole scope:
 *          DIO = total stock value ÷ (cost of goods sold over the last 30 days ÷ 30)
 *      Example: ₹30,00,000 of stock, ₹3,00,000 sold at cost in 30 days (₹10,000/day) -> 300 days.
 *      null when nothing sold (no meaningful answer).
 *    - Slow movers: the 10 most valuable slow items, with when they last sold.
 *
 * 2. REGIONS: stock value, units and status counts per region (North, South, ...).
 */
import { prisma } from '../db/prisma';
import { addDays } from '../utils/dates';
import { costOfGoodsSold } from './dashboardService';
import { DEMAND_WINDOW_DAYS } from './inventoryMetrics';
import { loadInventoryRows, locationWhere, type InventoryRow, type LocationFilter } from './inventoryService';

const DAY_MS = 86_400_000;

/** Above this many days of cover, stock counts as slow ("tied up"). */
export const SLOW_COVER_DAYS = 90;
const SLOW_MOVER_LIMIT = 10;

export type AgingBucketKey = '0-7' | '8-30' | '31-60' | '61-90' | '90+' | 'no-sales';

export const AGING_BUCKETS: { key: AgingBucketKey; label: string; maxDays: number }[] = [
  { key: '0-7', label: '0–7 days', maxDays: 7 },
  { key: '8-30', label: '8–30 days', maxDays: 30 },
  { key: '31-60', label: '31–60 days', maxDays: 60 },
  { key: '61-90', label: '61–90 days', maxDays: 90 },
  { key: '90+', label: 'Over 90 days', maxDays: Number.POSITIVE_INFINITY },
  { key: 'no-sales', label: 'No sales (30 d)', maxDays: Number.NaN },
];

export interface AgingBucket {
  key: AgingBucketKey;
  label: string;
  items: number;
  value: number;
}

export interface SlowMover {
  productId: number;
  sku: string;
  productName: string;
  category: string;
  locationId: number;
  locationName: string;
  onHand: number;
  value: number;
  daysOfCover: number | null;
  lastSaleAt: string | null;
  daysSinceLastSale: number | null;
}

export interface AgingReport {
  dio: number | null;
  tiedUpValue: number;
  buckets: AgingBucket[];
  slowMovers: SlowMover[];
}

/** Which bucket an item belongs to, from its days of cover (null = no sales in 30 days). */
export function agingBucketFor(daysOfCover: number | null): AgingBucketKey {
  if (daysOfCover === null) return 'no-sales';
  return AGING_BUCKETS.find((b) => daysOfCover <= b.maxDays)?.key ?? '90+';
}

/** Slow = over 90 days of cover, or nothing sold in 30 days. */
export const isSlow = (row: Pick<InventoryRow, 'daysOfCover'>): boolean =>
  row.daysOfCover === null || row.daysOfCover > SLOW_COVER_DAYS;

/** DIO = stock value ÷ average daily cost of goods sold. null when nothing sold. */
export function daysOfInventory(stockValue: number, cogs: number, days = DEMAND_WINDOW_DAYS): number | null {
  if (cogs <= 0 || days <= 0) return null;
  return Math.round((stockValue / (cogs / days)) * 10) / 10;
}

/** Latest sale (Outbound movement) per product+location, in one grouped query. */
async function lastSales(locations: LocationFilter, productIds: number[]): Promise<Map<string, Date>> {
  if (productIds.length === 0) return new Map();
  const groups = await prisma.stockMovement.groupBy({
    by: ['productId', 'locationId'],
    where: { type: 'Outbound', productId: { in: productIds }, ...locationWhere(locations) },
    _max: { timestamp: true },
  });
  const result = new Map<string, Date>();
  for (const g of groups) {
    if (g._max.timestamp) result.set(`${g.productId}:${g.locationId}`, g._max.timestamp);
  }
  return result;
}

export async function getAgingReport(locations: LocationFilter, now = new Date()): Promise<AgingReport> {
  const rows = await loadInventoryRows({ locationId: locations }, now);
  const unitCost = new Map(rows.map((r) => [r.productId, r.unitCost]));
  const cogs = await costOfGoodsSold(locations, unitCost, addDays(now, -DEMAND_WINDOW_DAYS), now);
  const totalValue = rows.reduce((sum, r) => sum + r.stockValue, 0);

  const buckets = new Map<AgingBucketKey, AgingBucket>(
    AGING_BUCKETS.map((b) => [b.key, { key: b.key, label: b.label, items: 0, value: 0 }]),
  );
  const slow: InventoryRow[] = [];
  for (const row of rows) {
    if (row.status === 'OutOfStock') continue;
    const bucket = buckets.get(agingBucketFor(row.daysOfCover));
    if (bucket) {
      bucket.items += 1;
      bucket.value += row.stockValue;
    }
    if (isSlow(row)) slow.push(row);
  }

  const top = slow.sort((a, b) => b.stockValue - a.stockValue).slice(0, SLOW_MOVER_LIMIT);
  const lastSale = await lastSales(locations, [...new Set(top.map((r) => r.productId))]);

  return {
    dio: daysOfInventory(totalValue, cogs),
    tiedUpValue: Math.round(slow.reduce((sum, r) => sum + r.stockValue, 0)),
    buckets: [...buckets.values()].map((b) => ({ ...b, value: Math.round(b.value) })),
    slowMovers: top.map((r) => {
      const last = lastSale.get(`${r.productId}:${r.locationId}`) ?? null;
      return {
        productId: r.productId,
        sku: r.sku,
        productName: r.productName,
        category: r.category,
        locationId: r.locationId,
        locationName: r.locationName,
        onHand: r.quantityOnHand,
        value: r.stockValue,
        daysOfCover: r.daysOfCover,
        lastSaleAt: last ? last.toISOString() : null,
        daysSinceLastSale: last ? Math.max(0, Math.floor((now.getTime() - last.getTime()) / DAY_MS)) : null,
      };
    }),
  };
}

// ─── Regions ───

export interface RegionSummary {
  region: string;
  locations: number;
  value: number;
  units: number;
  healthy: number;
  low: number;
  outOfStock: number;
  overstock: number;
}

export async function getRegionSummary(locationId: number | undefined): Promise<{ regions: RegionSummary[] }> {
  const [locations, rows] = await Promise.all([
    prisma.location.findMany({
      where: locationId !== undefined ? { id: locationId } : {},
      select: { id: true, region: true },
    }),
    loadInventoryRows({ locationId }),
  ]);

  const regionOf = new Map(locations.map((l) => [l.id, l.region]));
  const byRegion = new Map<string, RegionSummary>();
  for (const l of locations) {
    const summary =
      byRegion.get(l.region) ??
      { region: l.region, locations: 0, value: 0, units: 0, healthy: 0, low: 0, outOfStock: 0, overstock: 0 };
    summary.locations += 1;
    byRegion.set(l.region, summary);
  }
  for (const row of rows) {
    const summary = byRegion.get(regionOf.get(row.locationId) ?? '');
    if (!summary) continue;
    summary.value += row.stockValue;
    summary.units += row.quantityOnHand;
    if (row.status === 'Healthy') summary.healthy += 1;
    else if (row.status === 'Low') summary.low += 1;
    else if (row.status === 'OutOfStock') summary.outOfStock += 1;
    else summary.overstock += 1;
  }

  return {
    regions: [...byRegion.values()]
      .map((r) => ({ ...r, value: Math.round(r.value) }))
      .sort((a, b) => b.value - a.value || a.region.localeCompare(b.region)),
  };
}
