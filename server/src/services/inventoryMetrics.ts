/**
 * services/inventoryMetrics.ts
 * Planning numbers shown on the Inventory and Product pages (pure functions, unit-tested).
 *
 * DAYS OF COVER answers "how long will current stock last?"
 *     days of cover = available stock ÷ average daily outbound (sales)
 *   Average daily outbound uses the last 30 days. If nothing sold in that time, cover is
 *   "unlimited", which we return as null (shown as "—" in the UI) instead of dividing by zero.
 *   Example: 120 available, selling 8/day -> 15 days of cover.
 *
 * SUGGESTED REORDER QUANTITY answers "how much should I order now?"
 *   Only when the item is at or below its reorder point (Low / Out of Stock):
 *     order enough to bring available stock back up to maxStock,
 *     rounded DOWN to whole supplier packs of 5 (so we don't overshoot into Overstock),
 *     but always at least one pack.
 *   Example: max 200, available 37 -> 163 needed -> 160 (32 packs of 5).
 */
import { availableQuantity, type StockLevels } from './stockRules';

/** How many days of sales history the averages use. */
export const DEMAND_WINDOW_DAYS = 30;

/** Suppliers ship in packs of this many units. */
export const REORDER_PACK_SIZE = 5;

export function averageDailyOutbound(totalOutboundUnits: number, days = DEMAND_WINDOW_DAYS): number {
  if (days <= 0 || totalOutboundUnits <= 0) return 0;
  return Math.round((totalOutboundUnits / days) * 100) / 100;
}

export function daysOfCover(available: number, avgDailyOutbound: number): number | null {
  if (avgDailyOutbound <= 0) return null;
  return Math.round((available / avgDailyOutbound) * 10) / 10;
}

export function suggestedReorderQuantity(levels: StockLevels): number {
  const available = availableQuantity(levels);
  if (available > levels.reorderPoint) return 0;
  const needed = levels.maxStock - available;
  if (needed <= 0) return 0;
  return Math.max(REORDER_PACK_SIZE, Math.floor(needed / REORDER_PACK_SIZE) * REORDER_PACK_SIZE);
}
