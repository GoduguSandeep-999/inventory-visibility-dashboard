/**
 * services/ai/insightContext.ts
 * Builds the InsightContext (the facts) for a summary or a question, from the SAME services the
 * dashboard uses, always within the user's location scope. This is where grounding happens:
 * whatever is not in the returned context, the AI cannot talk about.
 *
 * At most MAX_ITEMS rows are included (the most relevant first); `totalMatching` records how
 * many matched in total, so the answer can say "showing the 25 most urgent of 40".
 */
import { prisma } from '../../db/prisma';
import { listAlerts } from '../alertService';
import { getKpis } from '../dashboardService';
import { loadInventoryRows, type InventoryRow } from '../inventoryService';
import { listCategories } from '../referenceService';
import { formatCover, formatINR, formatINRCompact, formatNum, formatSignedPercent } from './format';
import { interpretQuestion, type Interpretation, type KnownLocation } from './questionInterpreter';
import type { GroundingItem, InsightContext, InsightMetric } from './types';

export const MAX_ITEMS = 25;

const cover = (r: InventoryRow) => r.daysOfCover ?? Number.POSITIVE_INFINITY;
const excessUnits = (r: InventoryRow) => Math.max(0, r.quantityOnHand - r.maxStock);
const excessValue = (r: InventoryRow) => Math.round(excessUnits(r) * r.unitCost);

export function toGroundingItem(r: InventoryRow): GroundingItem {
  return {
    productId: r.productId,
    sku: r.sku,
    productName: r.productName,
    category: r.category,
    locationName: r.locationName,
    status: r.status,
    onHand: r.quantityOnHand,
    available: r.available,
    reorderPoint: r.reorderPoint,
    maxStock: r.maxStock,
    avgDailySales: r.avgDailyOutbound,
    daysOfCover: r.daysOfCover,
    suggestedReorderQty: r.suggestedReorderQty,
    stockValue: r.stockValue,
    ...(r.status === 'Overstock' ? { excessUnits: excessUnits(r), excessValue: excessValue(r) } : {}),
  };
}

const today = () => new Date().toISOString().slice(0, 10);

async function knownLocations(scopeLocationId: number | undefined): Promise<KnownLocation[]> {
  const rows = await prisma.location.findMany({ where: scopeLocationId ? { id: scopeLocationId } : {} });
  return rows.map((l) => ({ id: l.id, name: l.name, city: l.city, type: l.type === 'Warehouse' ? 'Warehouse' : 'Store' }));
}

async function scopeName(scopeLocationId: number | undefined): Promise<string> {
  if (scopeLocationId === undefined) return 'All locations';
  const loc = await prisma.location.findUnique({ where: { id: scopeLocationId } });
  return loc?.name ?? 'Your location';
}

/**
 * Pick, sort and describe the rows a question needs. Pure (no database), so it's unit-tested.
 */
export function selectRowsForIntent(
  rows: InventoryRow[],
  interp: Interpretation,
): { description: string; selected: InventoryRow[]; metrics: InsightMetric[] } {
  const where = [
    interp.category && `in ${interp.category}`,
    interp.location && `at ${interp.location.name}`,
    interp.locationType && `in ${interp.locationType.toLowerCase()}s`,
  ]
    .filter(Boolean)
    .join(' ');
  const suffix = where ? ` ${where}` : '';

  switch (interp.intent) {
    case 'runOutSoon': {
      const selected = rows
        .filter((r) => r.daysOfCover !== null && r.daysOfCover <= interp.horizonDays)
        .sort((a, b) => cover(a) - cover(b) || b.avgDailyOutbound - a.avgDailyOutbound);
      return {
        description: `Items with ${interp.horizonDays} days of cover or less${suffix} (sorted soonest first)`,
        selected,
        metrics: [
          { label: 'Look-ahead window', value: `${interp.horizonDays} days` },
          { label: 'Already out of stock', value: formatNum(selected.filter((r) => r.available === 0).length) },
        ],
      };
    }
    case 'outOfStock': {
      const selected = rows.filter((r) => r.status === 'OutOfStock').sort((a, b) => b.avgDailyOutbound - a.avgDailyOutbound);
      const lostPerDay = selected.reduce((s, r) => s + r.avgDailyOutbound * r.unitPrice, 0);
      return {
        description: `Out-of-stock items${suffix} (fastest sellers first)`,
        selected,
        metrics: [{ label: 'Estimated sales at risk per day', value: formatINR(Math.round(lostPerDay)) }],
      };
    }
    case 'lowStock': {
      const selected = rows.filter((r) => r.status === 'Low').sort((a, b) => cover(a) - cover(b));
      return { description: `Low-stock items${suffix} (fewest days of cover first)`, selected, metrics: [] };
    }
    case 'overstock': {
      const selected = rows.filter((r) => r.status === 'Overstock').sort((a, b) => excessValue(b) - excessValue(a));
      const tiedUp = selected.reduce((s, r) => s + excessValue(r), 0);
      return {
        description: `Overstocked items${suffix} (largest excess value first)`,
        selected,
        metrics: [{ label: 'Value above max stock (at cost)', value: formatINR(tiedUp) }],
      };
    }
    case 'reorder': {
      const selected = rows.filter((r) => r.suggestedReorderQty > 0).sort((a, b) => cover(a) - cover(b));
      const units = selected.reduce((s, r) => s + r.suggestedReorderQty, 0);
      const cost = selected.reduce((s, r) => s + r.suggestedReorderQty * r.unitCost, 0);
      return {
        description: `Items at or below their reorder point${suffix}, with suggested order quantities`,
        selected,
        metrics: [
          { label: 'Total suggested units', value: formatNum(units) },
          { label: 'Estimated order cost', value: formatINR(Math.round(cost)) },
        ],
      };
    }
    case 'stockValue': {
      const selected = [...rows].sort((a, b) => b.stockValue - a.stockValue);
      const total = rows.reduce((s, r) => s + r.stockValue, 0);
      const byCategory = new Map<string, number>();
      for (const r of rows) byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + r.stockValue);
      return {
        description: `Stock value${suffix} (highest-value items first)`,
        selected,
        metrics: [
          { label: 'Total stock value (at cost)', value: formatINR(Math.round(total)) },
          ...[...byCategory.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([category, value]) => ({ label: `${category} stock value`, value: formatINRCompact(value) })),
        ],
      };
    }
    default: {
      // overview: the items needing attention, most urgent first
      const selected = rows
        .filter((r) => r.status !== 'Healthy')
        .sort((a, b) => {
          const rank = { OutOfStock: 0, Low: 1, Overstock: 2, Healthy: 3 } as const;
          return rank[a.status] - rank[b.status] || cover(a) - cover(b);
        });
      return { description: `Items needing attention${suffix}`, selected, metrics: [] };
    }
  }
}

/** Facts for a free-text question. */
export async function buildQuestionContext(question: string, scopeLocationId: number | undefined): Promise<InsightContext> {
  const [rows, categories, locations, scope] = await Promise.all([
    loadInventoryRows({ locationId: scopeLocationId }),
    listCategories(),
    knownLocations(scopeLocationId),
    scopeName(scopeLocationId),
  ]);
  const productNames = [...new Set(rows.map((r) => r.productName))];
  const interp = interpretQuestion(question, { categories, locations, productNames });
  const notes: string[] = [];

  if (interp.intent === 'offTopic') {
    return { kind: 'ask', intent: 'offTopic', scope, date: today(), question, description: 'No inventory data needed', totalMatching: 0, metrics: [], items: [], notes };
  }

  // Narrow the rows by what the question mentioned.
  const filtered = rows.filter(
    (r) =>
      (!interp.category || r.category === interp.category) &&
      (!interp.location || r.locationId === interp.location.id) &&
      (!interp.locationType || r.locationType === interp.locationType) &&
      (interp.productNames.length === 0 || interp.productNames.includes(r.productName)),
  );
  if (scopeLocationId !== undefined) notes.push(`This user can only see data for ${scope}.`);
  if (interp.productNames.length > 0) notes.push(`Question mentions: ${interp.productNames.join(', ')}.`);

  const { description, selected, metrics } = selectRowsForIntent(filtered, interp);
  return {
    kind: 'ask',
    intent: interp.intent,
    scope,
    date: today(),
    question,
    description,
    totalMatching: selected.length,
    metrics: [{ label: 'Matching items', value: formatNum(selected.length) }, ...metrics],
    items: selected.slice(0, MAX_ITEMS).map(toGroundingItem),
    notes,
  };
}

/** Facts for the daily summary: KPIs with changes, alerts, top risks, biggest overstock. */
export async function buildSummaryContext(scopeLocationId: number | undefined): Promise<InsightContext> {
  const [kpis, alerts, rows, scope] = await Promise.all([
    getKpis(scopeLocationId),
    listAlerts({ locationId: scopeLocationId }),
    loadInventoryRows({ locationId: scopeLocationId }),
    scopeName(scopeLocationId),
  ]);
  const k = kpis.kpis;

  const atRisk = kpis.topAtRisk;
  const overstock = rows
    .filter((r) => r.status === 'Overstock')
    .sort((a, b) => excessValue(b) - excessValue(a))
    .slice(0, 5);

  // Category with the most items needing attention.
  const problemsByCategory = new Map<string, number>();
  for (const r of rows) if (r.status !== 'Healthy') problemsByCategory.set(r.category, (problemsByCategory.get(r.category) ?? 0) + 1);
  const worstCategory = [...problemsByCategory.entries()].sort((a, b) => b[1] - a[1])[0];

  const metrics: InsightMetric[] = [
    { label: 'Total stock value (at cost)', value: formatINRCompact(k.totalStockValue.value) },
    { label: 'Stock value change vs 30 days ago', value: formatSignedPercent(k.totalStockValue.changePercent) },
    { label: 'SKUs in stock', value: formatNum(k.totalSkus.value) },
    { label: 'Out-of-stock items', value: `${formatNum(k.outOfStockItems.value)} (30 days ago: ${formatNum(k.outOfStockItems.previous)})` },
    { label: 'Low-stock items', value: `${formatNum(k.lowStockItems.value)} (30 days ago: ${formatNum(k.lowStockItems.previous)})` },
    { label: 'Overstock items', value: `${formatNum(k.overstockItems.value)} (30 days ago: ${formatNum(k.overstockItems.previous)})` },
    { label: 'Inventory turnover', value: `${formatNum(k.inventoryTurnover.value)} times a year (previous period: ${formatNum(k.inventoryTurnover.previous)})` },
    { label: 'Open alerts', value: `${formatNum(alerts.summary.open)} open, ${formatNum(alerts.summary.acknowledged)} acknowledged` },
    { label: 'High-severity active alerts', value: formatNum(alerts.summary.high) },
    ...(worstCategory ? [{ label: 'Category with most items needing attention', value: `${worstCategory[0]} (${worstCategory[1]} items)` }] : []),
    ...atRisk.slice(0, 1).map((r) => ({ label: 'Most urgent item', value: `${r.productName} at ${r.locationName} (${formatCover(r.daysOfCover)} of cover)` })),
  ];

  const items = [...atRisk, ...overstock].map(toGroundingItem);
  return {
    kind: 'summary',
    intent: 'overview',
    scope,
    date: today(),
    description: 'Dashboard KPIs, alert counts, the top 5 at-risk items and the 5 largest overstocks',
    totalMatching: items.length,
    metrics,
    items,
    notes: [],
  };
}
