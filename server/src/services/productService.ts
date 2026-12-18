/**
 * services/productService.ts
 * Data for the Product detail page:
 *   - getProductDetail: the product, its stock at each location (respecting role scope),
 *     and totals including days of cover and suggested reorder quantity
 *   - getProductMovements: a daily chart of inbound / outbound / transfers / adjustments with
 *     the closing stock level, plus a table of the most recent movements
 */
import { prisma } from '../db/prisma';
import { MOVEMENT_TYPES, type MovementType } from '../domain/constants';
import { AppError } from '../utils/AppError';
import { inRange, type DateRange } from '../utils/dateRange';
import { addDays, dayKey, dayKeysEndingToday, startOfDay } from '../utils/dates';
import { daysOfCover } from './inventoryMetrics';
import { loadInventoryRows, type InventoryRow } from './inventoryService';

async function findProductOr404(productId: number) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw AppError.notFound('Product not found');
  return product;
}

export interface ProductDetail {
  product: {
    id: number;
    sku: string;
    name: string;
    category: string;
    supplier: string;
    unitCost: number;
    unitPrice: number;
  };
  totals: {
    quantityOnHand: number;
    quantityReserved: number;
    available: number;
    stockValue: number;
    avgDailyOutbound: number;
    daysOfCover: number | null;
    suggestedReorderQty: number;
  };
  locations: InventoryRow[];
}

export async function getProductDetail(
  productId: number,
  locationId: number | undefined,
): Promise<ProductDetail> {
  const product = await findProductOr404(productId);
  const rows = await loadInventoryRows({ productId, locationId });
  // A Manager asking for a product their store doesn't carry gets the same 404 as a missing one.
  if (rows.length === 0) throw AppError.notFound('Product not found at this location');

  const sum = (pick: (r: InventoryRow) => number): number => rows.reduce((s, r) => s + pick(r), 0);
  const available = sum((r) => r.available);
  const avgDailyOutbound = Math.round(sum((r) => r.avgDailyOutbound) * 100) / 100;

  return {
    product: {
      id: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      supplier: product.supplier,
      unitCost: product.unitCost,
      unitPrice: product.unitPrice,
    },
    totals: {
      quantityOnHand: sum((r) => r.quantityOnHand),
      quantityReserved: sum((r) => r.quantityReserved),
      available,
      stockValue: Math.round(sum((r) => r.stockValue) * 100) / 100,
      avgDailyOutbound,
      // Network-wide cover: all available units ÷ all daily sales.
      daysOfCover: daysOfCover(available, avgDailyOutbound),
      suggestedReorderQty: sum((r) => r.suggestedReorderQty),
    },
    locations: rows.sort((a, b) => a.locationName.localeCompare(b.locationName)),
  };
}

export interface DailyMovementPoint {
  date: string;
  inbound: number;
  outbound: number;
  transferIn: number;
  transferOut: number;
  adjustment: number;
  /** Closing stock at the end of the day (all locations in scope). */
  stockLevel: number;
}

export interface RecentMovement {
  id: number;
  type: MovementType;
  quantity: number;
  timestamp: Date;
  reference: string;
  locationId: number;
  locationName: string;
}

export async function getProductMovements(
  productId: number,
  locationId: number | undefined,
  period: number | DateRange,
  now = new Date(),
): Promise<{ days: number; range: { from: string; to: string; custom: boolean }; daily: DailyMovementPoint[]; recent: RecentMovement[] }> {
  // A custom range (Phase 2) reads back to its start; the chart then keeps only its days.
  const range = typeof period === 'number' ? null : period;
  const days = range ? range.lookback : (period as number);
  await findProductOr404(productId);
  const rows = await loadInventoryRows({ productId, locationId }, now);
  if (rows.length === 0) throw AppError.notFound('Product not found at this location');

  const movements = await prisma.stockMovement.findMany({
    where: {
      productId,
      timestamp: { gte: startOfDay(addDays(now, -(days - 1))) },
      ...(locationId !== undefined ? { locationId } : {}),
    },
    include: { location: { select: { name: true } } },
    orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
  });

  const keys = dayKeysEndingToday(days, now);
  const byDay = new Map<string, DailyMovementPoint>(
    keys.map((date) => [
      date,
      { date, inbound: 0, outbound: 0, transferIn: 0, transferOut: 0, adjustment: 0, stockLevel: 0 },
    ]),
  );
  const netByDay = new Map<string, number>();

  for (const m of movements) {
    const key = dayKey(m.timestamp);
    const point = byDay.get(key);
    if (!point) continue;
    netByDay.set(key, (netByDay.get(key) ?? 0) + m.quantity);
    if (m.type === 'Inbound') point.inbound += m.quantity;
    else if (m.type === 'Outbound') point.outbound += -m.quantity; // shown as a positive number
    else if (m.type === 'Transfer' && m.quantity > 0) point.transferIn += m.quantity;
    else if (m.type === 'Transfer') point.transferOut += -m.quantity;
    else point.adjustment += m.quantity;
  }

  // Rewind from today's stock to get each day's closing level (see dashboardService).
  let level = rows.reduce((s, r) => s + r.quantityOnHand, 0);
  const daily = keys.map((k) => byDay.get(k)).filter((p): p is DailyMovementPoint => p !== undefined);
  for (let i = daily.length - 1; i >= 0; i--) {
    daily[i].stockLevel = level;
    level -= netByDay.get(daily[i].date) ?? 0;
  }

  const shown = range ? daily.filter((p) => inRange(p.date, range)) : daily;
  const inPeriod = range ? movements.filter((m) => inRange(dayKey(m.timestamp), range)) : movements;
  const recent = inPeriod.slice(0, 25).map((m) => ({
    id: m.id,
    type: MOVEMENT_TYPES.find((t) => t === m.type) ?? 'Adjustment',
    quantity: m.quantity,
    timestamp: m.timestamp,
    reference: m.reference,
    locationId: m.locationId,
    locationName: m.location.name,
  }));

  return {
    days: shown.length,
    range: { from: shown[0]?.date ?? '', to: shown[shown.length - 1]?.date ?? '', custom: range !== null },
    daily: shown,
    recent,
  };
}
