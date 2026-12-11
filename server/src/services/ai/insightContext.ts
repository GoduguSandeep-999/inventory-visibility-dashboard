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
import { suggestFollowUps } from './suggestions';
import type { InsightIntent } from './types';
import type { GroundingItem, InsightContext, InsightMetric } from './types';

export const MAX_ITEMS = 25;

const cover = (r: InventoryRow) => r.daysOfCover ?? Number.POSITIVE_INFINITY;
const excessUnits = (r: InventoryRow) => Math.max(0, r.quantityOnHand - r.maxStock);
const excessValue = (r: InventoryRow) => Math.round(excessUnits(r) * r.unitCost);

/** More than this many days of cover counts as slow-moving. */
export const SLOW_COVER_DAYS = 60;

const STATUS_RANK = { OutOfStock: 0, Low: 1, Overstock: 2, Healthy: 3 } as const;

/** Items that are not Healthy, most urgent first. */
function attentionRows(rows: InventoryRow[]): InventoryRow[] {
  return rows
    .filter((r) => r.status !== 'Healthy')
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || cover(a) - cover(b));
}

interface Group {
  name: string;
  value: number;
  out: number;
  low: number;
  over: number;
  problems: number;
}

/** Counts per location or category, the group with most problems first. */
export function breakdown(rows: InventoryRow[], key: (r: InventoryRow) => string): Group[] {
  const map = new Map<string, Group>();
  for (const r of rows) {
    const name = key(r);
    const g = map.get(name) ?? { name, value: 0, out: 0, low: 0, over: 0, problems: 0 };
    g.value += r.stockValue;
    if (r.status === 'OutOfStock') g.out += 1;
    if (r.status === 'Low') g.low += 1;
    if (r.status === 'Overstock') g.over += 1;
    if (r.status !== 'Healthy') g.problems += 1;
    map.set(name, g);
  }
  return [...map.values()].sort((a, b) => b.out - a.out || b.problems - a.problems || b.value - a.value);
}

const INTENT_LABELS: Record<InsightIntent, string> = {
  runOutSoon: 'Running out soon',
  outOfStock: 'Out of stock',
  lowStock: 'Low stock',
  overstock: 'Overstock',
  reorder: 'Reorder suggestions',
  stockValue: 'Stock value',
  product: 'Product lookup',
  topSellers: 'Best sellers',
  slowMoving: 'Slow movers',
  alerts: 'Active alerts',
  locationBreakdown: 'Breakdown by location',
  categoryBreakdown: 'Breakdown by category',
  overview: 'Items needing attention',
  help: 'What I can answer',
  offTopic: 'Not an inventory question',
};

/** "Running out soon (7 days) · Grocery · Pune Koregaon Park Store" */
export function describeInterpretation(interp: Interpretation): string {
  return [
    interp.intent === 'runOutSoon' ? `${INTENT_LABELS.runOutSoon} (${interp.horizonDays} days)` : INTENT_LABELS[interp.intent],
    interp.productNames.length > 0 && interp.productNames.join(', '),
    interp.category,
    interp.location?.name,
    interp.locationType && `${interp.locationType}s only`,
  ]
    .filter(Boolean)
    .join(' · ');
}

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
    unitPrice: r.unitPrice,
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
    case 'product': {
      const rank = { OutOfStock: 0, Low: 1, Overstock: 2, Healthy: 3 } as const;
      const selected = [...rows].sort(
        (a, b) => a.productName.localeCompare(b.productName) || rank[a.status] - rank[b.status] || cover(a) - cover(b),
      );
      const names = [...new Set(selected.map((r) => r.productName))];
      const sum = (f: (r: InventoryRow) => number) => selected.reduce((s, r) => s + f(r), 0);
      const metrics: InsightMetric[] =
        names.length === 1
          ? [
              { label: 'Total on hand', value: `${formatNum(sum((r) => r.quantityOnHand))} units` },
              { label: 'Total available to sell', value: `${formatNum(sum((r) => r.available))} units` },
              { label: 'Average daily sales (all listed locations)', value: `${formatNum(Math.round(sum((r) => r.avgDailyOutbound) * 10) / 10)} units/day` },
              { label: 'Locations low or out of stock', value: formatNum(selected.filter((r) => r.status === 'Low' || r.status === 'OutOfStock').length) },
              { label: 'Locations overstocked', value: formatNum(selected.filter((r) => r.status === 'Overstock').length) },
              { label: 'Suggested reorder (all listed locations)', value: `${formatNum(sum((r) => r.suggestedReorderQty))} units` },
              { label: 'Stock value (at cost)', value: formatINR(Math.round(sum((r) => r.stockValue))) },
            ]
          : [{ label: 'Products matched', value: names.join(', ') }];
      return { description: `Stock of ${names.join(', ') || 'the product'} by location${suffix}`, selected, metrics };
    }
    case 'topSellers': {
      const salesValue = (r: InventoryRow) => r.avgDailyOutbound * r.unitPrice;
      const selected = rows.filter((r) => r.avgDailyOutbound > 0).sort((a, b) => salesValue(b) - salesValue(a));
      return {
        description: `Best-selling items${suffix} (highest daily sales value first)`,
        selected,
        metrics: [{ label: 'Estimated sales per day (all matching items, at price)', value: formatINR(Math.round(selected.reduce((s, r) => s + salesValue(r), 0))) }],
      };
    }
    case 'slowMoving': {
      const selected = rows
        .filter((r) => r.quantityOnHand > 0 && (r.daysOfCover === null || r.daysOfCover > SLOW_COVER_DAYS))
        .sort((a, b) => cover(b) - cover(a) || b.stockValue - a.stockValue);
      return {
        description: `Slow-moving items${suffix}: no sales in 30 days, or more than ${SLOW_COVER_DAYS} days of cover (slowest first)`,
        selected,
        metrics: [
          { label: 'Stock value in slow movers (at cost)', value: formatINR(Math.round(selected.reduce((s, r) => s + r.stockValue, 0))) },
          { label: 'Items with no sales in 30 days', value: formatNum(selected.filter((r) => r.daysOfCover === null).length) },
        ],
      };
    }
    case 'locationBreakdown':
    case 'categoryBreakdown': {
      const byLocation = interp.intent === 'locationBreakdown';
      const groups = breakdown(rows, (r) => (byLocation ? r.locationName : r.category));
      const selected = attentionRows(rows);
      const worst = groups[0];
      return {
        description: `Stock health by ${byLocation ? 'location' : 'category'}${suffix} (most items needing attention first)`,
        selected,
        metrics: [
          ...(worst && worst.problems > 0
            ? [{ label: `${byLocation ? 'Location' : 'Category'} with most items needing attention`, value: `${worst.name} (${formatNum(worst.problems)} items)` }]
            : []),
          ...groups.map((g) => ({
            label: g.name,
            value: `${formatINRCompact(g.value)} stock · ${formatNum(g.out)} out of stock · ${formatNum(g.low)} low · ${formatNum(g.over)} overstock`,
          })),
        ],
      };
    }
    default: {
      // overview: the items needing attention, most urgent first
      return { description: `Items needing attention${suffix}`, selected: attentionRows(rows), metrics: [] };
    }
  }
}

/** Facts for a free-text question. `previousQuestion` lets follow-ups ("what about Pune?") keep context. */
export async function buildQuestionContext(
  question: string,
  scopeLocationId: number | undefined,
  previousQuestion?: string,
): Promise<InsightContext> {
  const { ctx, interp, known } = await buildQuestionFacts(question, scopeLocationId, previousQuestion);
  return { ...ctx, suggestions: suggestFollowUps(ctx, interp, known) };
}

async function buildQuestionFacts(
  question: string,
  scopeLocationId: number | undefined,
  previousQuestion: string | undefined,
): Promise<{ ctx: InsightContext; interp: Interpretation; known: { locations: KnownLocation[]; categories: string[] } }> {
  const [rows, categories, locations, scope] = await Promise.all([
    loadInventoryRows({ locationId: scopeLocationId }),
    listCategories(),
    knownLocations(scopeLocationId),
    scopeName(scopeLocationId),
  ]);
  const productNames = [...new Set(rows.map((r) => r.productName))];
  const interp = interpretQuestion(question, { categories, locations, productNames }, previousQuestion);
  const notes: string[] = [];
  const known = { locations, categories };
  const wrap = (ctx: InsightContext) => ({ ctx, interp, known });
  const base = {
    kind: 'ask' as const,
    intent: interp.intent,
    scope,
    date: today(),
    question,
    followUp: interp.followUp ?? false,
    understoodAs: describeInterpretation(interp),
  };

  if (interp.intent === 'offTopic' || interp.intent === 'help') {
    return wrap({
      ...base,
      description: interp.intent === 'help' ? 'What the assistant can answer' : 'No inventory data needed',
      totalMatching: 0,
      metrics: interp.intent === 'help' ? [{ label: 'Categories', value: categories.join(', ') }] : [],
      items: [],
      notes,
    });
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
  if (interp.followUp && previousQuestion) notes.push(`Follow-up to the previous question: "${previousQuestion}".`);

  if (interp.intent === 'alerts') {
    const { selected, metrics, description } = await selectAlertRows(filtered, scopeLocationId, interp);
    return wrap({
      ...base,
      description,
      totalMatching: selected.length,
      metrics: [{ label: 'Matching items', value: formatNum(selected.length) }, ...metrics],
      items: selected.slice(0, MAX_ITEMS),
      notes,
    });
  }

  const { description, selected, metrics } = selectRowsForIntent(filtered, interp);
  return wrap({
    ...base,
    description,
    totalMatching: selected.length,
    metrics: [{ label: 'Matching items', value: formatNum(selected.length) }, ...metrics],
    items: selected.slice(0, MAX_ITEMS).map(toGroundingItem),
    notes,
  });
}

const SEVERITY_RANK = { High: 0, Medium: 1, Low: 2 } as const;

/** Active (not resolved) alerts on the given rows, highest severity first, as grounding items. */
async function selectAlertRows(rows: InventoryRow[], scopeLocationId: number | undefined, interp: Interpretation) {
  const { alerts } = await listAlerts({ locationId: scopeLocationId });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const active = alerts
    .filter((a) => a.status !== 'Resolved' && byId.has(a.inventoryItemId))
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || (a.status === 'Open' ? -1 : 1) - (b.status === 'Open' ? -1 : 1));

  const count = (f: (a: (typeof active)[number]) => boolean) => formatNum(active.filter(f).length);
  const perLocation = new Map<string, number>();
  for (const a of active) perLocation.set(a.locationName, (perLocation.get(a.locationName) ?? 0) + 1);
  const busiest = [...perLocation.entries()].sort((a, b) => b[1] - a[1])[0];

  const where = [interp.category && `in ${interp.category}`, interp.location && `at ${interp.location.name}`, interp.locationType && `in ${interp.locationType.toLowerCase()}s`]
    .filter(Boolean)
    .join(' ');
  return {
    description: `Active alerts${where ? ` ${where}` : ''} (highest severity first)`,
    selected: active.map((a) => ({ ...toGroundingItem(byId.get(a.inventoryItemId)!), alertSeverity: a.severity, alertStatus: a.status })),
    metrics: [
      { label: 'Open alerts', value: count((a) => a.status === 'Open') },
      { label: 'Acknowledged alerts', value: count((a) => a.status === 'Acknowledged') },
      { label: 'High-severity alerts', value: count((a) => a.severity === 'High') },
      { label: 'Medium-severity alerts', value: count((a) => a.severity === 'Medium') },
      { label: 'Low-severity alerts', value: count((a) => a.severity === 'Low') },
      ...(busiest && !interp.location ? [{ label: 'Location with most active alerts', value: `${busiest[0]} (${formatNum(busiest[1])})` }] : []),
    ],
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
