/**
 * services/purchaseOrderService.ts
 * Draft purchase orders: "what should we buy from each supplier right now?"
 *
 *   - A line is an item at or below its reorder point (Low / Out of Stock) with a suggested
 *     reorder quantity (inventoryMetrics.suggestedReorderQuantity: back up to maxStock, in
 *     packs of 5).
 *   - Units a suggested transfer already brings to that item are subtracted first: there is
 *     no point buying what another location can spare. A fully covered item has no line.
 *   - Lines are grouped by supplier; suppliers are sorted by order value, biggest first.
 *
 * The draft can be downloaded as Excel or CSV (one row per line, with a Supplier column).
 */
import type { StockStatus } from '../domain/constants';
import { toCsv, type CsvColumn } from '../utils/csv';
import { toXlsx, type XlsxColumn } from '../utils/xlsx';
import { loadInventoryRows } from './inventoryService';
import { buildTransferSuggestions } from './transferService';

export interface PurchaseOrderLine {
  productId: number;
  sku: string;
  productName: string;
  category: string;
  locationId: number;
  locationName: string;
  status: StockStatus;
  available: number;
  reorderPoint: number;
  quantity: number;
  unitCost: number;
  lineValue: number;
}

export interface SupplierOrder {
  supplier: string;
  totalUnits: number;
  totalValue: number;
  lines: PurchaseOrderLine[];
}

export interface PurchaseOrderDraft {
  generatedAt: string;
  totalUnits: number;
  totalValue: number;
  lineCount: number;
  suppliers: SupplierOrder[];
}

export interface PurchaseOrderScope {
  /** Locations in scope, or undefined for all. */
  locationIds?: number[];
  category?: string;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

export async function buildPurchaseOrderDraft(scope: PurchaseOrderScope, now = new Date()): Promise<PurchaseOrderDraft> {
  // Transfers are worked out across ALL locations (a donor may be outside the scope).
  const allRows = await loadInventoryRows({}, now);
  const coveredByTransfer = new Map<string, number>();
  for (const s of buildTransferSuggestions(allRows)) {
    const key = `${s.productId}:${s.toLocationId}`;
    coveredByTransfer.set(key, (coveredByTransfer.get(key) ?? 0) + s.quantity);
  }

  const inScope = scope.locationIds ? new Set(scope.locationIds) : undefined;
  const bySupplier = new Map<string, PurchaseOrderLine[]>();
  for (const row of allRows) {
    if (inScope && !inScope.has(row.locationId)) continue;
    if (scope.category && row.category !== scope.category) continue;
    if (row.available > row.reorderPoint || row.suggestedReorderQty <= 0) continue;

    const quantity = row.suggestedReorderQty - (coveredByTransfer.get(`${row.productId}:${row.locationId}`) ?? 0);
    if (quantity <= 0) continue;

    const lines = bySupplier.get(row.supplier) ?? [];
    lines.push({
      productId: row.productId,
      sku: row.sku,
      productName: row.productName,
      category: row.category,
      locationId: row.locationId,
      locationName: row.locationName,
      status: row.status,
      available: row.available,
      reorderPoint: row.reorderPoint,
      quantity,
      unitCost: row.unitCost,
      lineValue: round2(quantity * row.unitCost),
    });
    bySupplier.set(row.supplier, lines);
  }

  const suppliers: SupplierOrder[] = [...bySupplier.entries()]
    .map(([supplier, lines]) => ({
      supplier,
      totalUnits: lines.reduce((sum, l) => sum + l.quantity, 0),
      totalValue: round2(lines.reduce((sum, l) => sum + l.lineValue, 0)),
      // Out of stock first, then the biggest lines.
      lines: lines.sort(
        (a, b) =>
          Number(b.status === 'OutOfStock') - Number(a.status === 'OutOfStock') ||
          b.lineValue - a.lineValue ||
          a.productName.localeCompare(b.productName),
      ),
    }))
    .sort((a, b) => b.totalValue - a.totalValue || a.supplier.localeCompare(b.supplier));

  return {
    generatedAt: now.toISOString(),
    totalUnits: suppliers.reduce((sum, s) => sum + s.totalUnits, 0),
    totalValue: round2(suppliers.reduce((sum, s) => sum + s.totalValue, 0)),
    lineCount: suppliers.reduce((sum, s) => sum + s.lines.length, 0),
    suppliers,
  };
}

// ─── Downloads ──────────────────────────────────────────────────

type FlatLine = PurchaseOrderLine & { supplier: string };

function flatten(draft: PurchaseOrderDraft): FlatLine[] {
  return draft.suppliers.flatMap((s) => s.lines.map((l) => ({ ...l, supplier: s.supplier })));
}

const COLUMNS: (CsvColumn<FlatLine> & XlsxColumn<FlatLine>)[] = [
  { header: 'Supplier', value: (r) => r.supplier, width: 28 },
  { header: 'SKU', value: (r) => r.sku, width: 14 },
  { header: 'Product', value: (r) => r.productName, width: 32 },
  { header: 'Category', value: (r) => r.category, width: 16 },
  { header: 'Location', value: (r) => r.locationName, width: 28 },
  { header: 'Status', value: (r) => r.status },
  { header: 'Available', value: (r) => r.available, numFmt: '#,##0' },
  { header: 'Reorder Point', value: (r) => r.reorderPoint, numFmt: '#,##0' },
  { header: 'Order Qty', value: (r) => r.quantity, numFmt: '#,##0' },
  { header: 'Unit Cost (INR)', value: (r) => r.unitCost, numFmt: '#,##0.00' },
  { header: 'Line Value (INR)', value: (r) => r.lineValue, numFmt: '#,##0.00', width: 18 },
];

export function purchaseOrderCsv(draft: PurchaseOrderDraft): string {
  return toCsv(COLUMNS, flatten(draft));
}

export function purchaseOrderXlsx(draft: PurchaseOrderDraft): Promise<Buffer> {
  return toXlsx('Purchase order draft', COLUMNS, flatten(draft));
}
