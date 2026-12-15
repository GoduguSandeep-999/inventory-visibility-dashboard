/**
 * tests/inventory.api.test.ts
 * Inventory explorer API: role filtering, region filter, filters, sorting, pagination, CSV and Excel export.
 * Seed data: 18 locations (5 warehouses, 13 stores), 180 products. Warehouses stock every product;
 * each store carries its own range, so there are 2,264 inventory items (not 18 x 180 = 3,240).
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { readSheet } from '../src/utils/xlsx';
import { app, getAs, loginAs } from './helpers';

interface Row {
  locationId: number;
  productName: string;
  sku: string;
  status: string;
  available: number;
}

describe('GET /api/inventory: role filtering', () => {
  it('Planner sees all 2,264 items across all locations', async () => {
    const res = await getAs('Planner', '/api/inventory?pageSize=100');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2264);
    expect(new Set((res.body.items as Row[]).map((r) => r.locationId)).size).toBeGreaterThan(1);
  });

  it('OpsHead also sees everything', async () => {
    const res = await getAs('OpsHead', '/api/inventory');
    expect(res.body.total).toBe(2264);
  });

  it('Manager sees only their own store’s range (149 items), without asking', async () => {
    const { user } = await loginAs('Manager');
    const res = await getAs('Manager', '/api/inventory?pageSize=100');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(149);
    expect((res.body.items as Row[]).every((r) => r.locationId === user.locationId)).toBe(true);
  });

  it('Manager asking for another location gets 403', async () => {
    const { user } = await loginAs('Manager');
    const other = user.locationId === 1 ? 2 : 1;
    const res = await getAs('Manager', `/api/inventory?locationId=${other}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('Planner can filter to one location; warehouses stock every product', async () => {
    const res = await getAs('Planner', '/api/inventory?locationId=1&pageSize=100');
    expect(res.body.total).toBe(180); // Mumbai Central Warehouse: the full catalogue
    expect((res.body.items as Row[]).every((r) => r.locationId === 1)).toBe(true);
  });
});

describe('GET /api/inventory: filters, sort, pagination', () => {
  it('filters by status', async () => {
    const res = await getAs('Planner', '/api/inventory?status=Low&pageSize=100');
    expect(res.body.total).toBeGreaterThan(0);
    expect((res.body.items as Row[]).every((r) => r.status === 'Low')).toBe(true);
  });

  it('searches product name or SKU, case-insensitively', async () => {
    const res = await getAs('Planner', '/api/inventory?search=BASMATI');
    expect(res.body.total).toBe(11); // Basmati Rice 5kg: 5 warehouses + 6 of the 13 stores
    const bySku = await getAs('Planner', '/api/inventory?search=gro-001');
    expect(bySku.body.total).toBe(11); // 5 warehouses + 6 of the 13 stores
  });

  it('filters by category', async () => {
    const res = await getAs('Planner', '/api/inventory?category=Electronics&pageSize=100');
    expect(res.body.total).toBeGreaterThan(30 * 5); // at least every warehouse's 30 electronics
    expect(res.body.total).toBeLessThan(30 * 18); // but not every store carries every product
    expect((res.body.items as (Row & { category: string })[]).every((r) => r.category === 'Electronics')).toBe(true);
  });

  it('paginates', async () => {
    const res = await getAs('Planner', '/api/inventory?page=2&pageSize=10');
    expect(res.body).toMatchObject({ page: 2, pageSize: 10, total: 2264, totalPages: 227 });
    expect(res.body.items).toHaveLength(10);
  });

  it('sorts by a numeric field descending', async () => {
    const res = await getAs('Planner', '/api/inventory?sort=available&order=desc&pageSize=50');
    const values = (res.body.items as Row[]).map((r) => r.available);
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });

  it('rejects invalid query values with 400', async () => {
    expect((await getAs('Planner', '/api/inventory?status=Broken')).status).toBe(400);
    expect((await getAs('Planner', '/api/inventory?page=0')).status).toBe(400);
    expect((await getAs('Planner', '/api/inventory?pageSize=1000')).status).toBe(400);
    expect((await getAs('Planner', '/api/inventory?sort=password')).status).toBe(400);
  });
});

describe('GET /api/inventory/export', () => {
  it('returns a CSV of the filtered view', async () => {
    const res = await getAs('Planner', '/api/inventory/export?category=Grocery');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="inventory-\d{4}-\d{2}-\d{2}\.csv"/);
    const lines = res.text.replace(/^﻿/, '').trim().split('\r\n');
    expect(lines[0]).toMatch(/^SKU,Product,Category,Location,Status/);
    expect(lines).toHaveLength(1 + 377); // header + grocery stock lines across all 18 locations
  });

  it('only exports the Manager’s own location', async () => {
    const res = await getAs('Manager', '/api/inventory/export');
    const lines = res.text.trim().split('\r\n');
    expect(lines).toHaveLength(1 + 149); // header + Bengaluru store's range
  });
});

describe('region filter', () => {
  it('limits rows to locations in that region, and intersects with locationId', async () => {
    const all = (await getAs('Planner', '/api/inventory?pageSize=1')).body.total as number;
    const res = await getAs('Planner', '/api/inventory?region=East&pageSize=100');
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.total).toBeLessThan(all);
    const east = await prisma.location.findMany({ where: { region: 'East' }, select: { id: true } });
    const ids = new Set(east.map((l) => l.id));
    expect((res.body.items as Row[]).every((r) => ids.has(r.locationId))).toBe(true);

    // Mumbai (id 1) is in the West: with region=West it stays, with region=East nothing matches.
    expect((await getAs('Planner', '/api/inventory?locationId=1&region=West')).body.total).toBe(180);
    expect((await getAs('Planner', '/api/inventory?locationId=1&region=East')).body.total).toBe(0);
  });

  it('a Manager filtering by another region sees nothing; a bad region is a 400', async () => {
    expect((await getAs('Manager', '/api/inventory?region=South')).body.total).toBe(149); // Bengaluru is in the South
    expect((await getAs('Manager', '/api/inventory?region=North')).body.total).toBe(0);
    expect((await getAs('Planner', '/api/inventory?region=Mars')).status).toBe(400);
  });
});

describe('GET /api/inventory/export.xlsx', () => {
  it('returns an Excel file of the filtered view and records the export', async () => {
    const before = await prisma.auditLog.count({ where: { action: 'export.inventory' } });
    const { token } = await loginAs('Planner');
    const res = await request(app)
      .get('/api/inventory/export.xlsx?category=Grocery')
      .set('Authorization', `Bearer ${token}`)
      .buffer(true)
      .parse((r, done) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="inventory-\d{4}-\d{2}-\d{2}\.xlsx"/);
    const rows = await readSheet(res.body as Buffer, 'x.xlsx');
    expect(rows).toHaveLength(377);
    expect(rows[0]).toHaveProperty('SKU');
    expect(await prisma.auditLog.count({ where: { action: 'export.inventory' } })).toBe(before + 1);
  });
});
