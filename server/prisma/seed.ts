/**
 * prisma/seed.ts
 * Fills the database with realistic demo data. Run with `npm run seed`, which resets the
 * database, applies migrations and then runs this file.
 *
 * Instead of inventing random stock numbers, it SIMULATES 90 days of trading for every
 * product at every location:
 *   - each day, customers buy stock (Outbound), more at weekends in stores
 *   - when stock gets low, the site reorders: stores usually get a Transfer from a warehouse,
 *     otherwise a supplier purchase order (Inbound) arrives a few days later
 *   - occasional damage/shrinkage creates small Adjustments
 * Because today's quantity is the RESULT of those movements, the history charts, days-of-cover
 * maths and current stock all agree with each other.
 *
 * To get a useful demo mix, each item is given a "scenario" (healthy / low / out / over) that
 * nudges the simulation (e.g. a supplier delay, or a bulk purchase). If the simulation still
 * lands in the wrong band, a final "cycle count" Adjustment corrects it.
 *
 * Randomness comes from a SEEDED generator, so every run produces the same data. That makes
 * demos and screenshots repeatable.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type { MovementType, StockStatus } from '../src/domain/constants';
import { syncAlerts } from '../src/services/alertService';
import { getStockStatus } from '../src/services/stockRules';
import { CATEGORIES, DEMO_USERS, LOCATIONS, MIN_STORES_PER_PRODUCT, type SeedLocation } from './seed-data';

const prisma = new PrismaClient();

const DAYS = 90;
/** Days simulated BEFORE the 90 saved days and then thrown away, so the saved history starts
 *  from a settled, realistic stock level instead of the random opening stock (which used to
 *  make the value trend fall steeply in its first two weeks). */
const WARMUP_DAYS = 30;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

// ─── Seeded random numbers (mulberry32) ─────────────────────────
// Math.random() gives different numbers every run. This tiny generator gives the SAME
// sequence for the same seed, so the demo data is identical on every machine.
function createRandom(seed: number) {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    float: (min: number, max: number): number => min + next() * (max - min),
    int: (min: number, max: number): number => Math.floor(min + next() * (max - min + 1)),
    chance: (probability: number): boolean => next() < probability,
  };
}
const rand = createRandom(20261205);
/** A separate sequence for dating corrections, so the main sequence (and every count) is unchanged. */
const correctionRand = createRandom(20261216);
/** Backorders (Phase 2) get their own sequence too, so adding them changed no other figure. */
const backorderRand = createRandom(20261218);

// ─── Dates ──────────────────────────────────────────────────────
// Day 0 is 89 days ago, day 89 is today.
const now = new Date();
const startOfToday = new Date(now);
startOfToday.setHours(0, 0, 0, 0);

/** A timestamp on simulation day `day`. Never in the future. */
function timeOn(day: number, hour: number, minute = 0): Date {
  const date = new Date(startOfToday.getTime() - (DAYS - 1 - day) * DAY_MS);
  date.setHours(hour, minute, 0, 0);
  return date > now ? new Date(now.getTime() - 60_000) : date;
}

/**
 * Weekday (0 = Sunday) of simulation day `day`, counted as if today were always a Thursday.
 * Using the real calendar would move the weekends, and with them every figure, each time the
 * seed runs on a different day. With a fixed weekday the data is the same on any day; only the
 * dates move forward, so documented figures and screenshots stay correct after a reseed.
 */
const TODAY_WEEKDAY = 4;
function simulatedWeekday(day: number): number {
  return (((TODAY_WEEKDAY - (DAYS - 1 - day)) % 7) + 7) % 7;
}

/** Start of day 0: the first day whose movements are saved. */
const historyStart = timeOn(0, 0);

/** "20261105" for use in sales-order references. */
function dateCode(day: number): string {
  return timeOn(day, 12).toISOString().slice(0, 10).replaceAll('-', '');
}

// ─── References like PO-001001 ──────────────────────────────────
const counters = { PO: 1000, TRF: 500, ADJ: 100 };
function nextRef(prefix: keyof typeof counters): string {
  counters[prefix] += 1;
  return `${prefix}-${String(counters[prefix]).padStart(6, '0')}`;
}

/** Round to a multiple of `step` (suppliers ship in packs), at least one pack. */
function roundTo(value: number, step: number): number {
  return Math.max(step, Math.round(value / step) * step);
}

// ─── Simulation types ───────────────────────────────────────────
type Scenario = 'healthy' | 'low' | 'out' | 'over';

const SCENARIO_STATUS: Record<Scenario, StockStatus> = {
  healthy: 'Healthy',
  low: 'Low',
  out: 'OutOfStock',
  over: 'Overstock',
};

/** About 71% healthy, 12% low, 5% out of stock, 12% overstocked. */
function pickScenario(): Scenario {
  const r = rand.next();
  if (r < 0.05) return 'out';
  if (r < 0.17) return 'low';
  if (r < 0.29) return 'over';
  return 'healthy';
}

interface Site {
  id: number;
  seed: SeedLocation;
}

interface PendingOrder {
  arriveDay: number;
  qty: number;
  reference: string;
}

/** The running state of one product at one location during the simulation. */
interface SimState {
  site: Site;
  dailyDemand: number;
  reorderPoint: number;
  maxStock: number;
  scenario: Scenario;
  /** From this day on, no replenishment arrives (supplier delay) - used for low/out. */
  cutoffDay: number | null;
  /** The day a large bulk purchase arrives - used for overstock. */
  bulkDay: number | null;
  stock: number;
  reserved: number;
  pending: PendingOrder[];
  lastMovementAt: Date | null;
  /** Stock at the end of each saved day (index = day), used to date the final correction. */
  dayEnd: number[];
}

interface MovementRow {
  productId: number;
  locationId: number;
  type: MovementType;
  quantity: number;
  timestamp: Date;
  reference: string;
}

/**
 * Reorder point and max stock, the way a planner would set them:
 *   reorderPoint = daily demand x (lead time + 3 safety days)
 *     -> reorder while there is still enough stock to cover the wait for delivery
 *   maxStock = reorderPoint + 18 days of demand (stores) or 30 days (warehouses)
 */
function stockParams(dailyDemand: number, type: SeedLocation['type']) {
  const leadTimeDays = type === 'Warehouse' ? 7 : 4;
  const safetyDays = 3;
  const reorderPoint = Math.max(3, Math.ceil(dailyDemand * (leadTimeDays + safetyDays)));
  const coverDays = type === 'Warehouse' ? 30 : 18;
  const maxStock = reorderPoint + Math.max(5, Math.ceil(dailyDemand * coverDays));
  return { reorderPoint, maxStock };
}

/** Simulate 90 days for one product across all sites. Appends movements to `rows`. */
function simulateProduct(
  productId: number,
  baseDemand: number,
  sites: Site[],
  rows: MovementRow[],
): SimState[] {
  const states: SimState[] = sites.map((site) => {
    const dailyDemand = baseDemand * site.seed.demandFactor;
    const { reorderPoint, maxStock } = stockParams(dailyDemand, site.seed.type);
    const scenario = pickScenario();
    return {
      site,
      dailyDemand,
      reorderPoint,
      maxStock,
      scenario,
      cutoffDay:
        scenario === 'out'
          ? DAYS - 1 - rand.int(12, 25)
          : scenario === 'low'
            ? DAYS - 1 - rand.int(4, 8)
            : null,
      bulkDay: scenario === 'over' ? rand.int(50, 75) : null,
      stock: rand.int(Math.ceil(reorderPoint * 1.5), Math.floor(maxStock * 0.9)),
      reserved: 0,
      pending: [],
      lastMovementAt: null,
      dayEnd: [],
    };
  });

  const warehouses = states.filter((s) => s.site.seed.type === 'Warehouse');

  // Record a movement and apply it to the running stock.
  const record = (
    s: SimState,
    type: MovementType,
    quantity: number,
    timestamp: Date,
    reference: string,
  ): void => {
    // Warm-up days only move the running stock; their movements are not saved.
    if (timestamp >= historyStart) {
      rows.push({ productId, locationId: s.site.id, type, quantity, timestamp, reference });
    }
    s.stock += quantity;
    if (!s.lastMovementAt || timestamp > s.lastMovementAt) s.lastMovementAt = timestamp;
  };

  for (let day = -WARMUP_DAYS; day < DAYS; day++) {
    const weekday = simulatedWeekday(day);
    const isWeekend = weekday === 0 || weekday === 6;

    // Warehouses are processed first so stores can draw transfers from today's stock.
    for (const s of states) {
      const replenishing = s.cutoffDay === null || day < s.cutoffDay;

      // 1) Purchase orders due today arrive (unless the supplier is "delayed").
      const arriving = s.pending.filter((o) => o.arriveDay === day);
      s.pending = s.pending.filter((o) => o.arriveDay !== day);
      if (replenishing) {
        for (const order of arriving) {
          record(s, 'Inbound', order.qty, timeOn(day, 10, rand.int(0, 59)), order.reference);
        }
      }

      // 2) Overstock scenario: an over-sized bulk purchase lands.
      if (s.bulkDay === day) {
        record(s, 'Inbound', roundTo(s.maxStock * rand.float(1.3, 2.0), 5), timeOn(day, 11), nextRef('PO'));
      }

      // 3) Customer demand. We can't sell more than we have (the rest is a lost sale).
      let demandMultiplier = 1;
      if (s.site.seed.type === 'Store' && isWeekend) demandMultiplier *= 1.3;
      if (s.scenario === 'out' && !replenishing) demandMultiplier *= 1.5; // demand spike
      if (s.bulkDay !== null && day >= s.bulkDay) demandMultiplier *= 0.6; // demand slowed
      const wanted = Math.round(s.dailyDemand * demandMultiplier * rand.float(0.6, 1.4));
      const sold = Math.min(wanted, s.stock);
      if (sold > 0) {
        record(s, 'Outbound', -sold, timeOn(day, 19, rand.int(0, 59)), `SO-${dateCode(day)}-${s.site.seed.code}`);
      }

      // 4) Occasional damage / shrinkage.
      if (s.stock > 3 && rand.chance(0.008)) {
        record(s, 'Adjustment', -rand.int(1, 3), timeOn(day, 17), nextRef('ADJ'));
      }

      // 5) Reorder check. "Position" counts stock already on order, so we don't double-order.
      if (replenishing) {
        const onOrder = s.pending.reduce((sum, o) => sum + o.qty, 0);
        const position = s.stock + onOrder;
        if (position <= s.reorderPoint) {
          const qty = roundTo(s.maxStock * 0.85 - position, 5); // order back up to 85% of max
          // Stores prefer a transfer from a warehouse that can spare it without going low itself.
          const source =
            s.site.seed.type === 'Store' && rand.chance(0.6)
              ? warehouses
                  .filter((w) => w.stock - qty >= w.reorderPoint)
                  .sort((a, b) => b.stock - a.stock)[0]
              : undefined;
          if (source) {
            const reference = nextRef('TRF');
            const at = timeOn(day, 14, rand.int(0, 59));
            record(source, 'Transfer', -qty, at, reference);
            record(s, 'Transfer', qty, at, reference);
          } else {
            s.pending.push({ arriveDay: day + rand.int(3, 7), qty, reference: nextRef('PO') });
          }
        }
      }

      if (day >= 0) s.dayEnd[day] = s.stock;
    }
  }

  // Final touches: reserved stock, and a cycle-count correction if the scenario wasn't reached.
  for (const s of states) {
    const reserveShare = s.site.seed.type === 'Store' ? 0.1 : 0.05;
    s.reserved = s.scenario === 'out' ? 0 : rand.int(0, Math.floor(s.stock * reserveShare));

    const levels = () => ({
      quantityOnHand: s.stock,
      quantityReserved: s.reserved,
      reorderPoint: s.reorderPoint,
      maxStock: s.maxStock,
    });
    if (getStockStatus(levels()) === SCENARIO_STATUS[s.scenario]) continue;

    let target: number;
    switch (s.scenario) {
      case 'healthy': {
        s.reserved = Math.min(s.reserved, Math.floor(s.reorderPoint * 0.2));
        const low = Math.ceil(s.reorderPoint * 1.3) + s.reserved;
        target = rand.int(low, Math.max(low, Math.floor(s.maxStock * 0.85)));
        break;
      }
      case 'low':
        target = rand.int(Math.max(1, Math.ceil(s.reorderPoint * 0.3)), s.reorderPoint) + s.reserved;
        break;
      case 'out':
        target = 0;
        break;
      case 'over':
        target = rand.int(Math.ceil(s.maxStock * 1.2), Math.ceil(s.maxStock * 1.8));
        break;
    }
    if (target !== s.stock) {
      const change = target - s.stock;
      record(s, 'Adjustment', change, timeOn(correctionDay(s, change), 8), nextRef('ADJ'));
    }
  }

  return states;
}

/**
 * The day a cycle-count correction is dated. Dating every correction "today" made the value
 * trend jump on its last day, so each one gets a random day in the last 45 days instead, but
 * only a day from which the corrected stock never dips below zero (the history is rebuilt
 * backwards from today's stock, so an early negative correction could otherwise go negative).
 */
function correctionDay(s: SimState, change: number): number {
  const first = DAYS - 45;
  const valid: number[] = [];
  for (let d = first; d < DAYS; d++) {
    const lowest = Math.min(...s.dayEnd.slice(d));
    if (lowest + change >= 0) valid.push(d);
  }
  return valid.length > 0 ? valid[correctionRand.int(0, valid.length - 1)] : DAYS - 1;
}

async function main(): Promise<void> {
  console.log('Seeding demo data...');

  // Clear tables (children first, because of foreign keys). `migrate reset` already
  // empties the database; this makes `tsx prisma/seed.ts` safe to run directly too.
  await prisma.$transaction([
    prisma.syncRejection.deleteMany(),
    prisma.syncRun.deleteMany(),
    prisma.backorder.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.alert.deleteMany(),
    prisma.stockMovement.deleteMany(),
    prisma.inventoryItem.deleteMany(),
    prisma.user.deleteMany(),
    prisma.product.deleteMany(),
    prisma.location.deleteMany(),
  ]);

  // Locations (warehouses first: the simulation relies on this order).
  const sites: Site[] = [];
  const orderedLocations = [...LOCATIONS].sort((a, b) =>
    a.type === b.type ? 0 : a.type === 'Warehouse' ? -1 : 1,
  );
  for (const seed of orderedLocations) {
    const created = await prisma.location.create({
      data: { name: seed.name, type: seed.type, city: seed.city, region: seed.region },
    });
    sites.push({ id: created.id, seed });
  }

  // Demo users. bcrypt hashes the password, so the database never stores it in plain text.
  // Every location must have exactly one manager, and every manager a real location.
  for (const site of sites) {
    const managers = DEMO_USERS.filter((u) => u.role === 'Manager' && u.locationCode === site.seed.code);
    if (managers.length !== 1) throw new Error(`${site.seed.name} needs exactly one manager (has ${managers.length})`);
  }
  for (const user of DEMO_USERS) {
    const location = user.locationCode ? sites.find((s) => s.seed.code === user.locationCode) : undefined;
    if (user.locationCode && !location) throw new Error(`Unknown location code ${user.locationCode} for ${user.name}`);
    await prisma.user.create({
      data: {
        name: user.name,
        // Stored in lowercase because login lowercases what people type (authService.ts),
        // so "Sandeep@demo.local" in seed-data.ts still matches "sandeep@demo.local" at sign-in.
        email: user.email.trim().toLowerCase(),
        passwordHash: await bcrypt.hash(user.password, 10),
        role: user.role,
        locationId: location?.id ?? null,
      },
    });
  }

  // Products + simulation.
  const movementRows: MovementRow[] = [];
  const inventoryRows: {
    productId: number;
    locationId: number;
    quantityOnHand: number;
    quantityReserved: number;
    reorderPoint: number;
    maxStock: number;
    lastUpdated: Date;
  }[] = [];

  // Every product name must be unique across the whole catalogue (case-insensitive).
  const seen = new Set<string>();
  for (const category of CATEGORIES) {
    for (const [name] of category.products) {
      const key = name.trim().toLowerCase();
      if (seen.has(key)) throw new Error(`Duplicate product name in seed-data.ts: "${name}"`);
      seen.add(key);
    }
  }

  // Create the original 20 products of every category first, then the newer ones, so the
  // first 120 product ids (and links to them) stay the same as the catalogue grows.
  const ordered = [0, 20].flatMap((from) =>
    CATEGORIES.flatMap((category) =>
      category.products
        .map((product, index) => ({ category, product, index }))
        .slice(from, from === 0 ? 20 : undefined),
    ),
  );

  const warehouseSites = sites.filter((s) => s.seed.type === 'Warehouse');
  const storeSites = sites.filter((s) => s.seed.type === 'Store');

  for (const { category, product: [name, unitCost, unitPrice, demand], index } of ordered) {
    // Each store carries its own range: warehouses stock everything, each store a share of
    // the catalogue (rangeShare), and every product sits in at least MIN_STORES_PER_PRODUCT stores.
    const carried = storeSites.filter((s) => rand.chance(s.seed.rangeShare ?? 1));
    for (const s of [...storeSites].sort((a, b) => (b.seed.rangeShare ?? 1) - (a.seed.rangeShare ?? 1))) {
      if (carried.length >= MIN_STORES_PER_PRODUCT) break;
      if (!carried.includes(s)) carried.push(s);
    }
    const productSites = [...warehouseSites, ...storeSites.filter((s) => carried.includes(s))];

    const product = await prisma.product.create({
      data: {
        sku: `${category.skuPrefix}-${String(index + 1).padStart(3, '0')}`,
        name,
        category: category.name,
        unitCost,
        unitPrice,
        supplier: category.suppliers[index % 2],
      },
    });

    for (const s of simulateProduct(product.id, demand, productSites, movementRows)) {
      inventoryRows.push({
        productId: product.id,
        locationId: s.site.id,
        quantityOnHand: s.stock,
        quantityReserved: s.reserved,
        reorderPoint: s.reorderPoint,
        maxStock: s.maxStock,
        lastUpdated: s.lastMovementAt ?? now,
      });
    }
  }

  await prisma.inventoryItem.createMany({ data: inventoryRows });

  // Insert movements in chunks to keep each SQL statement a reasonable size.
  // All chunks go in ONE transaction: a single commit instead of one per chunk, which on
  // Windows (where each commit waits for the disk) is the difference between minutes and seconds.
  const CHUNK = 2000;
  const chunks: MovementRow[][] = [];
  for (let i = 0; i < movementRows.length; i += CHUNK) chunks.push(movementRows.slice(i, i + CHUNK));
  await prisma.$transaction(
    async (tx) => {
      for (const chunk of chunks) await tx.stockMovement.createMany({ data: chunk });
    },
    { timeout: 600_000, maxWait: 60_000 },
  );

  // Alerts: generated from the same rules the app uses at runtime.
  const plan = await syncAlerts(prisma, { now });

  // Make the alert list look lived-in: spread creation times over the last 3 days and
  // mark roughly 30% as already acknowledged.
  const openAlerts = await prisma.alert.findMany({ select: { id: true } });
  await prisma.$transaction(
    openAlerts.map((alert) =>
      prisma.alert.update({
        where: { id: alert.id },
        data: {
          createdAt: new Date(now.getTime() - rand.int(1, 72) * HOUR_MS),
          status: rand.chance(0.3) ? 'Acknowledged' : 'Open',
        },
      }),
    ),
  );

  // Some resolved alerts from earlier weeks, so the history isn't empty.
  const allItems = await prisma.inventoryItem.findMany({ select: { id: true } });
  const history = Array.from({ length: 30 }, () => {
    const createdAt = new Date(now.getTime() - rand.int(10, 80) * DAY_MS);
    const roll = rand.next();
    const [type, severity] =
      roll < 0.7 ? ['LowStock', 'Medium'] : roll < 0.9 ? ['Overstock', 'Low'] : ['OutOfStock', 'High'];
    return {
      inventoryItemId: allItems[rand.int(0, allItems.length - 1)].id,
      type,
      severity,
      status: 'Resolved',
      createdAt,
      resolvedAt: new Date(createdAt.getTime() + rand.int(1, 5) * DAY_MS),
    };
  });
  await prisma.alert.createMany({ data: history });

  // Backorders (Phase 2): customer orders waiting for stock. Open ones sit on out-of-stock items
  // and on a few low items, always for MORE than is available, so none is fulfilled on startup.
  // The fulfilled ones are history from the last month.
  const stocked = await prisma.inventoryItem.findMany({
    select: { productId: true, locationId: true, quantityOnHand: true, quantityReserved: true, reorderPoint: true, maxStock: true },
    orderBy: { id: 'asc' },
  });
  let customerOrder = 0;
  const customerRef = (day: number) => `CO-${dateCode(day)}-${String(++customerOrder).padStart(4, '0')}`;
  const backorders: { productId: number; locationId: number; quantity: number; customerRef: string; status: string; createdAt: Date; fulfilledAt: Date | null }[] = [];
  for (const item of stocked) {
    const status = getStockStatus(item);
    const available = item.quantityOnHand - item.quantityReserved;
    const odds = status === 'OutOfStock' ? 0.3 : status === 'Low' ? 0.03 : 0;
    if (odds === 0 || !backorderRand.chance(odds)) continue;
    const orders = backorderRand.chance(0.25) ? 2 : 1;
    for (let o = 0; o < orders; o++) {
      const day = DAYS - 1 - backorderRand.int(0, 9);
      backorders.push({
        productId: item.productId,
        locationId: item.locationId,
        quantity: Math.max(1, available) + backorderRand.int(2, 20),
        customerRef: customerRef(day),
        status: 'Open',
        createdAt: timeOn(day, backorderRand.int(9, 18), backorderRand.int(0, 59)),
        fulfilledAt: null,
      });
    }
  }
  for (let i = 0; i < 25; i++) {
    const item = stocked[backorderRand.int(0, stocked.length - 1)];
    const day = DAYS - 1 - backorderRand.int(10, 40);
    const createdAt = timeOn(day, backorderRand.int(9, 18), backorderRand.int(0, 59));
    backorders.push({
      productId: item.productId,
      locationId: item.locationId,
      quantity: backorderRand.int(2, 25),
      customerRef: customerRef(day),
      status: 'Fulfilled',
      createdAt,
      fulfilledAt: new Date(createdAt.getTime() + backorderRand.int(2, 8) * DAY_MS),
    });
  }
  await prisma.backorder.createMany({ data: backorders });

  // Summary
  const statusCounts: Record<StockStatus, number> = { Healthy: 0, Low: 0, OutOfStock: 0, Overstock: 0 };
  for (const row of inventoryRows) statusCounts[getStockStatus(row)] += 1;

  console.log('Done.');
  console.table({
    locations: sites.length,
    products: CATEGORIES.reduce((n, c) => n + c.products.length, 0),
    inventoryItems: inventoryRows.length,
    stockMovements: movementRows.length,
    activeAlerts: plan.create.length,
    resolvedHistoryAlerts: history.length,
    openBackorders: backorders.filter((b) => b.status === 'Open').length,
    fulfilledBackorders: backorders.filter((b) => b.status === 'Fulfilled').length,
    users: DEMO_USERS.length,
  });
  console.log('Stock health:');
  console.table(statusCounts);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
