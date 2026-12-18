/**
 * services/sync/sources.ts
 * Where the ERP/WMS data sync reads its changes from (Phase 2).
 *
 * A source answers one question: "what changed since <cursor>?" It returns stock movements
 * (sales, deliveries, transfers, adjustments) plus the cursor to continue from next time.
 * Every row names the product by SKU and the location by name or city, the way an ERP export
 * does; the sync service validates each row before anything is saved.
 *
 *   simulated  a built-in fake ERP feed, so the feature can be demonstrated and tested without
 *              a real system. It is deterministic for a given time, and every batch contains
 *              two deliberately bad rows so the rejection queue can be seen working.
 *   http       a real ERP endpoint: GET <ERP_URL>?since=<cursor>, answering
 *              { "rows": [...], "cursor": "..." }. Up to 3 retries with exponential back-off,
 *              honouring the Retry-After header on 429 / 503.
 */
import type { PrismaClient } from '@prisma/client';
import { env } from '../../config/env';
import type { SyncSourceName } from '../../domain/constants';

/** One row as the source sends it. Not trusted: the sync service validates it. */
export type SourceRow = Record<string, unknown>;

export interface SourceBatch {
  rows: SourceRow[];
  /** Where the next run continues from; null keeps the previous cursor. */
  cursor: string | null;
}

export interface SyncSource {
  name: SyncSourceName;
  fetchChanges(input: { cursor: string | null; now: Date; db: PrismaClient }): Promise<SourceBatch>;
}

// ─── Simulated ERP ──────────────────────────────────────────────

/** Small deterministic random generator (mulberry32), seeded from the run time. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function stamp(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}${p(now.getHours())}${p(now.getMinutes())}`;
}

/** Rows in one simulated batch: 10 good ones and 2 bad ones. */
export const SIMULATED_GOOD_ROWS = 10;
export const SIMULATED_BAD_ROWS = 2;

export const simulatedErpSource: SyncSource = {
  name: 'simulated',
  async fetchChanges({ now, db }) {
    const rand = seededRandom(Math.floor(now.getTime() / 60_000));
    const items = await db.inventoryItem.findMany({
      where: { quantityOnHand: { gt: 20 } },
      select: { quantityOnHand: true, product: { select: { sku: true } }, location: { select: { name: true, type: true } } },
      orderBy: { id: 'asc' },
    });
    const rows: SourceRow[] = [];
    const batch = stamp(now);
    const pick = () => items[Math.floor(rand() * items.length)];
    if (items.length === 0) return { rows, cursor: now.toISOString() };

    for (let i = 0; i < SIMULATED_GOOD_ROWS; i++) {
      const item = pick();
      // Stores mostly sell; warehouses mostly receive deliveries.
      const inbound = item.location.type === 'Warehouse' ? rand() < 0.7 : rand() < 0.1;
      const quantity = inbound ? 10 + Math.floor(rand() * 40) : -(1 + Math.floor(rand() * Math.min(8, item.quantityOnHand - 1)));
      rows.push({
        reference: `ERP-${batch}-${String(i + 1).padStart(3, '0')}`,
        sku: item.product.sku,
        location: item.location.name,
        type: inbound ? 'Inbound' : 'Outbound',
        quantity,
        timestamp: new Date(now.getTime() - (SIMULATED_GOOD_ROWS - i) * 60_000).toISOString(),
      });
    }
    // Two rows a real feed sends now and then: an SKU we don't know, and a sale larger than the stock.
    const big = pick();
    rows.push(
      {
        reference: `ERP-${batch}-901`,
        sku: 'UNKNOWN-999',
        location: big.location.name,
        type: 'Outbound',
        quantity: -2,
        timestamp: now.toISOString(),
      },
      {
        reference: `ERP-${batch}-902`,
        sku: big.product.sku,
        location: big.location.name,
        type: 'Outbound',
        quantity: -(big.quantityOnHand + 50),
        timestamp: now.toISOString(),
      },
    );
    return { rows, cursor: now.toISOString() };
  },
};

// ─── HTTP ERP ───────────────────────────────────────────────────

export const HTTP_MAX_RETRIES = 3;

type Fetch = typeof fetch;
type Sleep = (ms: number) => Promise<void>;
const realSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Wait before retry `attempt` (1-based): Retry-After when the server sent one, else 1s, 2s, 4s. */
export function retryDelayMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds, 300) * 1000;
  return 1000 * 2 ** (attempt - 1);
}

export function createHttpErpSource(
  url: string,
  options: { apiKey?: string; fetchImpl?: Fetch; sleep?: Sleep } = {},
): SyncSource {
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? realSleep;
  return {
    name: 'http',
    async fetchChanges({ cursor }) {
      const target = new URL(url);
      if (cursor) target.searchParams.set('since', cursor);
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (options.apiKey) headers.Authorization = `Bearer ${options.apiKey}`;

      let lastError = '';
      let retryAfter: string | null = null;
      for (let attempt = 0; attempt <= HTTP_MAX_RETRIES; attempt++) {
        if (attempt > 0) await sleep(retryDelayMs(attempt, retryAfter));
        retryAfter = null;
        let res: Response;
        try {
          res = await fetchImpl(target, { headers, signal: AbortSignal.timeout(30_000) });
        } catch (error) {
          lastError = error instanceof Error ? error.message : String(error); // network error: retry
          continue;
        }
        if (res.ok) {
          const body = (await res.json()) as { rows?: unknown; cursor?: unknown };
          if (!Array.isArray(body.rows)) throw new Error('ERP response has no "rows" list');
          return {
            rows: body.rows.filter((r): r is SourceRow => typeof r === 'object' && r !== null),
            cursor: typeof body.cursor === 'string' ? body.cursor : null,
          };
        }
        lastError = `ERP answered ${res.status} ${res.statusText}`.trim();
        // Client errors other than rate limiting won't get better by retrying.
        if (res.status < 500 && res.status !== 429) break;
        retryAfter = res.headers.get('retry-after');
      }
      throw new Error(lastError || 'ERP request failed');
    },
  };
}

/** The source chosen by SYNC_SOURCE, or null when the sync is switched off. */
export function configuredSource(): SyncSource | null {
  if (env.SYNC_SOURCE === 'simulated') return simulatedErpSource;
  if (env.SYNC_SOURCE === 'http' && env.ERP_URL) return createHttpErpSource(env.ERP_URL, { apiKey: env.ERP_API_KEY });
  return null;
}
