/**
 * tests/sync.api.test.ts  (Phase 2: ERP/WMS data sync)
 * Runs the sync with a test source against the seeded test database. The valid rows add and
 * then take away one unit, so stock ends where it started; everything the test writes is
 * removed afterwards, so other test files still see the seeded data.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { createHttpErpSource, retryDelayMs, simulatedErpSource, SIMULATED_BAD_ROWS, type SourceRow, type SyncSource } from '../src/services/sync/sources';
import { listSyncRejections, runSync } from '../src/services/sync/syncService';
import { getAs, postAs } from './helpers';

const PREFIX = 'TEST-SYNC-';

interface Target {
  id: number;
  sku: string;
  locationName: string;
  onHand: number;
}
let target: Target;

function sourceOf(rows: SourceRow[], cursor = '2026-12-18T09:00:00.000Z'): SyncSource {
  return { name: 'simulated', fetchChanges: async () => ({ rows, cursor }) };
}

async function cleanUp() {
  await prisma.stockMovement.deleteMany({ where: { reference: { startsWith: PREFIX } } });
  await prisma.stockMovement.deleteMany({ where: { reference: { startsWith: 'ERP-' } } });
  await prisma.syncRun.deleteMany();
}

beforeAll(async () => {
  // A healthy item far from both thresholds, so ±1 unit changes no alert.
  const items = await prisma.inventoryItem.findMany({
    include: { product: { select: { sku: true } }, location: { select: { name: true } } },
    orderBy: { id: 'asc' },
  });
  const item = items.find(
    (i) => i.quantityOnHand - i.quantityReserved > i.reorderPoint + 20 && i.quantityOnHand < i.maxStock - 20,
  );
  if (!item) throw new Error('No healthy item to test with');
  target = { id: item.id, sku: item.product.sku, locationName: item.location.name, onHand: item.quantityOnHand };
});

afterAll(async () => {
  await cleanUp();
  await prisma.inventoryItem.update({ where: { id: target.id }, data: { quantityOnHand: target.onHand } });
});

describe('runSync', () => {
  it('loads valid rows, rejects bad ones with a reason, and logs the run', async () => {
    const now = new Date();
    const at = new Date(now.getTime() - 60_000).toISOString();
    const row = (over: Partial<Record<string, unknown>>) => ({
      reference: `${PREFIX}1`,
      sku: target.sku,
      location: target.locationName,
      type: 'Inbound',
      quantity: 1,
      timestamp: at,
      ...over,
    });
    const rows = [
      row({}),
      row({ reference: `${PREFIX}2`, type: 'Outbound', quantity: -1 }),
      row({}), // the same row again: skipped, not loaded twice
      row({ reference: `${PREFIX}3`, sku: 'NOPE-000' }),
      row({ reference: `${PREFIX}4`, location: 'Atlantis' }),
      row({ reference: `${PREFIX}5`, type: 'Outbound', quantity: -(target.onHand + 1000) }),
      row({ reference: `${PREFIX}6`, type: 'Inbound', quantity: -3 }),
      row({ reference: `${PREFIX}7`, timestamp: new Date(now.getTime() + 3_600_000).toISOString() }),
      row({ reference: `${PREFIX}8`, quantity: 'ten' }),
    ];

    const result = await runSync(prisma, sourceOf(rows), now);

    expect(result).toMatchObject({ status: 'Succeeded', rowsRead: 9, rowsApplied: 2, rowsSkipped: 1, rowsRejected: 6 });
    const item = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: target.id } });
    expect(item.quantityOnHand).toBe(target.onHand); // +1 then -1
    const loaded = await prisma.stockMovement.findMany({ where: { reference: { startsWith: PREFIX } } });
    expect(loaded.map((m) => m.reference).sort()).toEqual([`${PREFIX}1`, `${PREFIX}2`]);

    const { rejections } = await listSyncRejections(prisma, 1, 50, result.id);
    const reasons = rejections.map((r) => `${r.reference}: ${r.reason}`).sort();
    expect(reasons).toEqual([
      expect.stringMatching(/^TEST-SYNC-3: Unknown SKU NOPE-000/),
      expect.stringMatching(/^TEST-SYNC-4: Unknown location "Atlantis"/),
      expect.stringMatching(/^TEST-SYNC-5: Stock would go below zero/),
      expect.stringMatching(/^TEST-SYNC-6: A delivery \(Inbound\) must add stock/),
      expect.stringMatching(/^TEST-SYNC-7: Timestamp is in the future/),
      expect.stringMatching(/^TEST-SYNC-8: quantity:/),
    ]);
  });

  it('is idempotent: running the same rows again loads nothing new', async () => {
    const at = new Date(Date.now() - 60_000).toISOString();
    const rows = [
      { reference: `${PREFIX}1`, sku: target.sku, location: target.locationName, type: 'Inbound', quantity: 1, timestamp: at },
    ];
    const result = await runSync(prisma, sourceOf(rows));
    expect(result).toMatchObject({ status: 'Succeeded', rowsApplied: 0, rowsSkipped: 1, rowsRejected: 0 });
  });

  it('records a failed run with the error, and the next run continues from the last good cursor', async () => {
    const failing: SyncSource = {
      name: 'simulated',
      fetchChanges: async () => {
        throw new Error('ERP answered 503 Service Unavailable');
      },
    };
    const result = await runSync(prisma, failing);
    expect(result.status).toBe('Failed');
    expect(result.error).toBe('ERP answered 503 Service Unavailable');

    let cursorSeen: string | null = 'not called';
    await runSync(prisma, {
      name: 'simulated',
      fetchChanges: async ({ cursor }) => {
        cursorSeen = cursor;
        return { rows: [], cursor: null };
      },
    });
    expect(cursorSeen).toBe('2026-12-18T09:00:00.000Z');
  });

  it('the simulated ERP feed sends valid rows plus two bad ones', async () => {
    // The feed changes random items, which can raise alerts or fulfil backorders: snapshot
    // everything it may touch and put it back afterwards.
    const [items, alerts, backorders] = await Promise.all([
      prisma.inventoryItem.findMany({ select: { id: true, quantityOnHand: true, quantityReserved: true } }),
      prisma.alert.findMany(),
      prisma.backorder.findMany(),
    ]);
    try {
      const result = await runSync(prisma, simulatedErpSource, new Date());
      expect(result.status).toBe('Succeeded');
      expect(result.rowsRejected).toBe(SIMULATED_BAD_ROWS);
      expect(result.rowsApplied).toBeGreaterThan(0);
    } finally {
      await prisma.stockMovement.deleteMany({ where: { OR: [{ reference: { startsWith: 'ERP-' } }, { reference: { startsWith: 'BO-' } }] } });
      await prisma.$transaction([
        ...items.map((b) =>
          prisma.inventoryItem.update({ where: { id: b.id }, data: { quantityOnHand: b.quantityOnHand, quantityReserved: b.quantityReserved } }),
        ),
        prisma.alert.deleteMany(),
        prisma.alert.createMany({ data: alerts }),
        prisma.backorder.deleteMany(),
        prisma.backorder.createMany({ data: backorders }),
      ]);
    }
  });
});

describe('HTTP ERP source', () => {
  it('retries 503 / 429 with back-off (honouring Retry-After), then reads rows and cursor', async () => {
    const answers = [
      new Response('busy', { status: 503 }),
      new Response('slow down', { status: 429, headers: { 'Retry-After': '2' } }),
      Response.json({ rows: [{ reference: 'R1' }, 'junk'], cursor: 'c-2' }),
    ];
    const waits: number[] = [];
    const urls: string[] = [];
    const source = createHttpErpSource('https://erp.example.test/changes', {
      apiKey: 'k',
      fetchImpl: (async (url: URL) => {
        urls.push(String(url));
        return answers.shift()!;
      }) as unknown as typeof fetch,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });
    const batch = await source.fetchChanges({ cursor: 'c-1', now: new Date(), db: prisma });
    expect(batch).toEqual({ rows: [{ reference: 'R1' }], cursor: 'c-2' });
    expect(waits).toEqual([1000, 2000]);
    expect(urls[0]).toBe('https://erp.example.test/changes?since=c-1');
  });

  it('gives up on a 401 without retrying', async () => {
    let calls = 0;
    const source = createHttpErpSource('https://erp.example.test/changes', {
      fetchImpl: (async () => {
        calls++;
        return new Response('no', { status: 401, statusText: 'Unauthorized' });
      }) as unknown as typeof fetch,
      sleep: async () => undefined,
    });
    await expect(source.fetchChanges({ cursor: null, now: new Date(), db: prisma })).rejects.toThrow('ERP answered 401 Unauthorized');
    expect(calls).toBe(1);
  });

  it('retry delays: Retry-After wins, otherwise 1s, 2s, 4s', () => {
    expect(retryDelayMs(1, null)).toBe(1000);
    expect(retryDelayMs(3, null)).toBe(4000);
    expect(retryDelayMs(2, '7')).toBe(7000);
  });
});

describe('sync API', () => {
  it('Planner sees the run history and rejected rows; a Store Manager gets 403', async () => {
    const runs = await getAs('Planner', '/api/sync/runs');
    expect(runs.status).toBe(200);
    expect(runs.body.runs.length).toBeGreaterThan(0);
    expect(runs.body.runs[0]).toHaveProperty('rowsRejected');
    const rejections = await getAs('OpsHead', '/api/sync/rejections?pageSize=5');
    expect(rejections.status).toBe(200);
    expect(rejections.body.rejections.length).toBeGreaterThan(0);
    expect((await getAs('Manager', '/api/sync/runs')).status).toBe(403);
  });

  it('POST /sync/run is refused (409) while the sync is switched off', async () => {
    const status = await getAs('Planner', '/api/sync/status');
    expect(status.body).toMatchObject({ enabled: false, source: 'off', intervalMinutes: 15, staleAfterMinutes: 30 });
    const res = await postAs('Planner', '/api/sync/run');
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/switched off/);
  });

  it('freshness reports the last successful sync; no banner while the sync is off', async () => {
    const res = await getAs('Manager', '/api/status/freshness');
    expect(res.status).toBe(200);
    expect(res.body.syncEnabled).toBe(false);
    expect(res.body.syncStale).toBe(false);
    expect(res.body.lastSyncAt).not.toBeNull();
    expect(res.body.syncStaleAfterMinutes).toBe(30);
  });
});
