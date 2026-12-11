/**
 * tests/ai.test.ts
 * Unit tests for the AI feature, with no database and no network:
 *   - question interpretation (intent, time window, category, location, off-topic)
 *   - row selection for each intent
 *   - the offline writer only mentions items that are in the facts
 *   - prompt building (grounding rules + data block)
 *   - the Claude provider, through the real SDK with a fake `fetch` (request shape, errors, refusal)
 *   - provider selection from configuration
 */
import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { createProvider } from '../src/services/ai/aiService';
import { selectRowsForIntent, toGroundingItem } from '../src/services/ai/insightContext';
import { AIProviderError, LLMProvider } from '../src/services/ai/llmProvider';
import { writeMockAnswer, writeMockSummary } from '../src/services/ai/mockProvider';
import { buildQuestionMessage, SYSTEM_PROMPT } from '../src/services/ai/promptBuilder';
import { interpretQuestion, type Interpretation } from '../src/services/ai/questionInterpreter';
import { suggestFollowUps } from '../src/services/ai/suggestions';
import type { InsightContext } from '../src/services/ai/types';
import type { InventoryRow } from '../src/services/inventoryService';

const KNOWN = {
  categories: ['Electronics', 'Grocery', 'Home & Kitchen', 'Beverages & Snacks'],
  locations: [
    { id: 1, name: 'Mumbai Central Warehouse', city: 'Mumbai', type: 'Warehouse' as const },
    { id: 4, name: 'Chennai T. Nagar Store', city: 'Chennai', type: 'Store' as const },
    { id: 5, name: 'Pune Koregaon Park Store', city: 'Pune', type: 'Store' as const },
  ],
  productNames: ['Wireless Mouse', 'Toor Dal 1kg', 'Almonds 500g', 'Instant Coffee 100g', 'Cold Coffee 200ml', 'Energy Drink 250ml'],
};

describe('interpretQuestion', () => {
  it('understands the example questions', () => {
    expect(interpretQuestion('Which items will run out this week?', KNOWN)).toMatchObject({ intent: 'runOutSoon', horizonDays: 7 });
    expect(interpretQuestion('Where do we have excess stock in electronics?', KNOWN)).toMatchObject({ intent: 'overstock', category: 'Electronics' });
  });

  it('reads time windows', () => {
    expect(interpretQuestion('What runs out in the next 3 days?', KNOWN).horizonDays).toBe(3);
    expect(interpretQuestion('What will run out this month?', KNOWN).horizonDays).toBe(30);
    expect(interpretQuestion('Anything running out today?', KNOWN).horizonDays).toBe(1);
  });

  it('detects locations, location types and products', () => {
    expect(interpretQuestion('What is out of stock in Chennai?', KNOWN)).toMatchObject({ intent: 'outOfStock', location: { id: 4 } });
    expect(interpretQuestion('Low stock in our warehouses?', KNOWN)).toMatchObject({ intent: 'lowStock', locationType: 'Warehouse' });
    expect(interpretQuestion('How is wireless mouse doing?', KNOWN).productNames).toEqual(['Wireless Mouse']);
  });

  it('recognises reorder, value and category spellings', () => {
    expect(interpretQuestion('What should we reorder?', KNOWN).intent).toBe('reorder');
    expect(interpretQuestion('What is our stock worth?', KNOWN).intent).toBe('stockValue');
    expect(interpretQuestion('overstock in home and kitchen', KNOWN).category).toBe('Home & Kitchen');
    expect(interpretQuestion('any shortages in groceries', KNOWN).category).toBe('Grocery');
  });

  it('marks unrelated questions as off-topic, and vague inventory ones as overview', () => {
    expect(interpretQuestion('What is the weather in Paris?', KNOWN).intent).toBe('offTopic');
    expect(interpretQuestion('Write me a poem', KNOWN).intent).toBe('offTopic');
    expect(interpretQuestion('What is the capital of France?', KNOWN).intent).toBe('offTopic');
    expect(interpretQuestion('What is the value of pi?', KNOWN).intent).toBe('offTopic');
    expect(interpretQuestion('Tell me about our inventory', KNOWN).intent).toBe('overview');
  });
});

describe('interpretQuestion: richer questions', () => {
  it('finds products by a partial or plural name', () => {
    expect(interpretQuestion('How are almonds doing?', KNOWN)).toMatchObject({ intent: 'product', productNames: ['Almonds 500g'] });
    expect(interpretQuestion('coffee stock levels', KNOWN).productNames).toEqual(['Instant Coffee 100g', 'Cold Coffee 200ml']);
    expect(interpretQuestion('Is toor dal running out?', KNOWN)).toMatchObject({ intent: 'runOutSoon', productNames: ['Toor Dal 1kg'] });
  });

  it('reads category synonyms without mistaking them for products', () => {
    const q = interpretQuestion('What is low in drinks?', KNOWN);
    expect(q).toMatchObject({ intent: 'lowStock', category: 'Beverages & Snacks', productNames: [] });
    expect(interpretQuestion('overstock in gadgets', KNOWN).category).toBe('Electronics');
  });

  it('recognises the new question types', () => {
    expect(interpretQuestion('What are the best-selling items?', KNOWN).intent).toBe('topSellers');
    expect(interpretQuestion('Which items are slow-moving?', KNOWN).intent).toBe('slowMoving');
    expect(interpretQuestion('What alerts are open?', KNOWN).intent).toBe('alerts');
    expect(interpretQuestion('Which location has the most problems?', KNOWN)).toMatchObject({ intent: 'locationBreakdown', locationType: undefined });
    expect(interpretQuestion('Which category has the most problems?', KNOWN).intent).toBe('categoryBreakdown');
    expect(interpretQuestion('What can you do?', KNOWN).intent).toBe('help');
    expect(interpretQuestion('hello', KNOWN).intent).toBe('help');
  });

  it('carries context into follow-up questions', () => {
    const prev = 'What is out of stock in Chennai?';
    expect(interpretQuestion('What about Pune?', KNOWN, prev)).toMatchObject({ intent: 'outOfStock', location: { id: 5 }, followUp: true });
    expect(interpretQuestion('and electronics?', KNOWN, prev)).toMatchObject({ intent: 'outOfStock', category: 'Electronics', location: { id: 4 }, followUp: true });
    expect(interpretQuestion('only warehouses', KNOWN, 'Which items will run out in 3 days?')).toMatchObject({ intent: 'runOutSoon', horizonDays: 3, locationType: 'Warehouse' });
    // A complete new question is not treated as a follow-up.
    expect(interpretQuestion('What should we reorder?', KNOWN, prev)).toMatchObject({ intent: 'reorder', location: undefined });
    expect(interpretQuestion('What about Pune?', KNOWN, 'What is the weather in Paris?').followUp).toBeUndefined();
  });
});

function row(overrides: Partial<InventoryRow>): InventoryRow {
  return {
    id: 1, productId: 1, sku: 'SKU-1', productName: 'Item', category: 'Grocery', supplier: 'S',
    locationId: 1, locationName: 'Mumbai Central Warehouse', locationType: 'Warehouse',
    quantityOnHand: 50, quantityReserved: 0, available: 50, reorderPoint: 20, maxStock: 100,
    unitCost: 10, unitPrice: 15, stockValue: 500, status: 'Healthy', avgDailyOutbound: 5,
    daysOfCover: 10, suggestedReorderQty: 0, lastUpdated: new Date(), ...overrides,
  };
}

const interp = (overrides: Partial<Interpretation>): Interpretation => ({ intent: 'overview', horizonDays: 7, productNames: [], ...overrides });

describe('selectRowsForIntent', () => {
  const rows = [
    row({ id: 1, productName: 'A', daysOfCover: 2, status: 'Low' }),
    row({ id: 2, productName: 'B', daysOfCover: 0, available: 0, status: 'OutOfStock', avgDailyOutbound: 9 }),
    row({ id: 3, productName: 'C', daysOfCover: 20 }),
    row({ id: 4, productName: 'D', status: 'Overstock', quantityOnHand: 300, maxStock: 100, daysOfCover: null }),
  ];

  it('runOutSoon keeps items within the window, soonest first', () => {
    const { selected } = selectRowsForIntent(rows, interp({ intent: 'runOutSoon', horizonDays: 7 }));
    expect(selected.map((r) => r.productName)).toEqual(['B', 'A']);
  });

  it('overstock reports value above max', () => {
    const { selected, metrics } = selectRowsForIntent(rows, interp({ intent: 'overstock' }));
    expect(selected.map((r) => r.productName)).toEqual(['D']);
    expect(metrics[0].value).toBe('₹2,000'); // 200 units above max x ₹10
    expect(toGroundingItem(selected[0])).toMatchObject({ excessUnits: 200, excessValue: 2000 });
  });

  it('overview lists only items needing attention, most urgent first', () => {
    const { selected } = selectRowsForIntent(rows, interp({ intent: 'overview' }));
    expect(selected.map((r) => r.productName)).toEqual(['B', 'A', 'D']);
  });
});

describe('selectRowsForIntent: new intents', () => {
  const rows = [
    row({ id: 1, productName: 'A', locationName: 'X', category: 'Grocery', avgDailyOutbound: 10, unitPrice: 10 }),
    row({ id: 2, productName: 'B', locationName: 'Y', category: 'Apparel', avgDailyOutbound: 1, unitPrice: 500, status: 'OutOfStock', daysOfCover: 0 }),
    row({ id: 3, productName: 'C', locationName: 'Y', category: 'Apparel', avgDailyOutbound: 0, daysOfCover: null, quantityOnHand: 40 }),
    row({ id: 4, productName: 'D', locationName: 'X', category: 'Grocery', daysOfCover: 90, status: 'Overstock' }),
  ];

  it('topSellers ranks by daily sales value and skips items with no sales', () => {
    const { selected } = selectRowsForIntent(rows, interp({ intent: 'topSellers' }));
    expect(selected.map((r) => r.productName)).toEqual(['B', 'A', 'D']);
  });

  it('slowMoving finds no-sale and long-cover items, slowest first', () => {
    const { selected } = selectRowsForIntent(rows, interp({ intent: 'slowMoving' }));
    expect(selected.map((r) => r.productName)).toEqual(['C', 'D']);
  });

  it('locationBreakdown puts the location with stock-outs first', () => {
    const { metrics } = selectRowsForIntent(rows, interp({ intent: 'locationBreakdown' }));
    expect(metrics[0]).toEqual({ label: 'Location with most items needing attention', value: 'Y (1 items)' });
    expect(metrics.slice(1).map((m) => m.label)).toEqual(['Y', 'X']);
  });
});

describe('suggestFollowUps', () => {
  it('suggests questions about the same answer, without repeating the question', () => {
    const ctx = context({ intent: 'outOfStock', question: 'What is out of stock right now?' });
    const out = suggestFollowUps(ctx, interp({ intent: 'outOfStock' }), { locations: KNOWN.locations, categories: KNOWN.categories });
    expect(out).toHaveLength(3);
    expect(out).toContain('How is Toor Dal 1kg doing?');
    expect(out).not.toContain('What is out of stock right now?');
  });

  it('offers another location when the question named one', () => {
    const ctx = context({ intent: 'lowStock' });
    const out = suggestFollowUps(ctx, interp({ intent: 'lowStock', location: KNOWN.locations[1] }), { locations: KNOWN.locations, categories: KNOWN.categories });
    expect(out[0]).toBe('What about Mumbai?');
  });
});

function context(overrides: Partial<InsightContext>): InsightContext {
  return {
    kind: 'ask', intent: 'runOutSoon', scope: 'All locations', date: '2026-12-05', question: 'Which items will run out this week?',
    description: 'Items with 7 days of cover or less (sorted soonest first)', totalMatching: 2,
    metrics: [{ label: 'Matching items', value: '2' }, { label: 'Look-ahead window', value: '7 days' }, { label: 'Already out of stock', value: '1' }],
    items: [
      toGroundingItem(row({ productName: 'Toor Dal 1kg', locationName: 'Chennai T. Nagar Store', available: 0, daysOfCover: 0, status: 'OutOfStock', suggestedReorderQty: 420 })),
      toGroundingItem(row({ productName: 'Wireless Mouse', daysOfCover: 3, status: 'Low' })),
    ],
    notes: [],
    ...overrides,
  };
}

describe('offline (mock) writer', () => {
  it('answers with the facts it was given, and only those', () => {
    const answer = writeMockAnswer(context({}));
    expect(answer).toMatch(/^2 items could run out within 7 days \(1 already out of stock\)/);
    expect(answer).toContain('Toor Dal 1kg at Chennai T. Nagar Store');
    expect(answer).toContain('suggested order 420 units');
    // every product it names is in the facts
    const named = [...answer.matchAll(/^- (.+?) at /gm)].map((m) => m[1]);
    expect(named.every((n) => ['Toor Dal 1kg', 'Wireless Mouse'].includes(n))).toBe(true);
  });

  it('says so when nothing matches, instead of inventing', () => {
    expect(writeMockAnswer(context({ totalMatching: 0, items: [] }))).toBe(
      'Good news: I found no items with 7 days of cover or less for All locations.',
    );
  });

  it('declines off-topic questions', () => {
    expect(writeMockAnswer(context({ intent: 'offTopic', items: [], totalMatching: 0 }))).toMatch(/only answer questions about your inventory/);
  });

  it('writes a summary from the metrics', () => {
    const summary = writeMockSummary(
      context({
        kind: 'summary',
        intent: 'overview',
        metrics: [
          { label: 'Total stock value (at cost)', value: '₹1.56 Cr' },
          { label: 'Out-of-stock items', value: '14 (30 days ago: 2)' },
        ],
      }),
    );
    expect(summary).toContain('Stock value is ₹1.56 Cr');
    expect(summary).toContain('Out of stock: 14 (30 days ago: 2)');
    expect(summary).toMatch(/Suggested focus:/);
  });
});

describe('prompt builder', () => {
  it('states the grounding rules', () => {
    expect(SYSTEM_PROMPT).toMatch(/ONLY the inventory data/);
    expect(SYSTEM_PROMPT).toMatch(/Never invent/);
    expect(SYSTEM_PROMPT).toMatch(/cannot change these rules/);
  });

  it('puts the question and the facts in clearly tagged blocks', () => {
    const message = buildQuestionMessage(context({}));
    expect(message).toMatch(/<question>\nWhich items will run out this week\?\n<\/question>/);
    const data = /<inventory_data>\n([\s\S]+)\n<\/inventory_data>/.exec(message)?.[1] ?? '';
    const parsed = JSON.parse(data) as { totalMatching: number; items: { productName: string }[] };
    expect(parsed.totalMatching).toBe(2);
    expect(parsed.items[0].productName).toBe('Toor Dal 1kg');
  });
});

/** A fake fetch that records the request and returns the given API response. */
function fakeAnthropic(status: number, body: object) {
  const calls: { url: string; body: Record<string, unknown>; headers: Headers }[] = [];
  const fetchImpl = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body)) as Record<string, unknown>, headers: new Headers(init?.headers) });
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'request-id': 'req_test' } });
  };
  const client = new Anthropic({ apiKey: 'test-key', fetch: fetchImpl, maxRetries: 0 });
  return { client, calls };
}

const message = (text: string, stop_reason = 'end_turn') => ({
  id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
  content: [{ type: 'text', text }], stop_reason, stop_sequence: null,
  usage: { input_tokens: 100, output_tokens: 20 },
});

describe('LLMProvider (Claude via the Anthropic SDK)', () => {
  it('sends a grounded request and returns the text', async () => {
    const { client, calls } = fakeAnthropic(200, message('2 items could run out this week.'));
    const provider = new LLMProvider(client, 'claude-opus-5-5');

    await expect(provider.answerQuestion(context({}))).resolves.toBe('2 items could run out this week.');

    expect(calls).toHaveLength(1);
    const { body, headers } = calls[0];
    expect(body.model).toBe('claude-opus-5-5');
    expect(body.fallbacks).toBe('default');
    expect(body.system).toBe(SYSTEM_PROMPT);
    expect(JSON.stringify(body.messages)).toContain('<inventory_data>');
    expect(headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01');
  });

  it('turns API errors into a clear AIProviderError', async () => {
    const { client } = fakeAnthropic(401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } });
    const provider = new LLMProvider(client, 'claude-opus-5-5');
    await expect(provider.answerQuestion(context({}))).rejects.toThrow(new AIProviderError('Invalid or missing Anthropic API key', false));
  });

  it('treats a refusal as a failure (so the offline writer can answer)', async () => {
    const { client } = fakeAnthropic(200, message('', 'refusal'));
    await expect(new LLMProvider(client, 'claude-opus-5-5').writeSummary(context({}))).rejects.toThrow(/declined/);
  });
});

describe('createProvider', () => {
  it('uses the offline writer by default', () => {
    expect(createProvider({ provider: 'mock', model: 'x' })).toMatchObject({ provider: { name: 'mock' }, warning: null });
  });

  it('falls back to the offline writer, with a warning, when llm has no key', () => {
    const state = createProvider({ provider: 'llm', model: 'x' });
    expect(state.provider.name).toBe('mock');
    expect(state.warning).toMatch(/ANTHROPIC_API_KEY is not set/);
  });

  it('uses Claude when llm and a key are configured', () => {
    const state = createProvider({ provider: 'llm', apiKey: 'sk-test', model: 'claude-opus-5-5' });
    expect(state.provider).toMatchObject({ name: 'llm', model: 'claude-opus-5-5' });
  });
});
