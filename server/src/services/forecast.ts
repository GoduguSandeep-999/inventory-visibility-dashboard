/**
 * services/forecast.ts
 * Demand forecasting (Phase 2): pure functions, unit-tested. No database access.
 *
 * METHOD: weekday-seasonal moving average. Simple, explainable and good enough for daily retail
 * demand with a weekly pattern (stores sell more at weekends).
 *   1. level            = average units sold per day over the last 28 complete days
 *   2. weekday index    = average sales on that weekday ÷ average sales on all days (90 days),
 *                         e.g. Saturday 1.4 = Saturdays sell 40% more than an average day
 *   3. forecast(day)    = level × weekday index of that day
 *   4. error (sigma)    = root mean square of (actual - forecast) over the last 28 days
 *
 * SUGGESTED STOCK LEVELS from the forecast:
 *   reorder point = demand expected during the supplier lead time
 *                   + safety stock (z × sigma × √lead time), z = 1.65 for a 95% service level
 *                   (on 95% of reorder cycles the stock lasts until the delivery arrives)
 *   max stock     = reorder point + 14 days of average demand, rounded up to a pack of 5
 * Lead time: 7 days for warehouses (supplier deliveries), 3 days for stores (from a warehouse).
 * With no sales in the history there is nothing to forecast: suggestions are null.
 */

export const LEVEL_WINDOW_DAYS = 28;
export const FORECAST_HORIZON_DAYS = 28;
export const SERVICE_LEVEL_Z = 1.65;
export const COVER_AFTER_REORDER_DAYS = 14;
export const LEAD_TIME_DAYS = { Warehouse: 7, Store: 3 } as const;
const PACK = 5;

export interface DemandDay {
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
  units: number;
}

export interface DemandModel {
  level: number;
  weekdayIndex: number[];
  sigma: number;
}

const round = (value: number, decimals = 2) => Math.round(value * 10 ** decimals) / 10 ** decimals;
const mean = (values: number[]) => (values.length === 0 ? 0 : values.reduce((s, v) => s + v, 0) / values.length);

/** Fits the model to daily history (oldest first, complete days only). */
export function fitDemandModel(history: DemandDay[]): DemandModel {
  const overall = mean(history.map((d) => d.units));
  const recent = history.slice(-LEVEL_WINDOW_DAYS);
  const level = mean(recent.map((d) => d.units));
  const weekdayIndex = Array.from({ length: 7 }, (_, weekday) => {
    const days = history.filter((d) => d.weekday === weekday);
    if (overall <= 0 || days.length === 0) return 1;
    return round(mean(days.map((d) => d.units)) / overall, 3);
  });
  const sigma = Math.sqrt(mean(recent.map((d) => (d.units - level * weekdayIndex[d.weekday]) ** 2)));
  return { level: round(level), weekdayIndex, sigma: round(sigma) };
}

/** Units expected on each of the next days, given their weekdays. */
export function forecastDays(model: DemandModel, weekdays: number[]): number[] {
  return weekdays.map((w) => round(model.level * model.weekdayIndex[w], 1));
}

export interface SuggestedLevels {
  reorderPoint: number;
  maxStock: number;
  leadTimeDemand: number;
  safetyStock: number;
}

/**
 * Suggested reorder point and max stock for a lead time, from the forecast of the days after
 * today (at least `leadTimeDays` of them). Null when there is no demand to plan for.
 */
export function suggestLevels(model: DemandModel, upcoming: number[], leadTimeDays: number): SuggestedLevels | null {
  if (model.level <= 0) return null;
  const leadTimeDemand = upcoming.slice(0, leadTimeDays).reduce((s, v) => s + v, 0);
  const safetyStock = SERVICE_LEVEL_Z * model.sigma * Math.sqrt(leadTimeDays);
  const reorderPoint = Math.max(1, Math.ceil(leadTimeDemand + safetyStock));
  const maxStock = Math.ceil((reorderPoint + COVER_AFTER_REORDER_DAYS * model.level) / PACK) * PACK;
  return {
    reorderPoint,
    maxStock: Math.max(maxStock, reorderPoint + PACK),
    leadTimeDemand: round(leadTimeDemand, 1),
    safetyStock: round(safetyStock, 1),
  };
}
