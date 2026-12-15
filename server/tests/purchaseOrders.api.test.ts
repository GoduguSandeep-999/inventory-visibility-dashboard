/**
 * tests/purchaseOrders.api.test.ts
 * Purchase-order drafts: lines = items at/below reorder point minus what suggested transfers
 * cover, grouped by supplier; role scope; Excel and CSV downloads with an audit row each.
 * Read-only apart from the audit rows.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { loadInventoryRows } from '../src/services/inventoryService';
import type { PurchaseOrderDraft } from '../src/services/purchaseOrderService';
import { buildTransferSuggestions } from '../src/services/transferService';
import { app, getAs, loginAs } from './helpers';

function binary(res: request.Response, cb: (err: Error | null, body: Buffer) => void) {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
}

describe('GET /api/purchase-orders/draft', () => {
  it('lists reorder lines minus transfer cover, grouped by supplier, biggest first', async () => {
    const res = await getAs('Planner', '/api/purchase-orders/draft');
    expect(res.status).toBe(200);
    const draft = res.body as PurchaseOrderDraft;
    expect(draft.lineCount).toBeGreaterThan(0);
    const values = draft.suppliers.map((s) => s.totalValue);
    expect(values).toEqual([...values].sort((a, b) => b - a));

    const lines = draft.suppliers.flatMap((s) => s.lines);
    expect(lines).toHaveLength(draft.lineCount);
    expect(lines.reduce((sum, l) => sum + l.quantity, 0)).toBe(draft.totalUnits);
    expect(draft.totalValue).toBeCloseTo(lines.reduce((sum, l) => sum + l.lineValue, 0), 1);

    // Recompute from the same building blocks: suggested reorder minus transfer cover.
    const rows = await loadInventoryRows({});
    const cover = new Map<string, number>();
    for (const s of buildTransferSuggestions(rows)) cover.set(`${s.productId}:${s.toLocationId}`, s.quantity);
    const expected = rows
      .filter((r) => r.available <= r.reorderPoint && r.suggestedReorderQty - (cover.get(`${r.productId}:${r.locationId}`) ?? 0) > 0)
      .map((r) => `${r.productId}:${r.locationId}:${r.suggestedReorderQty - (cover.get(`${r.productId}:${r.locationId}`) ?? 0)}`)
      .sort();
    expect(lines.map((l) => `${l.productId}:${l.locationId}:${l.quantity}`).sort()).toEqual(expected);
    for (const l of lines) {
      expect(['Low', 'OutOfStock']).toContain(l.status);
      expect(l.lineValue).toBeCloseTo(l.quantity * l.unitCost, 2);
    }
    // At least one reorder line is reduced or dropped because of a transfer suggestion.
    expect(rows.some((r) => r.suggestedReorderQty > 0 && cover.has(`${r.productId}:${r.locationId}`))).toBe(true);
  });

  it('filters by category and region', async () => {
    const product = await prisma.product.findFirstOrThrow();
    const res = await getAs('Planner', `/api/purchase-orders/draft?category=${encodeURIComponent(product.category)}`);
    expect(res.status).toBe(200);
    for (const s of (res.body as PurchaseOrderDraft).suppliers) {
      expect(s.lines.every((l) => l.category === product.category)).toBe(true);
    }
    const loc = await prisma.location.findFirstOrThrow();
    const ids = new Set((await prisma.location.findMany({ where: { region: loc.region } })).map((l) => l.id));
    const byRegion = await getAs('Planner', `/api/purchase-orders/draft?region=${loc.region}`);
    for (const s of (byRegion.body as PurchaseOrderDraft).suppliers) {
      expect(s.lines.every((l) => ids.has(l.locationId))).toBe(true);
    }
    expect((await getAs('Planner', '/api/purchase-orders/draft?region=Nowhere')).status).toBe(400);
  });

  it('Managers see only their store; another store is 403', async () => {
    const { user } = await loginAs('Manager');
    const res = await getAs('Manager', '/api/purchase-orders/draft');
    expect(res.status).toBe(200);
    for (const s of (res.body as PurchaseOrderDraft).suppliers) {
      expect(s.lines.every((l) => l.locationId === user.locationId)).toBe(true);
    }
    const other = await prisma.location.findFirstOrThrow({ where: { id: { not: user.locationId ?? 0 } } });
    expect((await getAs('Manager', `/api/purchase-orders/draft?locationId=${other.id}`)).status).toBe(403);
  });
});

describe('Purchase-order downloads', () => {
  it('downloads Excel and records purchaseOrder.export', async () => {
    const { token } = await loginAs('Planner');
    const before = await prisma.auditLog.count({ where: { action: 'purchaseOrder.export' } });
    const res = await request(app)
      .get('/api/purchase-orders/draft.xlsx')
      .set('Authorization', `Bearer ${token}`)
      .buffer(true)
      .parse(binary);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/spreadsheetml/);
    expect(res.headers['content-disposition']).toMatch(/purchase-order-draft-.*\.xlsx/);
    expect((res.body as Buffer).subarray(0, 2).toString()).toBe('PK'); // .xlsx is a zip file
    expect(await prisma.auditLog.count({ where: { action: 'purchaseOrder.export' } })).toBe(before + 1);
  });

  it('downloads CSV with a Supplier column and records the export', async () => {
    const res = await getAs('OpsHead', '/api/purchase-orders/draft.csv');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    const [header, ...lines] = res.text.replace(/^﻿/, '').trim().split(/\r\n/);
    expect(header.startsWith('Supplier,SKU,Product')).toBe(true);
    const draft = (await getAs('OpsHead', '/api/purchase-orders/draft')).body as PurchaseOrderDraft;
    expect(lines).toHaveLength(draft.lineCount);
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'purchaseOrder.export' }, orderBy: { id: 'desc' } });
    expect(audit.summary).toMatch(/^Exported a purchase-order draft \(CSV\): \d+ lines/);
    expect(audit.role).toBe('OpsHead');
  });
});
