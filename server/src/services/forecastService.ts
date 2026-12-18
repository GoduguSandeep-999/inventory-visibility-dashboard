/**
 * services/forecastService.ts
 * Demand forecast for one product (Phase 2), per location in the user's scope, and applying
 * the suggested stock levels. The maths is in forecast.ts.
 *
 * History: units sold (Outbound) per day over the last 90 COMPLETE days (today is excluded,
 * because today's sales aren't finished yet). Nothing changes until a Planner or Operations
 * Head presses Apply: then the item's reorder point and max stock are updated, alerts are
 * re-checked and the change is recorded in the activity log.
 */
import { prisma } from '../db/prisma';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/AppError';
import { addDays, dayKey, startOfDay } from '../utils/dates';
import { syncAlertsForItems } from './alertService';
import { recordAudit } from './auditService';
import {
  FORECAST_HORIZON_DAYS,
  LEAD_TIME_DAYS,
  fitDemandModel,
  forecastDays,
  suggestLevels,
  type DemandDay,
  type SuggestedLevels,
} from './forecast';

export const HISTORY_DAYS = 90;

export interface LocationForecast {
  inventoryItemId: number;
  locationId: number;
  locationName: string;
  locationType: string;
  avgDailyDemand: number;
  forecastUnits: number;
  leadTimeDays: number;
  current: { reorderPoint: number; maxStock: number };
  suggested: SuggestedLevels | null;
}

export interface ProductForecast {
  productId: number;
  method: string;
  horizonDays: number;
  /** Actual daily sales for the last 28 days, then the forecast for the next 28 (scope total). */
  series: { date: string; actual: number | null; forecast: number | null }[];
  totalForecastUnits: number;
  locations: LocationForecast[];
}

const METHOD =
  'Weekday-seasonal moving average: last 28 days’ average sales × weekday pattern (90 days). ' +
  'Reorder point = lead-time demand + safety stock for a 95% service level.';

function historyWindow(now: Date) {
  const today = startOfDay(now);
  const start = addDays(today, -HISTORY_DAYS);
  const keys = Array.from({ length: HISTORY_DAYS }, (_, i) => addDays(start, i));
  return { today, start, keys };
}

async function loadItems(productId: number, locationId: number | undefined, inventoryItemId?: number) {
  return prisma.inventoryItem.findMany({
    where: { productId, ...(locationId !== undefined ? { locationId } : {}), ...(inventoryItemId ? { id: inventoryItemId } : {}) },
    select: {
      id: true,
      locationId: true,
      reorderPoint: true,
      maxStock: true,
      location: { select: { name: true, type: true } },
    },
    orderBy: { locationId: 'asc' },
  });
}

/** Daily units sold per location, oldest first, for the history window. */
async function dailySales(productId: number, locationIds: number[], now: Date) {
  const { today, start, keys } = historyWindow(now);
  const movements = await prisma.stockMovement.findMany({
    where: { productId, type: 'Outbound', locationId: { in: locationIds }, timestamp: { gte: start, lt: today } },
    select: { locationId: true, quantity: true, timestamp: true },
  });
  const index = new Map(keys.map((d, i) => [dayKey(d), i]));
  const byLocation = new Map<number, number[]>(locationIds.map((id) => [id, new Array<number>(HISTORY_DAYS).fill(0)]));
  for (const m of movements) {
    const i = index.get(dayKey(m.timestamp));
    const row = byLocation.get(m.locationId);
    if (i !== undefined && row) row[i] += -m.quantity;
  }
  const toHistory = (units: number[]): DemandDay[] => units.map((u, i) => ({ weekday: keys[i].getDay(), units: u }));
  return { keys, today, byLocation, toHistory };
}

function upcomingWeekdays(today: Date): { dates: Date[]; weekdays: number[] } {
  const dates = Array.from({ length: FORECAST_HORIZON_DAYS }, (_, i) => addDays(today, i));
  return { dates, weekdays: dates.map((d) => d.getDay()) };
}

export async function getProductForecast(productId: number, locationId: number | undefined, now = new Date()): Promise<ProductForecast> {
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) throw AppError.notFound('Product not found');
  const items = await loadItems(productId, locationId);
  if (items.length === 0) throw AppError.notFound('Product not found at this location');

  const { keys, today, byLocation, toHistory } = await dailySales(productId, items.map((i) => i.locationId), now);
  const { dates, weekdays } = upcomingWeekdays(today);

  const totalActual = new Array<number>(HISTORY_DAYS).fill(0);
  const totalForecast = new Array<number>(FORECAST_HORIZON_DAYS).fill(0);
  const locations: LocationForecast[] = items.map((item) => {
    const units = byLocation.get(item.locationId) ?? [];
    units.forEach((u, i) => (totalActual[i] += u));
    const model = fitDemandModel(toHistory(units));
    const upcoming = forecastDays(model, weekdays);
    upcoming.forEach((u, i) => (totalForecast[i] += u));
    const leadTimeDays = item.location.type === 'Warehouse' ? LEAD_TIME_DAYS.Warehouse : LEAD_TIME_DAYS.Store;
    return {
      inventoryItemId: item.id,
      locationId: item.locationId,
      locationName: item.location.name,
      locationType: item.location.type,
      avgDailyDemand: model.level,
      forecastUnits: Math.round(upcoming.reduce((s, v) => s + v, 0)),
      leadTimeDays,
      current: { reorderPoint: item.reorderPoint, maxStock: item.maxStock },
      suggested: suggestLevels(model, upcoming, leadTimeDays),
    };
  });

  const shownHistory = 28;
  const series = [
    ...keys.slice(-shownHistory).map((d, i) => ({
      date: dayKey(d),
      actual: totalActual[HISTORY_DAYS - shownHistory + i],
      forecast: null,
    })),
    ...dates.map((d, i) => ({ date: dayKey(d), actual: null, forecast: Math.round(totalForecast[i] * 10) / 10 })),
  ];

  return {
    productId,
    method: METHOD,
    horizonDays: FORECAST_HORIZON_DAYS,
    series,
    totalForecastUnits: Math.round(totalForecast.reduce((s, v) => s + v, 0)),
    locations,
  };
}

/** Writes the suggested levels to one inventory item. 404 outside scope, 409 when there's no demand. */
export async function applyForecastLevels(user: AuthUser, inventoryItemId: number, locationScope: number | undefined, now = new Date()) {
  const item = await prisma.inventoryItem.findFirst({
    where: { id: inventoryItemId, ...(locationScope !== undefined ? { locationId: locationScope } : {}) },
    select: { id: true, productId: true, locationId: true, product: { select: { name: true } } },
  });
  if (!item) throw AppError.notFound('Inventory item not found');
  const forecast = await getProductForecast(item.productId, item.locationId, now);
  const row = forecast.locations[0];
  if (!row.suggested) throw AppError.conflict('No sales in the last 90 days, so there is nothing to forecast');
  const { reorderPoint, maxStock } = row.suggested;

  return prisma.$transaction(async (tx) => {
    await tx.inventoryItem.update({ where: { id: item.id }, data: { reorderPoint, maxStock } });
    await syncAlertsForItems(tx, [item.id], now);
    await recordAudit(
      user,
      {
        action: 'inventory.applyForecast',
        entityType: 'InventoryItem',
        entityId: item.id,
        summary: `Applied forecast levels to ${item.product.name} at ${row.locationName}: reorder point ${row.current.reorderPoint} → ${reorderPoint}, max stock ${row.current.maxStock} → ${maxStock}`,
        details: { before: row.current, after: { reorderPoint, maxStock } },
      },
      tx,
    );
    return { inventoryItemId: item.id, before: row.current, after: { reorderPoint, maxStock } };
  });
}
