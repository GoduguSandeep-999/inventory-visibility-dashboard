/**
 * services/kpiCalculations.ts
 * The maths behind the dashboard KPI cards (pure functions, unit-tested).
 *
 *   - SKUs in stock:   distinct products with at least 1 unit on hand
 *   - Stock value:     Σ quantityOnHand × unitCost (valued at cost, the accounting norm)
 *   - Low / Out / Overstock counts: from the shared stock rules
 *   - Inventory turnover (annualised): how many times per year we sell through our stock
 *         turnover = (cost of goods sold in the period ÷ average stock value in the period)
 *                    × (365 ÷ period days)
 *     Higher = stock moves faster; low turnover means cash is sitting on shelves.
 *   - Stockout rate (Phase 2): share of stocked positions (product × location) that are out of
 *         stock, in percent, 1 decimal. 120 out of 2,253 positions -> 5.3%.
 *     Lower is better. It complements the out-of-stock COUNT, which grows with the range carried.
 *   - Change vs last period: this period's value minus the value one period (30 days) ago.
 */
import type { StockStatus } from '../domain/constants';
import { getStockStatus, type StockLevels } from './stockRules';

export interface ValuedLevels extends StockLevels {
  productId: number;
  unitCost: number;
}

export interface InventorySummary {
  skusInStock: number;
  stockValue: number;
  healthy: number;
  low: number;
  outOfStock: number;
  overstock: number;
}

const round = (value: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/** Out-of-stock positions as a percentage of all positions (0 when there are none). */
export function stockoutRate(outOfStock: number, positions: number): number {
  if (positions <= 0) return 0;
  return round((outOfStock / positions) * 100, 1);
}

export function summarizeInventory(items: ValuedLevels[]): InventorySummary {
  const skus = new Set<number>();
  const summary: InventorySummary = {
    skusInStock: 0,
    stockValue: 0,
    healthy: 0,
    low: 0,
    outOfStock: 0,
    overstock: 0,
  };

  for (const item of items) {
    if (item.quantityOnHand > 0) skus.add(item.productId);
    summary.stockValue += item.quantityOnHand * item.unitCost;
    const status = getStockStatus(item);
    if (status === 'Healthy') summary.healthy += 1;
    else if (status === 'Low') summary.low += 1;
    else if (status === 'OutOfStock') summary.outOfStock += 1;
    else summary.overstock += 1;
  }

  summary.skusInStock = skus.size;
  summary.stockValue = round(summary.stockValue, 2);
  return summary;
}

export interface KpiValue {
  value: number;
  previous: number;
  change: number;
  /** null when the previous value was 0 (a percentage change would be meaningless). */
  changePercent: number | null;
}

export function kpiChange(value: number, previous: number): KpiValue {
  return {
    value,
    previous,
    change: round(value - previous, 2),
    changePercent: previous === 0 ? null : round(((value - previous) / Math.abs(previous)) * 100, 1),
  };
}

export function inventoryTurnover(
  costOfGoodsSold: number,
  averageInventoryValue: number,
  periodDays: number,
): number {
  if (averageInventoryValue <= 0 || periodDays <= 0) return 0;
  return round((costOfGoodsSold / averageInventoryValue) * (365 / periodDays), 1);
}

export function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

export interface RiskFields {
  status: StockStatus;
  daysOfCover: number | null;
  avgDailyOutbound: number;
  available: number;
  reorderPoint: number;
}

/**
 * "Top at-risk items" ranking:
 *   1. Out of stock first, the fastest sellers among them first (they lose the most sales).
 *   2. Then Low items with the fewest days of cover (they'll run out soonest).
 *   3. Ties broken by how far below the reorder point the item is.
 * Healthy and overstocked items are never "at risk" of a stockout.
 */
export function rankAtRisk<T extends RiskFields>(rows: T[], limit = 5): T[] {
  const cover = (r: T): number => r.daysOfCover ?? Number.POSITIVE_INFINITY;
  const fillRatio = (r: T): number => (r.reorderPoint > 0 ? r.available / r.reorderPoint : 0);

  return rows
    .filter((r) => r.status === 'OutOfStock' || r.status === 'Low')
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'OutOfStock' ? -1 : 1;
      if (a.status === 'OutOfStock') return b.avgDailyOutbound - a.avgDailyOutbound;
      return cover(a) - cover(b) || fillRatio(a) - fillRatio(b);
    })
    .slice(0, limit);
}
