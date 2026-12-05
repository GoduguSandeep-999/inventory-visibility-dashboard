/**
 * services/ai/mockProvider.ts
 * The offline "AI": writes plain-English summaries and answers from templates, using ONLY the
 * numbers in the InsightContext. No network, no API key, no cost, and it's deterministic, so it
 * is perfect for demos, tests and development. It also answers if the real LLM fails.
 */
import { formatCover, formatINR, formatNum } from './format';
import type { AIProvider, GroundingItem, InsightContext } from './types';

const SHOW = 5;

const metric = (ctx: InsightContext, label: string): string | undefined =>
  ctx.metrics.find((m) => m.label === label)?.value;

const plural = (n: number, word: string) => `${formatNum(n)} ${word}${n === 1 ? '' : 's'}`;

function bullets(items: GroundingItem[], render: (i: GroundingItem) => string): string {
  return items
    .slice(0, SHOW)
    .map((i) => `- ${i.productName} at ${i.locationName}: ${render(i)}`)
    .join('\n');
}

function moreNote(ctx: InsightContext): string {
  return ctx.totalMatching > SHOW
    ? `\nShowing the top ${SHOW} of ${formatNum(ctx.totalMatching)}. The full list is in the data used below.`
    : '';
}

/** "Items with 7 days of cover or less (sorted soonest first)" -> "items with 7 days of cover or less" */
function plainDescription(ctx: InsightContext): string {
  const text = ctx.description.replace(/\s*\(.*\)$/, '');
  return text.charAt(0).toLowerCase() + text.slice(1);
}

const coverText = (i: GroundingItem) =>
  `${formatNum(i.available)} available, selling about ${formatNum(i.avgDailySales)}/day (${formatCover(i.daysOfCover)} of cover)`;
const reorderText = (i: GroundingItem) => (i.suggestedReorderQty > 0 ? `; suggested order ${formatNum(i.suggestedReorderQty)} units` : '');

export function writeMockAnswer(ctx: InsightContext): string {
  if (ctx.intent === 'offTopic') {
    return 'I can only answer questions about your inventory data: stock levels, shortages, overstock, reorders and stock value. Try one of the example questions below.';
  }
  if (ctx.totalMatching === 0) {
    return `Good news: I found no ${plainDescription(ctx)} for ${ctx.scope}.`;
  }

  const n = ctx.totalMatching;
  switch (ctx.intent) {
    case 'runOutSoon': {
      const window = metric(ctx, 'Look-ahead window') ?? 'the coming days';
      const already = Number(metric(ctx, 'Already out of stock') ?? 0);
      return [
        `${plural(n, 'item')} could run out within ${window} (${formatNum(already)} already out of stock). Most urgent:`,
        bullets(ctx.items, (i) => coverText(i) + reorderText(i)),
        'Prioritise reorders or transfers for these items.' + moreNote(ctx),
      ].join('\n');
    }
    case 'outOfStock':
      return [
        `${plural(n, 'item')} ${n === 1 ? 'is' : 'are'} out of stock, putting an estimated ${metric(ctx, 'Estimated sales at risk per day') ?? 'some'} of sales at risk per day. Fastest sellers first:`,
        bullets(ctx.items, (i) => `usually sells about ${formatNum(i.avgDailySales)}/day${reorderText(i)}`),
        moreNote(ctx).trim(),
      ].filter(Boolean).join('\n');
    case 'lowStock':
      return [
        `${plural(n, 'item')} ${n === 1 ? 'is' : 'are'} at or below the reorder point. Fewest days of cover first:`,
        bullets(ctx.items, (i) => `${coverText(i)}, reorder point ${formatNum(i.reorderPoint)}${reorderText(i)}`),
        moreNote(ctx).trim(),
      ].filter(Boolean).join('\n');
    case 'overstock':
      return [
        `${plural(n, 'item')} ${n === 1 ? 'is' : 'are'} overstocked, with ${metric(ctx, 'Value above max stock (at cost)') ?? 'stock'} held above max stock. Largest excess first:`,
        bullets(ctx.items, (i) => `${formatNum(i.onHand)} on hand vs max ${formatNum(i.maxStock)} (${formatNum(i.excessUnits ?? 0)} units, ${formatINR(i.excessValue ?? 0)} above max)`),
        'Consider pausing reorders for these items or transferring surplus to locations that are running low.' + moreNote(ctx),
      ].join('\n');
    case 'reorder':
      return [
        `${plural(n, 'item')} need reordering: ${metric(ctx, 'Total suggested units') ?? '?'} units in total, an estimated ${metric(ctx, 'Estimated order cost') ?? '?'} at cost. Most urgent first:`,
        bullets(ctx.items, (i) => `order ${formatNum(i.suggestedReorderQty)} units (${formatCover(i.daysOfCover)} of cover left)`),
        moreNote(ctx).trim(),
      ].filter(Boolean).join('\n');
    case 'stockValue': {
      const categories = ctx.metrics.filter((m) => m.label.endsWith(' stock value'));
      return [
        `Total stock value is ${metric(ctx, 'Total stock value (at cost)') ?? '?'} at cost.`,
        categories.length > 1 ? `By category: ${categories.map((m) => `${m.label.replace(' stock value', '')} ${m.value}`).join(', ')}.` : '',
        'Highest-value items:',
        bullets(ctx.items, (i) => `${formatINR(i.stockValue)} (${formatNum(i.onHand)} units)`),
      ].filter(Boolean).join('\n');
    }
    default: {
      const counts = { OutOfStock: 0, Low: 0, Overstock: 0, Healthy: 0 };
      for (const i of ctx.items) counts[i.status] += 1;
      return [
        `${plural(n, 'item')} need attention for ${ctx.scope}${n > ctx.items.length ? ` (the first ${ctx.items.length} are listed below)` : ''}. Most urgent:`,
        bullets(ctx.items, (i) => `${i.status === 'OutOfStock' ? 'out of stock' : i.status === 'Low' ? 'low stock' : 'overstock'}, ${coverText(i)}`),
        moreNote(ctx).trim(),
      ].filter(Boolean).join('\n');
    }
  }
}

export function writeMockSummary(ctx: InsightContext): string {
  const m = (label: string) => metric(ctx, label) ?? 'n/a';
  const atRisk = ctx.items.filter((i) => i.status === 'OutOfStock' || i.status === 'Low').slice(0, 3);
  const overstock = ctx.items.filter((i) => i.status === 'Overstock').slice(0, 2);

  const lines = [
    `Inventory summary for ${ctx.scope} on ${ctx.date}:`,
    `- Stock value is ${m('Total stock value (at cost)')} (${m('Stock value change vs 30 days ago')} vs 30 days ago) across ${m('SKUs in stock')} SKUs in stock.`,
    `- Out of stock: ${m('Out-of-stock items')}. Low stock: ${m('Low-stock items')}. Overstock: ${m('Overstock items')}.`,
    `- Alerts: ${m('Open alerts')}, ${m('High-severity active alerts')} of them high severity.`,
    `- Inventory turnover is ${m('Inventory turnover')}.`,
  ];
  if (atRisk.length > 0) {
    lines.push(`- Most urgent: ${atRisk.map((i) => `${i.productName} at ${i.locationName} (${formatCover(i.daysOfCover)} of cover)`).join('; ')}.`);
  }
  if (overstock.length > 0) {
    lines.push(`- Biggest overstock: ${overstock.map((i) => `${i.productName} at ${i.locationName} (${formatINR(i.excessValue ?? 0)} above max)`).join('; ')}.`);
  }
  const worst = metric(ctx, 'Category with most items needing attention');
  if (worst) lines.push(`- ${worst.replace(/ \((\d+) items\)$/, ' has the most items needing attention ($1)')}.`);
  lines.push('Suggested focus: reorder the out-of-stock and low items above first, then review overstocked items before placing new orders for them.');
  return lines.join('\n');
}

export const mockProvider: AIProvider = {
  name: 'mock',
  model: null,
  writeSummary: (ctx) => Promise.resolve(writeMockSummary(ctx)),
  answerQuestion: (ctx) => Promise.resolve(writeMockAnswer(ctx)),
};
