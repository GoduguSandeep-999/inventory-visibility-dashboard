/**
 * tests/inventory.api.test.ts
 * Inventory explorer API: role filtering, filters, sorting, pagination and CSV export.
 * Seed data: 6 locations x 120 products = 720 inventory items.
 */
import { describe, expect, it } from 'vitest';
import { getAs, loginAs } from './helpers';

interface Row {
  locationId: number;
  productName: string;
  sku: string;
  status: string;
  available: number;
}

describe('GET /api/inventory: role filtering', () => {
  it('Planner sees all 720 items across all locations', async () => {
    const res = await getAs('Planner', '/api/inventory?pageSize=100');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(720);
    expect(new Set((res.body.items as Row[]).map((r) => r.locationId)).size).toBeGreaterThan(1);
  });

  it('OpsHead also sees everything', async () => {
    const res = await getAs('OpsHead', '/api/inventory');
    expect(res.body.total).toBe(720);
  });

  it('Manager sees only their own location (120 items), without asking', async () => {
    const { user } = await loginAs('Manager');
    const res = await getAs('Manager', '/api/inventory?pageSize=100');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(120);
    expect((res.body.items as Row[]).every((r) => r.locationId === user.locationId)).toBe(true);
  });

  it('Manager asking for another location gets 403', async () => {
    const { user } = await loginAs('Manager');
    const other = user.locationId === 1 ? 2 : 1;
    const res = await getAs('Manager', `/api/inventory?locationId=${other}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('Planner can filter to one location', async () => {
    const res = await getAs('Planner', '/api/inventory?locationId=1&pageSize=100');
    expect(res.body.total).toBe(120);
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
    const res = await getAs('Planner', '/api/inventory?search=RICE');
    expect(res.body.total).toBe(6); // Basmati Rice at 6 locations
    const bySku = await getAs('Planner', '/api/inventory?search=gro-001');
    expect(bySku.body.total).toBe(6);
  });

  it('filters by category', async () => {
    const res = await getAs('Planner', '/api/inventory?category=Electronics');
    expect(res.body.total).toBe(120); // 20 products x 6 locations
  });

  it('paginates', async () => {
    const res = await getAs('Planner', '/api/inventory?page=2&pageSize=10');
    expect(res.body).toMatchObject({ page: 2, pageSize: 10, total: 720, totalPages: 72 });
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
    expect(lines).toHaveLength(1 + 120); // header + 20 grocery products x 6 locations
  });

  it('only exports the Manager’s own location', async () => {
    const res = await getAs('Manager', '/api/inventory/export');
    const lines = res.text.trim().split('\r\n');
    expect(lines).toHaveLength(1 + 120);
  });
});
