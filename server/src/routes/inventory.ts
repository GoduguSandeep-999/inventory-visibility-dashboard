/**
 * routes/inventory.ts  (all roles; Managers are limited to their location)
 *   GET /api/inventory         ?search=&locationId=&category=&status=&page=&pageSize=&sort=&order=
 *   GET /api/inventory/export  same filters, no paging -> CSV download of the filtered view
 */
import { Router } from 'express';
import { z } from 'zod';
import { STOCK_STATUSES } from '../domain/constants';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import {
  INVENTORY_SORT_FIELDS,
  paginate,
  queryInventory,
  type InventoryRow,
} from '../services/inventoryService';
import { asyncHandler } from '../utils/asyncHandler';
import { toCsv, type CsvColumn } from '../utils/csv';
import { dayKey } from '../utils/dates';

const filterSchema = z.object({
  search: z.string().trim().max(100).optional(),
  locationId: z.coerce.number().int().positive().optional(),
  category: z.string().trim().max(50).optional(),
  status: z.enum(STOCK_STATUSES).optional(),
  sort: z.enum(INVENTORY_SORT_FIELDS).default('productName'),
  order: z.enum(['asc', 'desc']).default('asc'),
});

const listSchema = filterSchema.extend({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const CSV_COLUMNS: CsvColumn<InventoryRow>[] = [
  { header: 'SKU', value: (r) => r.sku },
  { header: 'Product', value: (r) => r.productName },
  { header: 'Category', value: (r) => r.category },
  { header: 'Location', value: (r) => r.locationName },
  { header: 'Status', value: (r) => r.status },
  { header: 'On Hand', value: (r) => r.quantityOnHand },
  { header: 'Reserved', value: (r) => r.quantityReserved },
  { header: 'Available', value: (r) => r.available },
  { header: 'Reorder Point', value: (r) => r.reorderPoint },
  { header: 'Max Stock', value: (r) => r.maxStock },
  { header: 'Unit Cost (INR)', value: (r) => r.unitCost },
  { header: 'Stock Value (INR)', value: (r) => r.stockValue },
  { header: 'Avg Daily Outbound', value: (r) => r.avgDailyOutbound },
  { header: 'Days of Cover', value: (r) => r.daysOfCover },
  { header: 'Suggested Reorder Qty', value: (r) => r.suggestedReorderQty },
  { header: 'Last Updated', value: (r) => r.lastUpdated.toISOString() },
];

export const inventoryRouter = Router();

inventoryRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, pageSize, ...filters } = listSchema.parse(req.query);
    const locationId = resolveLocationScope(getAuthUser(req), filters.locationId);
    const rows = await queryInventory({ ...filters, locationId });
    res.json(paginate(rows, page, pageSize));
  }),
);

inventoryRouter.get(
  '/export',
  asyncHandler(async (req, res) => {
    const filters = filterSchema.parse(req.query);
    const locationId = resolveLocationScope(getAuthUser(req), filters.locationId);
    const rows = await queryInventory({ ...filters, locationId });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="inventory-${dayKey(new Date())}.csv"`);
    // The BOM (﻿) tells Excel the file is UTF-8, so names with special characters display correctly.
    res.send(`﻿${toCsv(CSV_COLUMNS, rows)}`);
  }),
);
