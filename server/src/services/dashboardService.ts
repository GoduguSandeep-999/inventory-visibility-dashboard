/**
 * services/dashboardService.ts
 * Data for the Dashboard page: KPI cards (with change vs last period), the stock value trend
 * (90 days by default, 7-180 on request), stock health by category, stock by location, and the top 5 at-risk items.
 *
 * HOW PAST VALUES ARE CALCULATED
 * We only store TODAY's stock, plus every movement. To know the stock on an earlier day we
 * "rewind": start from today and undo each day's movements, newest first.
 *     stock at end of yesterday = stock now - (movements that happened today)
 * The same trick gives the stock 30 days ago, for the "vs last period" comparisons.
 * Reserved quantities aren't recorded historically, so for past snapshots we assume today's
 * reservations (capped at the stock then). That's an approximation, noted in the docs.
 */
import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../db/prisma';
import type { StockStatus } from '../domain/constants';
import { inRange, type DateRange } from '../utils/dateRange';
import { addDays, dayKeysEndingToday, startOfDay } from '../utils/dates';
import { loadInventoryRows, locationWhere, type InventoryRow, type LocationFilter } from './inventoryService';
import {
  average,
  inventoryTurnover,
  kpiChange,
  rankAtRisk,
  stockoutRate,
  summarizeInventory,
  type KpiValue,
} from './kpiCalculations';

export const KPI_PERIOD_DAYS = 30;
export const TREND_DAYS = 90;
/** Allowed range for the ?days= option of the value trend. */
export const MIN_TREND_DAYS = 7;
export const MAX_TREND_DAYS = 180;

export interface DailyStockPoint {
  date: string;
  value: number;
  units: number;
}

const DAY_MS = 86_400_000;

/**
 * The one hand-written SQL query below needs a PostgreSQL version (Phase 2): SQLite stores
 * timestamps as milliseconds, PostgreSQL as real timestamps, and quotes names differently.
 */
const IS_POSTGRES = /^postgres(ql)?:/i.test(env.DATABASE_URL);

/**
 * Closing stock value and units for each of the last `days` days (oldest first).
 * One SQL query totals each day's movements (units, and value at cost); the rest is the
 * "rewind" loop described above. Totalling in SQL matters: 90 days across 18 locations is
 * ~200,000 movements, far too many to load into the server one by one.
 */
async function dailyStockSeries(
  rows: InventoryRow[],
  locationId: LocationFilter,
  days: number,
  now: Date,
): Promise<DailyStockPoint[]> {
  const keys = dayKeysEndingToday(days, now);
  // Timestamps are stored as UTC milliseconds. Shifting by the server's UTC offset makes the
  // SQL day number match dayKey() (local calendar days), as the previous in-memory loop did.
  const offsetMs = -now.getTimezoneOffset() * 60_000;
  const from = startOfDay(addDays(now, -(days - 1))).getTime();
  const totals = IS_POSTGRES
    ? await prisma.$queryRaw<{ day: bigint | number; value: number | null; units: bigint | number | null }[]>`
    SELECT FLOOR((EXTRACT(EPOCH FROM m."timestamp") * 1000 + ${offsetMs}) / ${DAY_MS})::int AS day,
           SUM(m.quantity * p."unitCost") AS value,
           SUM(m.quantity) AS units
    FROM "StockMovement" m
    JOIN "Product" p ON p.id = m."productId"
    WHERE m."timestamp" >= ${new Date(from)}
      ${locationSql(locationId)}
    GROUP BY 1`
    : await prisma.$queryRaw<{ day: bigint | number; value: number | null; units: bigint | number | null }[]>`
    SELECT CAST((m.timestamp + ${offsetMs}) / ${DAY_MS} AS INTEGER) AS day,
           SUM(m.quantity * p.unitCost) AS value,
           SUM(m.quantity) AS units
    FROM StockMovement m
    JOIN Product p ON p.id = m.productId
    WHERE m.timestamp >= ${from}
      ${locationSql(locationId)}
    GROUP BY day`;

  const valueChange = new Map<string, number>();
  const unitChange = new Map<string, number>();
  for (const t of totals) {
    const key = new Date(Number(t.day) * DAY_MS).toISOString().slice(0, 10);
    valueChange.set(key, Number(t.value ?? 0));
    unitChange.set(key, Number(t.units ?? 0));
  }

  let value = rows.reduce((sum, r) => sum + r.stockValue, 0);
  let units = rows.reduce((sum, r) => sum + r.quantityOnHand, 0);
  const points: DailyStockPoint[] = new Array<DailyStockPoint>(days);
  for (let i = days - 1; i >= 0; i--) {
    points[i] = { date: keys[i], value: Math.round(value), units };
    // Undo this day's movements to get the previous day's closing stock.
    value -= valueChange.get(keys[i]) ?? 0;
    units -= unitChange.get(keys[i]) ?? 0;
  }
  return points;
}

/** SQL condition for a LocationFilter on StockMovement `m` (an empty list matches nothing). */
function locationSql(filter: LocationFilter): Prisma.Sql {
  if (filter === undefined) return Prisma.empty;
  // PostgreSQL folds unquoted names to lower case, so it needs the quoted column name.
  const column = IS_POSTGRES ? Prisma.raw('m."locationId"') : Prisma.raw('m.locationId');
  if (typeof filter === 'number') return Prisma.sql`AND ${column} = ${filter}`;
  if (filter.length === 0) return Prisma.sql`AND 1 = 0`;
  return Prisma.sql`AND ${column} IN (${Prisma.join(filter)})`;
}

/** Cost of goods sold: Σ units sold × unit cost, within [from, to). */
export async function costOfGoodsSold(
  locationId: LocationFilter,
  unitCost: Map<number, number>,
  from: Date,
  to: Date,
): Promise<number> {
  const groups = await prisma.stockMovement.groupBy({
    by: ['productId'],
    where: {
      type: 'Outbound',
      timestamp: { gte: from, lt: to },
      ...locationWhere(locationId),
    },
    _sum: { quantity: true },
  });
  return groups.reduce(
    (sum, g) => sum + -(g._sum.quantity ?? 0) * (unitCost.get(g.productId) ?? 0),
    0,
  );
}

export interface DashboardKpis {
  asOf: string;
  periodDays: number;
  kpis: {
    totalSkus: KpiValue;
    totalStockValue: KpiValue;
    lowStockItems: KpiValue;
    outOfStockItems: KpiValue;
    overstockItems: KpiValue;
    inventoryTurnover: KpiValue;
    /** Phase 2: out-of-stock positions as a % of all positions. */
    stockoutRate: KpiValue;
  };
  topAtRisk: InventoryRow[];
}

export async function getKpis(locationId: LocationFilter, now = new Date()): Promise<DashboardKpis> {
  const rows = await loadInventoryRows({ locationId }, now);
  const periodStart = addDays(now, -KPI_PERIOD_DAYS);
  const previousStart = addDays(now, -2 * KPI_PERIOD_DAYS);
  const unitCost = new Map(rows.map((r) => [r.productId, r.unitCost]));

  // Net movement per item since the period started -> rewind to the stock level back then.
  const [changesSincePeriodStart, series, cogsNow, cogsBefore] = await Promise.all([
    prisma.stockMovement.groupBy({
      by: ['productId', 'locationId'],
      where: {
        timestamp: { gte: periodStart },
        ...locationWhere(locationId),
      },
      _sum: { quantity: true },
    }),
    dailyStockSeries(rows, locationId, 2 * KPI_PERIOD_DAYS, now),
    costOfGoodsSold(locationId, unitCost, periodStart, now),
    costOfGoodsSold(locationId, unitCost, previousStart, periodStart),
  ]);

  const netChange = new Map(
    changesSincePeriodStart.map((g) => [`${g.productId}:${g.locationId}`, g._sum.quantity ?? 0]),
  );
  const previousLevels = rows.map((r) => {
    const onHandThen = Math.max(0, r.quantityOnHand - (netChange.get(`${r.productId}:${r.locationId}`) ?? 0));
    return {
      productId: r.productId,
      unitCost: r.unitCost,
      quantityOnHand: onHandThen,
      quantityReserved: Math.min(r.quantityReserved, onHandThen),
      reorderPoint: r.reorderPoint,
      maxStock: r.maxStock,
    };
  });

  const current = summarizeInventory(rows);
  const previous = summarizeInventory(previousLevels);

  // series has 60 days: first 30 = previous period, last 30 = current period.
  const avgValueBefore = average(series.slice(0, KPI_PERIOD_DAYS).map((p) => p.value));
  const avgValueNow = average(series.slice(KPI_PERIOD_DAYS).map((p) => p.value));

  return {
    asOf: now.toISOString(),
    periodDays: KPI_PERIOD_DAYS,
    kpis: {
      totalSkus: kpiChange(current.skusInStock, previous.skusInStock),
      totalStockValue: kpiChange(current.stockValue, previous.stockValue),
      lowStockItems: kpiChange(current.low, previous.low),
      outOfStockItems: kpiChange(current.outOfStock, previous.outOfStock),
      overstockItems: kpiChange(current.overstock, previous.overstock),
      inventoryTurnover: kpiChange(
        inventoryTurnover(cogsNow, avgValueNow, KPI_PERIOD_DAYS),
        inventoryTurnover(cogsBefore, avgValueBefore, KPI_PERIOD_DAYS),
      ),
      stockoutRate: kpiChange(
        stockoutRate(current.outOfStock, rows.length),
        stockoutRate(previous.outOfStock, previousLevels.length),
      ),
    },
    topAtRisk: rankAtRisk(rows, 5),
  };
}

export type CategoryHealth = { category: string } & Record<StockStatus, number>;

export interface LocationStock {
  locationId: number;
  locationName: string;
  locationType: string;
  units: number;
  value: number;
}

export interface DashboardTrends {
  /** The period the value trend covers (Phase 2: may be a custom range). */
  range: { from: string; to: string; days: number; custom: boolean };
  stockValueTrend: DailyStockPoint[];
  healthByCategory: CategoryHealth[];
  stockByLocation: LocationStock[];
}

export async function getTrends(
  locationId: LocationFilter,
  now = new Date(),
  period: number | DateRange = TREND_DAYS,
): Promise<DashboardTrends> {
  const range: Pick<DateRange, 'from' | 'to' | 'days' | 'lookback' | 'custom'> | null =
    typeof period === 'number' ? null : period;
  const lookback = range ? range.lookback : (period as number);
  const rows = await loadInventoryRows({ locationId }, now);
  const series = await dailyStockSeries(rows, locationId, lookback, now);
  const stockValueTrend = range ? series.filter((p) => inRange(p.date, range)) : series;

  const byCategory = new Map<string, CategoryHealth>();
  const byLocation = new Map<number, LocationStock>();
  for (const row of rows) {
    const cat =
      byCategory.get(row.category) ??
      { category: row.category, Healthy: 0, Low: 0, OutOfStock: 0, Overstock: 0 };
    cat[row.status] += 1;
    byCategory.set(row.category, cat);

    const loc =
      byLocation.get(row.locationId) ??
      { locationId: row.locationId, locationName: row.locationName, locationType: row.locationType, units: 0, value: 0 };
    loc.units += row.quantityOnHand;
    loc.value += row.stockValue;
    byLocation.set(row.locationId, loc);
  }

  return {
    range: {
      from: stockValueTrend[0]?.date ?? '',
      to: stockValueTrend[stockValueTrend.length - 1]?.date ?? '',
      days: stockValueTrend.length,
      custom: range?.custom ?? false,
    },
    stockValueTrend,
    healthByCategory: [...byCategory.values()].sort((a, b) => a.category.localeCompare(b.category)),
    stockByLocation: [...byLocation.values()]
      .map((l) => ({ ...l, value: Math.round(l.value) }))
      .sort((a, b) => b.value - a.value),
  };
}
