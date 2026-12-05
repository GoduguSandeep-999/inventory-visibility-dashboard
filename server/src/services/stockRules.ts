/**
 * services/stockRules.ts
 * The business rules that decide whether stock is Healthy, Low, Out of Stock or Overstock,
 * and which alert (if any) that should raise. These are PURE functions: numbers in,
 * answer out, no database. That makes them easy to unit-test and lets the seed script,
 * the alert generator, the inventory API and the AI assistant all share exactly the
 * same definitions.
 *
 * Key idea: "available" stock = on hand - reserved. Units reserved for open orders are
 * still on the shelf but can't be sold again, so shortage rules use AVAILABLE stock.
 * Overstock is about space and cash tied up, so it uses ON-HAND stock.
 */
import type { AlertSeverity, AlertType, StockStatus } from '../domain/constants';

/** The four numbers every rule needs. Matches the InventoryItem columns. */
export interface StockLevels {
  quantityOnHand: number;
  quantityReserved: number;
  reorderPoint: number;
  maxStock: number;
}

/** Units we can actually promise to a new customer. Never negative. */
export function availableQuantity(levels: StockLevels): number {
  return Math.max(0, levels.quantityOnHand - levels.quantityReserved);
}

/**
 * Classify an item. The checks run in priority order:
 *   1. OutOfStock: nothing available to sell
 *   2. Low:        available is at or below the reorder point (time to reorder)
 *   3. Overstock:  on hand is above the maximum we want to hold
 *   4. Healthy:    everything else
 */
export function getStockStatus(levels: StockLevels): StockStatus {
  const available = availableQuantity(levels);
  if (available === 0) return 'OutOfStock';
  if (available <= levels.reorderPoint) return 'Low';
  if (levels.quantityOnHand > levels.maxStock) return 'Overstock';
  return 'Healthy';
}

/** Each non-healthy status maps to exactly one alert type. Healthy raises no alert. */
export function alertTypeForStatus(status: StockStatus): AlertType | null {
  switch (status) {
    case 'OutOfStock':
      return 'OutOfStock';
    case 'Low':
      return 'LowStock';
    case 'Overstock':
      return 'Overstock';
    case 'Healthy':
      return null;
  }
}

/**
 * How urgent an alert is:
 *   - OutOfStock -> High (we are losing sales right now)
 *   - LowStock   -> High if available is at or below HALF the reorder point
 *                   (likely to run out before a new order arrives), otherwise Medium
 *   - Overstock  -> Medium if on hand is more than 1.5x the max (lots of cash tied up),
 *                   otherwise Low (costly, but not urgent)
 */
export function alertSeverity(levels: StockLevels, type: AlertType): AlertSeverity {
  switch (type) {
    case 'OutOfStock':
      return 'High';
    case 'LowStock':
      return availableQuantity(levels) <= levels.reorderPoint / 2 ? 'High' : 'Medium';
    case 'Overstock':
      return levels.quantityOnHand > levels.maxStock * 1.5 ? 'Medium' : 'Low';
  }
}

/** Convenience: the alert an item should have right now, or null if it is healthy. */
export function evaluateAlert(
  levels: StockLevels,
): { type: AlertType; severity: AlertSeverity } | null {
  const type = alertTypeForStatus(getStockStatus(levels));
  return type ? { type, severity: alertSeverity(levels, type) } : null;
}
