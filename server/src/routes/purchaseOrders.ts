/**
 * routes/purchaseOrders.ts  (all roles; Managers are limited to their store)
 *   GET /api/purchase-orders/draft?locationId=&region=&category=       -> JSON draft
 *   GET /api/purchase-orders/draft.xlsx   same filters                -> Excel download
 *   GET /api/purchase-orders/draft.csv    same filters                -> CSV download
 * Downloads are recorded in the activity log (purchaseOrder.export).
 */
import { Router, type Request } from 'express';
import { z } from 'zod';
import { getAuthUser } from '../middleware/auth';
import { recordAudit } from '../services/auditService';
import {
  buildPurchaseOrderDraft,
  purchaseOrderCsv,
  purchaseOrderXlsx,
  type PurchaseOrderDraft,
} from '../services/purchaseOrderService';
import { REGIONS, resolveScopeLocationIds } from '../services/transferService';
import { asyncHandler } from '../utils/asyncHandler';
import { dayKey } from '../utils/dates';

const draftQuery = z.object({
  locationId: z.coerce.number().int().positive().optional(),
  region: z.enum(REGIONS).optional(),
  category: z.string().trim().min(1).max(50).optional(),
});

async function draftFor(req: Request): Promise<PurchaseOrderDraft> {
  const { category, ...scope } = draftQuery.parse(req.query);
  const locationIds = await resolveScopeLocationIds(getAuthUser(req), scope);
  return buildPurchaseOrderDraft({ locationIds, category });
}

async function auditExport(req: Request, draft: PurchaseOrderDraft, format: 'Excel' | 'CSV'): Promise<void> {
  const value = Math.round(draft.totalValue).toLocaleString('en-IN');
  await recordAudit(getAuthUser(req), {
    action: 'purchaseOrder.export',
    entityType: 'PurchaseOrder',
    entityId: null,
    summary: `Exported a purchase-order draft (${format}): ${draft.lineCount} lines, ${draft.totalUnits.toLocaleString('en-IN')} units, ₹${value} across ${draft.suppliers.length} suppliers`,
    details: { format, filters: req.query, lineCount: draft.lineCount, totalUnits: draft.totalUnits, totalValue: draft.totalValue },
  });
}

export const purchaseOrdersRouter = Router();

purchaseOrdersRouter.get(
  '/draft',
  asyncHandler(async (req, res) => {
    res.json(await draftFor(req));
  }),
);

purchaseOrdersRouter.get(
  '/draft.xlsx',
  asyncHandler(async (req, res) => {
    const draft = await draftFor(req);
    const file = await purchaseOrderXlsx(draft);
    await auditExport(req, draft, 'Excel');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="purchase-order-draft-${dayKey(new Date())}.xlsx"`);
    res.send(file);
  }),
);

purchaseOrdersRouter.get(
  '/draft.csv',
  asyncHandler(async (req, res) => {
    const draft = await draftFor(req);
    await auditExport(req, draft, 'CSV');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="purchase-order-draft-${dayKey(new Date())}.csv"`);
    // The BOM tells Excel the file is UTF-8.
    res.send(`﻿${purchaseOrderCsv(draft)}`);
  }),
);
