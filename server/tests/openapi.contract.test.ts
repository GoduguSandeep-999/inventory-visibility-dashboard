/**
 * tests/openapi.contract.test.ts
 * Keeps docs/openapi.json honest: every route the server mounts is documented, and real
 * responses from the seeded API match the documented schemas (types, required fields,
 * enums, nullability). A small validator covers the JSON Schema subset the spec uses,
 * so no extra dependency is needed.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app, getAs, loginAs, DEMO_CREDENTIALS } from './helpers';

type Schema = Record<string, unknown>;
const spec = JSON.parse(
  readFileSync(path.resolve(__dirname, '../../docs/openapi.json'), 'utf8'),
) as { paths: Record<string, Record<string, Schema>>; components: Record<string, Record<string, Schema>> };

function resolve(schema: Schema): Schema {
  const ref = schema.$ref as string | undefined;
  if (!ref) return schema;
  const [, , group, name] = ref.split('/');
  return resolve(spec.components[group][name]);
}

function typeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}

/** Returns a list of problems ("$.items[0].status: ..."); empty when the value matches. */
function validate(value: unknown, raw: Schema, at = '$'): string[] {
  const schema = resolve(raw);
  const errors: string[] = [];
  if ('const' in schema && value !== schema.const) errors.push(`${at}: expected ${String(schema.const)}`);
  if (schema.enum && !(schema.enum as unknown[]).includes(value)) {
    errors.push(`${at}: ${JSON.stringify(value)} not in enum`);
  }
  if (schema.type) {
    const allowed = ([] as string[]).concat(schema.type as string | string[]);
    const actual = typeOf(value);
    const ok = allowed.includes(actual) || (actual === 'integer' && allowed.includes('number'));
    if (!ok) return [...errors, `${at}: expected ${allowed.join('|')}, got ${actual}`];
  }
  if (typeOf(value) === 'object') {
    const obj = value as Record<string, unknown>;
    for (const key of (schema.required as string[] | undefined) ?? []) {
      if (!(key in obj)) errors.push(`${at}: missing required "${key}"`);
    }
    const props = (schema.properties as Record<string, Schema> | undefined) ?? {};
    for (const [key, sub] of Object.entries(props)) {
      if (obj[key] !== undefined) errors.push(...validate(obj[key], sub, `${at}.${key}`));
    }
  }
  if (Array.isArray(value)) {
    if (typeof schema.maxItems === 'number' && value.length > schema.maxItems) {
      errors.push(`${at}: more than ${schema.maxItems} items`);
    }
    if (schema.items) value.forEach((v, i) => errors.push(...validate(v, schema.items as Schema, `${at}[${i}]`)));
  }
  return errors;
}

function responseSchema(specPath: string, method: string, status: number): Schema {
  const op = spec.paths[specPath][method];
  const res = resolve((op.responses as Record<string, Schema>)[String(status)]);
  expect(res, `${method.toUpperCase()} ${specPath} documents ${status}`).toBeDefined();
  return (res.content as Record<string, { schema: Schema }>)['application/json'].schema;
}

function expectMatches(res: request.Response, specPath: string, method: string) {
  const errors = validate(res.body, responseSchema(specPath, method, res.status));
  expect(errors, `${method.toUpperCase()} ${specPath} -> ${res.status}`).toEqual([]);
}

/** Every route the Express app actually serves, as "METHOD /path" in OpenAPI style. */
function mountedRoutes(): string[] {
  const out: string[] = [];
  const walk = (stack: any[], prefix: string) => {
    for (const layer of stack) {
      if (layer.route) {
        for (const method of Object.keys(layer.route.methods)) {
          const p = (prefix + layer.route.path).replace(/\/$/, '') || '/';
          out.push(`${method.toUpperCase()} ${p.replace(/:(\w+)/g, '{$1}')}`);
        }
      } else if (layer.handle?.stack) {
        const src = String(layer.regexp?.source ?? '');
        const m = src.match(/^\^\\\/(.+?)\\\/\?\(\?=\\\/\|\$\)/);
        const part = m ? '/' + m[1].replace(/\\\//g, '/') : '';
        walk(layer.handle.stack, prefix + part);
      }
    }
  };
  const router = (app as any)._router ?? (app as any).router;
  walk(router.stack, '');
  return out.filter((r) => r.includes(' /api')).map((r) => r.replace(' /api', ' '));
}

const documented = Object.entries(spec.paths).flatMap(([p, ops]) =>
  Object.keys(ops).map((m) => `${m.toUpperCase()} ${p}`),
);

describe('docs/openapi.json', () => {
  it('documents every route the server mounts, and nothing that does not exist', () => {
    const mounted = mountedRoutes();
    expect(mounted.length).toBeGreaterThanOrEqual(16);
    expect([...new Set(mounted)].sort()).toEqual([...documented].sort());
  });

  it('every $ref points at a defined component', () => {
    const refs = JSON.stringify(spec).match(/"#\/components\/[^"]+"/g) ?? [];
    for (const ref of refs) {
      const [, , group, name] = ref.replace(/"/g, '').split('/');
      expect(spec.components[group]?.[name], ref).toBeDefined();
    }
  });
});

describe('real responses match the documented schemas', () => {
  let productId: number;
  let alertId: number;
  beforeAll(async () => {
    productId = (await getAs('Planner', '/api/inventory?pageSize=1')).body.items[0].productId;
    alertId = (await getAs('Planner', '/api/alerts')).body.alerts[0].id;
  });

  const reads: Array<[string, string]> = [
    ['/auth/me', '/api/auth/me'],
    ['/dashboard/kpis', '/api/dashboard/kpis'],
    ['/dashboard/trends', '/api/dashboard/trends'],
    ['/inventory', '/api/inventory?status=Low&sort=daysOfCover&pageSize=50'],
    ['/alerts', '/api/alerts'],
    ['/locations', '/api/locations'],
    ['/categories', '/api/categories'],
    ['/ai/status', '/api/ai/status'],
    ['/transfers/suggestions', '/api/transfers/suggestions?limit=20'],
    ['/purchase-orders/draft', '/api/purchase-orders/draft'],
    ['/notifications', '/api/notifications'],
    ['/notifications/settings', '/api/notifications/settings'],
    ['/audit', '/api/audit'],
    ['/analytics/aging', '/api/analytics/aging'],
    ['/analytics/regions', '/api/analytics/regions'],
    ['/status/freshness', '/api/status/freshness'],
    ['/sync/status', '/api/sync/status'],
    ['/sync/runs', '/api/sync/runs'],
    ['/sync/rejections', '/api/sync/rejections'],
    ['/backorders', '/api/backorders?pageSize=100'],
  ];
  it.each(reads)('GET %s', async (specPath, url) => {
    expectMatches(await getAs('Planner', url), specPath, 'get');
  });

  it('GET /products/{id} and /products/{id}/movements', async () => {
    expectMatches(await getAs('Planner', `/api/products/${productId}`), '/products/{id}', 'get');
    expectMatches(await getAs('Planner', `/api/products/${productId}/movements?days=30`), '/products/{id}/movements', 'get');
    expectMatches(await getAs('Planner', '/api/products/999999'), '/products/{id}', 'get');
  });

  it('POST /auth/login (200 and 401) and GET /health', async () => {
    expectMatches(await request(app).post('/api/auth/login').send(DEMO_CREDENTIALS.Planner), '/auth/login', 'post');
    expectMatches(
      await request(app).post('/api/auth/login').send({ email: 'nobody@demo.local', password: 'x' }),
      '/auth/login',
      'post',
    );
    expectMatches(await request(app).get('/api/health'), '/health', 'get');
  });

  it('AI summary and ask (including a follow-up) match AIInsightResponse', async () => {
    const { token } = await loginAs('Planner');
    const post = (url: string, body: object) =>
      request(app).post(url).set('Authorization', `Bearer ${token}`).send(body);
    expectMatches(await post('/api/ai/summary', {}), '/ai/summary', 'post');
    expectMatches(await post('/api/ai/ask', { question: 'Where do we have excess stock in electronics?' }), '/ai/ask', 'post');
    expectMatches(
      await post('/api/ai/ask', { question: 'what about grocery?', previousQuestion: 'What is low in electronics?' }),
      '/ai/ask',
      'post',
    );
  });

  it('Store Manager scope and role rules use the documented shapes', async () => {
    expectMatches(await getAs('Manager', '/api/transfers/suggestions'), '/transfers/suggestions', 'get');
    expectMatches(await getAs('Manager', '/api/audit'), '/audit', 'get'); // 403
    expectMatches(await getAs('Planner', '/api/dashboard/kpis?region=South'), '/dashboard/kpis', 'get');
    expectMatches(await getAs('Planner', '/api/dashboard/trends?days=30'), '/dashboard/trends', 'get');
  });

  it('Phase 2: custom ranges, forecast, and the 403 / 404 / 409 shapes', async () => {
    const { dayKey, addDays } = await import('../src/utils/dates');
    const from = dayKey(addDays(new Date(), -20));
    const to = dayKey(addDays(new Date(), -5));
    expectMatches(await getAs('Planner', `/api/dashboard/trends?from=${from}&to=${to}`), '/dashboard/trends', 'get');
    expectMatches(await getAs('Planner', `/api/products/${productId}/movements?from=${from}&to=${to}`), '/products/{id}/movements', 'get');
    expectMatches(await getAs('Planner', `/api/products/${productId}/forecast`), '/products/{id}/forecast', 'get');
    expectMatches(await getAs('Planner', '/api/products/999999/forecast'), '/products/{id}/forecast', 'get'); // 404
    expectMatches(await getAs('Manager', '/api/sync/runs'), '/sync/runs', 'get'); // 403
    const { token } = await loginAs('Planner');
    const post = (url: string) => request(app).post(url).set('Authorization', `Bearer ${token}`).send({});
    expectMatches(await post('/api/sync/run'), '/sync/run', 'post'); // 409: switched off
    const open = (await getAs('Planner', '/api/backorders?status=Open&pageSize=1')).body.backorders[0];
    expectMatches(await post(`/api/backorders/${open.id}/fulfil`), '/backorders/{id}/fulfil', 'post'); // 409: no stock
    expectMatches(await post('/api/inventory/99999999/apply-forecast'), '/inventory/{id}/apply-forecast', 'post'); // 404
  });

  it('documented error responses use the Error shape', async () => {
    expectMatches(await request(app).get('/api/dashboard/kpis'), '/dashboard/kpis', 'get'); // 401
    expectMatches(await getAs('Planner', '/api/inventory?pageSize=500'), '/inventory', 'get'); // 400
    expectMatches(await getAs('Manager', '/api/dashboard/kpis?locationId=1'), '/dashboard/kpis', 'get'); // 403
    expectMatches(await patchAsBad(alertId), '/alerts/{id}', 'patch'); // 400
  });
});

async function patchAsBad(id: number) {
  const { token } = await loginAs('Planner');
  return request(app).patch(`/api/alerts/${id}`).set('Authorization', `Bearer ${token}`).send({ status: 'Open' });
}
