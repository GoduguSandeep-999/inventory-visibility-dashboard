/**
 * tests/import.api.test.ts
 * Stock import: the template, preview with row errors, apply refused while errors exist,
 * a successful apply (Adjustment movements with an IMP- reference + audit row), CSV and Excel
 * parsing, and role checks. Every apply is undone by importing the original values back, so
 * the other test files still see the seeded numbers.
 */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { toXlsx } from '../src/utils/xlsx';
import { app, getAs, loginAs } from './helpers';
import type { Role } from '../src/domain/constants';

interface InvRow {
  productId: number;
  sku: string;
  locationId: number;
  locationName: string;
  quantityOnHand: number;
  quantityReserved: number;
  available: number;
  reorderPoint: number;
  maxStock: number;
}

const HEADER = 'SKU,Location,OnHand,Reserved,ReorderPoint,MaxStock';

const csvFile = (lines: string[]) => Buffer.from([HEADER, ...lines].join('\r\n'), 'utf8').toString('base64');

async function postImport(role: Role, body: object) {
  const { token } = await loginAs(role);
  return request(app).post('/api/import/stock').set('Authorization', `Bearer ${token}`).send(body);
}

/** A Healthy warehouse item that stays Healthy when its stock rises (or falls) by 5. */
let target: InvRow;
let newOnHand: number;
/** A product the Bengaluru store (the Manager's) doesn't stock yet. */
let notStocked: { sku: string };
let restoreNeeded = false;

beforeAll(async () => {
  const res = await getAs('Planner', '/api/inventory?status=Healthy&locationId=1&pageSize=100');
  const rows = res.body.items as InvRow[];
  const pick = rows.find((r) => r.quantityOnHand + 5 <= r.maxStock) ?? rows.find((r) => r.available - 5 > r.reorderPoint);
  if (!pick) throw new Error('No suitable Healthy item for the import test');
  target = pick;
  newOnHand = pick.quantityOnHand + 5 <= pick.maxStock ? pick.quantityOnHand + 5 : pick.quantityOnHand - 5;

  const { user } = await loginAs('Manager');
  const carried = await prisma.inventoryItem.findMany({ where: { locationId: user.locationId ?? -1 }, select: { productId: true } });
  const ids = new Set(carried.map((c) => c.productId));
  const product = await prisma.product.findFirst({ where: { id: { notIn: [...ids] } }, select: { sku: true } });
  if (!product) throw new Error('The Manager’s store stocks every product');
  notStocked = product;
});

afterAll(async () => {
  if (restoreNeeded) {
    await postImport('Planner', {
      fileName: 'restore.csv',
      contentBase64: csvFile([`${target.sku},${target.locationName},${target.quantityOnHand},,,`]),
      mode: 'apply',
    });
  }
});

describe('GET /api/import/template.csv', () => {
  it('returns the header and two example rows', async () => {
    const res = await getAs('Manager', '/api/import/template.csv');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    const lines = res.text.replace(/^﻿/, '').trim().split('\r\n');
    expect(lines[0]).toBe(HEADER);
    expect(lines).toHaveLength(3);
  });
});

describe('POST /api/import/stock: preview', () => {
  it('flags unknown SKU, unknown location, negative OnHand and Reserved above OnHand', async () => {
    const res = await postImport('Planner', {
      fileName: 'stock.csv',
      contentBase64: csvFile([
        `${target.sku},${target.locationName},${newOnHand},,,`,
        `NOPE-999,${target.locationName},10,,,`,
        `${target.sku},Atlantis Store,10,,,`,
        `${target.sku},Delhi,-4,,,`,
        `${target.sku},Hyderabad,10,20,,`,
      ]),
      mode: 'preview',
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ mode: 'preview', fileName: 'stock.csv', reference: null });
    expect(res.body.summary).toMatchObject({ rows: 5, valid: 1, errors: 4, unchanged: 0, newItems: 0, unitsChange: newOnHand - target.quantityOnHand });

    const [ok, sku, loc, negative, reserved] = res.body.rows as Record<string, unknown>[];
    expect(ok).toMatchObject({ line: 2, status: 'update', currentOnHand: target.quantityOnHand, newOnHand, change: newOnHand - target.quantityOnHand, error: null });
    expect(sku).toMatchObject({ line: 3, status: 'error', productName: null });
    expect(sku.error).toMatch(/Unknown SKU/);
    expect(loc.error).toMatch(/Unknown location/);
    expect(negative.error).toMatch(/OnHand must be a whole number/);
    expect(reserved.error).toMatch(/Reserved \(20\) cannot be more than OnHand \(10\)/);
  });

  it('matches columns ignoring case/spaces, locations by city or name start; marks new, unchanged and duplicate rows', async () => {
    const { user } = await loginAs('Manager');
    const store = await prisma.location.findUniqueOrThrow({ where: { id: user.locationId ?? -1 } });
    const content = Buffer.from(
      [
        'sku, Location ,on hand,RESERVED,Reorder Point,max stock',
        `${target.sku.toLowerCase()},${target.locationName.split(' ').slice(0, 2).join(' ')},${target.quantityOnHand},${target.quantityReserved},,`,
        `${notStocked.sku},${store.city},40,0,10,100`,
        `${target.sku},mum,${target.quantityOnHand},,,`,
      ].join('\n'),
    ).toString('base64');
    const res = await postImport('OpsHead', { fileName: 'Stock.CSV', contentBase64: content, mode: 'preview' });
    expect(res.status).toBe(200);
    const rows = res.body.rows as Record<string, unknown>[];
    expect(rows[0]).toMatchObject({ status: 'unchanged', change: 0, location: target.locationName });
    expect(rows[1]).toMatchObject({ status: 'new', currentOnHand: null, newOnHand: 40, change: 40, location: store.name });
    // "mum" is the start of "Mumbai Central Warehouse": the same item as line 2.
    expect(rows[2]).toMatchObject({ status: 'error', location: target.locationName });
    expect(rows[2].error).toMatch(/Duplicate of line 2/);
    expect(res.body.summary).toMatchObject({ rows: 3, valid: 2, errors: 1, unchanged: 1, newItems: 1 });
  });

  it('requires ReorderPoint and MaxStock for a product new to the location', async () => {
    const { user } = await loginAs('Manager');
    const store = await prisma.location.findUniqueOrThrow({ where: { id: user.locationId ?? -1 } });
    const res = await postImport('Planner', {
      fileName: 'new.csv',
      contentBase64: csvFile([`${notStocked.sku},${store.name},40,,,`]),
      mode: 'preview',
    });
    expect(res.body.rows[0].error).toMatch(/ReorderPoint and MaxStock are required/);
  });

  it('reads Excel files the same way', async () => {
    const xlsx = await toXlsx(
      'Stock',
      ['SKU', 'Location', 'OnHand', 'Reserved', 'ReorderPoint', 'MaxStock'].map((header, i) => ({
        header,
        value: (r: (string | number)[]) => r[i],
      })),
      [[target.sku, target.locationName, newOnHand, '', '', '']],
    );
    const res = await postImport('Planner', { fileName: 'stock.xlsx', contentBase64: xlsx.toString('base64'), mode: 'preview' });
    expect(res.status).toBe(200);
    expect(res.body.rows[0]).toMatchObject({ sku: target.sku, status: 'update', newOnHand, error: null });
  });

  it('rejects files with missing columns, unsupported types and bad input with 400', async () => {
    const noOnHand = Buffer.from('SKU,Location\nGRO-001,Delhi').toString('base64');
    const missing = await postImport('Planner', { fileName: 'x.csv', contentBase64: noOnHand, mode: 'preview' });
    expect(missing.status).toBe(400);
    expect(missing.body.error.message).toMatch(/Missing column: OnHand/);
    expect((await postImport('Planner', { fileName: 'x.txt', contentBase64: noOnHand, mode: 'preview' })).status).toBe(400);
    expect((await postImport('Planner', { fileName: 'x.csv', contentBase64: noOnHand, mode: 'dry-run' })).status).toBe(400);
  });
});

describe('POST /api/import/stock: apply', () => {
  it('refuses to apply a file with errors, and saves nothing', async () => {
    const res = await postImport('Planner', {
      fileName: 'stock.csv',
      contentBase64: csvFile([`${target.sku},${target.locationName},${newOnHand},,,`, 'NOPE-999,Delhi,10,,,']),
      mode: 'apply',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body).toMatchObject({ mode: 'preview', reference: null, summary: { errors: 1 } });
    const item = await prisma.inventoryItem.findFirstOrThrow({ where: { productId: target.productId, locationId: target.locationId } });
    expect(item.quantityOnHand).toBe(target.quantityOnHand);
  });

  it('applies a clean file: updates stock, writes an Adjustment movement and an audit row', async () => {
    const res = await postImport('Planner', {
      fileName: 'stock.csv',
      contentBase64: csvFile([`${target.sku},${target.locationName},${newOnHand},,,`]),
      mode: 'apply',
    });
    restoreNeeded = true;
    expect(res.status).toBe(200);
    expect(res.body.mode).toBe('apply');
    expect(res.body.reference).toMatch(/^IMP-\d{6}$/);

    const item = await prisma.inventoryItem.findFirstOrThrow({ where: { productId: target.productId, locationId: target.locationId } });
    expect(item.quantityOnHand).toBe(newOnHand);
    const movements = await prisma.stockMovement.findMany({ where: { reference: res.body.reference } });
    expect(movements).toEqual([
      expect.objectContaining({ type: 'Adjustment', quantity: newOnHand - target.quantityOnHand, productId: target.productId, locationId: target.locationId }),
    ]);
    const audit = await prisma.auditLog.findFirst({ where: { action: 'import.stock', entityId: res.body.reference } });
    expect(audit).toMatchObject({ entityType: 'Import', userName: expect.any(String), role: 'Planner' });

    // Put the original quantity back (a second import, with the next reference).
    const undo = await postImport('Planner', {
      fileName: 'restore.csv',
      contentBase64: csvFile([`${target.sku},${target.locationName},${target.quantityOnHand},,,`]),
      mode: 'apply',
    });
    expect(undo.status).toBe(200);
    expect(undo.body.reference).not.toBe(res.body.reference);
    restoreNeeded = false;
    const restored = await prisma.inventoryItem.findFirstOrThrow({ where: { productId: target.productId, locationId: target.locationId } });
    expect(restored.quantityOnHand).toBe(target.quantityOnHand);
  });
});

describe('POST /api/import/stock: roles', () => {
  it('Managers get 403', async () => {
    const res = await postImport('Manager', { fileName: 'stock.csv', contentBase64: csvFile([]), mode: 'preview' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('requires sign-in', async () => {
    const res = await request(app).post('/api/import/stock').send({});
    expect(res.status).toBe(401);
  });
});
