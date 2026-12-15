/**
 * tests/ai.api.test.ts
 * AI endpoints against the seeded test database (offline provider, no API key needed):
 * grounding, role scope, validation, off-topic handling and LLM-failure fallback.
 */
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { setProviderForTests } from '../src/services/ai/aiService';
import type { AIProvider } from '../src/services/ai/types';
import { app, getAs, loginAs } from './helpers';

async function post(role: 'Planner' | 'Manager' | 'OpsHead', path: string, body: object) {
  const { token } = await loginAs(role);
  return request(app).post(path).set('Authorization', `Bearer ${token}`).send(body);
}

interface BasedOnItem {
  locationName: string;
  productName: string;
  daysOfCover: number | null;
  status: string;
}

describe('GET /api/ai/status', () => {
  it('reports the offline provider in tests', async () => {
    const { token } = await loginAs('Planner');
    const res = await request(app).get('/api/ai/status').set('Authorization', `Bearer ${token}`);
    expect(res.body).toEqual({ provider: 'mock', model: null, warning: null });
  });
});

describe('POST /api/ai/summary', () => {
  it('returns a summary with the data it was based on and a disclaimer', async () => {
    const res = await post('OpsHead', '/api/ai/summary', {});
    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('mock');
    expect(res.body.answer).toMatch(/^Inventory summary for All locations/);
    expect(res.body.basedOn.metrics.length).toBeGreaterThan(5);
    expect(res.body.basedOn.itemCount).toBeGreaterThan(0);
    expect(res.body.disclaimer).toMatch(/Review the numbers before acting/);
  });

  it('keeps Managers to their own location', async () => {
    const res = await post('Manager', '/api/ai/summary', {});
    expect(res.body.basedOn.scope).toBe('Bengaluru Indiranagar Store');
    expect((res.body.basedOn.items as BasedOnItem[]).every((i) => i.locationName === 'Bengaluru Indiranagar Store')).toBe(true);
  });

  it('rejects a Manager asking about another location', async () => {
    const res = await post('Manager', '/api/ai/summary', { locationId: 1 });
    expect(res.status).toBe(403);
  });
});

describe('POST /api/ai/ask', () => {
  it('answers "run out this week" from items with ≤ 7 days of cover', async () => {
    const res = await post('Planner', '/api/ai/ask', { question: 'Which items will run out this week?' });
    expect(res.status).toBe(200);
    const items = res.body.basedOn.items as BasedOnItem[];
    expect(res.body.basedOn.totalMatching).toBeGreaterThan(0);
    expect(items.every((i) => i.daysOfCover !== null && i.daysOfCover <= 7)).toBe(true);
    // The answer's headline count is exactly the number of matching items.
    expect(res.body.answer).toMatch(new RegExp(`^${res.body.basedOn.totalMatching} items? could run out`));
    // Every item the answer names is in the data used.
    const named = [...(res.body.answer as string).matchAll(/^- (.+?) at (.+?):/gm)];
    expect(named.length).toBeGreaterThan(0);
    for (const [, product, location] of named) {
      expect(items.some((i) => i.productName === product && i.locationName === location)).toBe(true);
    }
  });

  it('filters by category for "excess stock in electronics"', async () => {
    const res = await post('Planner', '/api/ai/ask', { question: 'Where do we have excess stock in electronics?' });
    const items = res.body.basedOn.items as (BasedOnItem & { category: string })[];
    expect(res.body.basedOn.description).toMatch(/Overstocked items in Electronics/);
    expect(items.every((i) => i.category === 'Electronics' && i.status === 'Overstock')).toBe(true);
  });

  it('only uses the Manager’s location, even if another city is named', async () => {
    const res = await post('Manager', '/api/ai/ask', { question: 'What is out of stock in Chennai?' });
    expect(res.status).toBe(200);
    expect((res.body.basedOn.items as BasedOnItem[]).every((i) => i.locationName === 'Bengaluru Indiranagar Store')).toBe(true);
  });

  it('declines off-topic questions without using any data', async () => {
    const res = await post('Planner', '/api/ai/ask', { question: 'What is the capital of France?' });
    expect(res.body.answer).toMatch(/only answer questions about your inventory/);
    expect(res.body.basedOn.itemCount).toBe(0);
  });

  it('validates the question', async () => {
    expect((await post('Planner', '/api/ai/ask', { question: '' })).status).toBe(400);
    expect((await post('Planner', '/api/ai/ask', { question: 'x'.repeat(501) })).status).toBe(400);
    expect((await post('Planner', '/api/ai/ask', {})).status).toBe(400);
  });

  it('requires login', async () => {
    const res = await request(app).post('/api/ai/ask').send({ question: 'What is low?' });
    expect(res.status).toBe(401);
  });
});

describe('POST /api/ai/ask: richer questions', () => {
  it('looks up a product by a partial name across every location', async () => {
    const res = await post('Planner', '/api/ai/ask', { question: 'How are almonds doing?' });
    expect(res.body.intent).toBe('product');
    expect(res.body.understoodAs).toMatch(/Product lookup · Almonds 500g/);
    const items = res.body.basedOn.items as (BasedOnItem & { productId: number })[];
    // One row per location that stocks it: the same locations the product page lists.
    const detail = await getAs('Planner', `/api/products/${items[0].productId}`);
    expect(items).toHaveLength(detail.body.locations.length);
    expect(items.length).toBeGreaterThanOrEqual(5 + 3); // all 5 warehouses + at least 3 stores
    expect(items.every((i) => i.productName === 'Almonds 500g')).toBe(true);
    expect(res.body.answer).toMatch(/^Almonds 500g: /);
  });

  it('keeps context for a follow-up question', async () => {
    const res = await post('Planner', '/api/ai/ask', { question: 'What about Pune?', previousQuestion: 'What is low in drinks?' });
    expect(res.body).toMatchObject({ intent: 'lowStock', followUp: true });
    const items = res.body.basedOn.items as (BasedOnItem & { category: string })[];
    expect(items.every((i) => i.category === 'Beverages & Snacks' && i.locationName === 'Pune Koregaon Park Store' && i.status === 'Low')).toBe(true);
  });

  it('compares locations, and lists active alerts by severity', async () => {
    const byLocation = await post('Planner', '/api/ai/ask', { question: 'Which location has the most problems?' });
    expect(byLocation.body.intent).toBe('locationBreakdown');
    expect(byLocation.body.basedOn.metrics.filter((m: { value: string }) => m.value.includes(' stock · '))).toHaveLength(18);

    const alerts = await post('Planner', '/api/ai/ask', { question: 'What alerts are open?' });
    expect(alerts.body.intent).toBe('alerts');
    const severities = (alerts.body.basedOn.items as { alertSeverity: string }[]).map((i) => i.alertSeverity);
    const rank = { High: 0, Medium: 1, Low: 2 } as Record<string, number>;
    expect(severities).toEqual([...severities].sort((a, b) => rank[a] - rank[b]));
  });

  it('suggests answerable follow-up questions', async () => {
    const res = await post('Planner', '/api/ai/ask', { question: 'What is out of stock right now?' });
    const suggestions = res.body.suggestions as string[];
    expect(suggestions.length).toBeGreaterThan(0);
    for (const question of suggestions) {
      const next = await post('Planner', '/api/ai/ask', { question });
      expect(next.body.intent).not.toBe('offTopic');
    }
  });

  it('answers "what can you do?" without calling the AI provider', async () => {
    const res = await post('Planner', '/api/ai/ask', { question: 'What can you do?' });
    expect(res.body).toMatchObject({ intent: 'help', provider: 'mock' });
    expect(res.body.answer).toMatch(/Beverages & Snacks/);
  });
});

describe('LLM failure fallback', () => {
  afterEach(() => setProviderForTests(null));

  it('answers with the offline writer and says so when the LLM fails', async () => {
    const failing: AIProvider = {
      name: 'llm',
      model: 'claude-opus-5-5',
      writeSummary: () => Promise.reject(new Error('Rate limited by the Anthropic API')),
      answerQuestion: () => Promise.reject(new Error('Rate limited by the Anthropic API')),
    };
    setProviderForTests(failing);

    const res = await post('Planner', '/api/ai/ask', { question: 'What should we reorder?' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ provider: 'mock', usedFallback: true });
    expect(res.body.notice).toMatch(/offline assistant wrote this answer/);
    expect(res.body.answer).toMatch(/need reordering/);
  });

  it('uses the LLM text when it works', async () => {
    setProviderForTests({
      name: 'llm',
      model: 'claude-opus-5-5',
      writeSummary: () => Promise.resolve('LLM summary'),
      answerQuestion: (ctx) => Promise.resolve(`LLM saw ${ctx.totalMatching} items`),
    });
    const res = await post('Planner', '/api/ai/ask', { question: 'What should we reorder?' });
    expect(res.body).toMatchObject({ provider: 'llm', model: 'claude-opus-5-5', usedFallback: false });
    expect(res.body.answer).toBe(`LLM saw ${res.body.basedOn.totalMatching} items`);
  });
});
