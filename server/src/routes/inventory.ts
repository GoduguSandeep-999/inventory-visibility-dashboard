/**
 * routes/inventory.ts  (all roles; Managers are limited to their location)
 *   GET /api/inventory              ?search=&locationId=&region=&category=&status=&page=&pageSize=&sort=&order=
 *   GET /api/inventory/export       same filters, no paging -> CSV download of the filtered view
 *   GET /api/inventory/export.xlsx  same filters, no paging -> Excel download (recorded in the audit trail)
 *   POST /api/inventory/:id/apply-forecast   Planner/OpsHead: set the item's reorder point and max
 *                                   stock to the forecast's suggestion (Phase 2, audit-logged)
 */
import { Router, type Request } from 'express';
import { z } from 'zod';
import { STOCK_STATUSES } from '../domain/constants';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import { recordAudit } from '../services/auditService';
import { applyForecastLevels } from '../services/forecastService';
import { assertMayAct } from '../services/transferService';
import {
  INVENTORY_SORT_FIELDS,
  paginate,
  queryInventory,
  type InventoryRow,
} from '../services/inventoryService';
import { applyRegion } from '../services/referenceService';
import { asyncHandler } from '../utils/asyncHandler';
import { toCsv, type CsvColumn } from '../utils/csv';
import { dayKey } from '../utils/dates';
import { toXlsx, type XlsxColumn } from '../utils/xlsx';
import { idParam, REGIONS } from './schemas';

const filterSchema = z.object({
  search: z.string().trim().max(100).optional(),
  locationId: z.coerce.number().int().positive().optional(),
  region: z.enum(REGIONS).optional(),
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

/** The Excel export: same columns as the CSV, with number formats. */
const XLSX_COLUMNS: XlsxColumn<InventoryRow>[] = CSV_COLUMNS.map((c) => ({
  header: c.header,
  value: c.value,
  numFmt: c.header.includes('(INR)') ? '#,##0.00' : undefined,
  width: c.header === 'Product' ? 32 : c.header === 'Location' ? 30 : undefined,
}));

/** Validates the filters, applies role scope and region, and loads the matching rows. */
async function loadFilteredRows(req: Request): Promise<{ rows: InventoryRow[]; filters: z.infer<typeof filterSchema> }> {
  const filters = filterSchema.parse(req.query);
  const scope = await applyRegion(resolveLocationScope(getAuthUser(req), filters.locationId), filters.region);
  return { rows: await queryInventory({ ...filters, locationId: scope }), filters };
}

export const inventoryRouter = Router();

inventoryRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, pageSize, ...filters } = listSchema.parse(req.query);
    const scope = await applyRegion(resolveLocationScope(getAuthUser(req), filters.locationId), filters.region);
    const rows = await queryInventory({ ...filters, locationId: scope });
    res.json(paginate(rows, page, pageSize));
  }),
);

inventoryRouter.get(
  '/export',
  asyncHandler(async (req, res) => {
    const { rows } = await loadFilteredRows(req);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="inventory-${dayKey(new Date())}.csv"`);
    // The BOM (﻿) tells Excel the file is UTF-8, so names with special characters display correctly.
    res.send(`﻿${toCsv(CSV_COLUMNS, rows)}`);
  }),
);

inventoryRouter.get(
  '/export.xlsx',
  asyncHandler(async (req, res) => {
    const { rows, filters } = await loadFilteredRows(req);
    const file = await toXlsx('Inventory', XLSX_COLUMNS, rows);
    const fileName = `inventory-${dayKey(new Date())}.xlsx`;

    const { sort, order, ...applied } = filters;
    await recordAudit(getAuthUser(req), {
      action: 'export.inventory',
      entityType: 'Inventory',
      summary: `Exported ${rows.length.toLocaleString('en-IN')} inventory rows to Excel`,
      details: { fileName, rows: rows.length, filters: applied, sort, order },
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(file);
  }),
);

inventoryRouter.post(
  '/:id/apply-forecast',
  asyncHandler(async (req, res) => {
    const user = getAuthUser(req);
    assertMayAct(user, 'change stock levels');
    const { id } = idParam.parse(req.params);
    res.json(await applyForecastLevels(user, id, resolveLocationScope(user, undefined)));
  }),
);
