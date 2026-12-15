/**
 * services/importService.ts
 * Stock import from a spreadsheet (CSV or Excel), in two steps:
 *   1. PREVIEW: read the file, check every row, and show what would change. Nothing is saved.
 *   2. APPLY:   only when the preview has no errors. In ONE transaction, each row that changes
 *               the on-hand quantity writes an `Adjustment` stock movement (new - current, so
 *               the history and trend charts stay correct), items are created or updated, and
 *               alerts are re-synced for the touched items, and an `import.stock` audit row
 *               is recorded.
 *
 * File format (columns are matched ignoring case and spaces, so "On Hand" = "onhand"):
 *   SKU, Location, OnHand              required
 *   Reserved                           optional, 0 <= Reserved <= OnHand
 *   ReorderPoint, MaxStock             optional; required when the product is not yet stocked at
 *                                      that location (the row creates a new item)
 * Location may be the full name ("Mumbai Central Warehouse"), the city ("Mumbai") or the start
 * of the name ("Mumbai Central", "MUM"), as long as it points to exactly one location.
 */
import { prisma } from '../db/prisma';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/AppError';
import { toCsv } from '../utils/csv';
import { readSheet } from '../utils/xlsx';
import { syncAlertsForItems } from './alertService';
import { recordAudit } from './auditService';

/** Largest file we accept (decoded size). */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
/** Largest number of data rows in one file. */
export const MAX_IMPORT_ROWS = 10_000;

export const IMPORT_TEMPLATE_HEADER = ['SKU', 'Location', 'OnHand', 'Reserved', 'ReorderPoint', 'MaxStock'] as const;

export type ImportMode = 'preview' | 'apply';
export type ImportRowStatus = 'update' | 'new' | 'unchanged' | 'error';

export interface ImportRow {
  line: number;
  sku: string;
  location: string;
  productName: string | null;
  currentOnHand: number | null;
  newOnHand: number | null;
  change: number | null;
  status: ImportRowStatus;
  error: string | null;
}

export interface ImportResult {
  mode: ImportMode;
  fileName: string;
  reference: string | null;
  summary: { rows: number; valid: number; errors: number; unchanged: number; unitsChange: number; newItems: number };
  rows: ImportRow[];
}

/** The template users download: header plus two example rows. */
export function importTemplateCsv(): string {
  const examples: (string | number)[][] = [
    ['GRO-001', 'Mumbai Central Warehouse', 1200, 40, 300, 2000],
    ['ELE-001', 'Delhi', 85, 5, '', ''],
  ];
  return toCsv(
    IMPORT_TEMPLATE_HEADER.map((header, i) => ({ header, value: (row: (string | number)[]) => row[i] })),
    examples,
  );
}

// ─── Reading the file ───

type Field = 'sku' | 'location' | 'onHand' | 'reserved' | 'reorderPoint' | 'maxStock';

const FIELD_BY_HEADER: Record<string, Field> = {
  sku: 'sku',
  location: 'location',
  onhand: 'onHand',
  reserved: 'reserved',
  reorderpoint: 'reorderPoint',
  maxstock: 'maxStock',
};

const normalizeHeader = (header: string): string => header.toLowerCase().replace(/[\s_\-]+/g, '');

/** Re-keys each raw row by our field names, ignoring header case and spacing. */
function mapColumns(raw: Record<string, string>[]): Partial<Record<Field, string>>[] {
  const headers = raw.length > 0 ? Object.keys(raw[0]) : [];
  const fieldOf = new Map<string, Field>();
  for (const header of headers) {
    const field = FIELD_BY_HEADER[normalizeHeader(header)];
    if (field && ![...fieldOf.values()].includes(field)) fieldOf.set(header, field);
  }
  const missing = (['sku', 'location', 'onHand'] as const).filter((f) => ![...fieldOf.values()].includes(f));
  if (missing.length > 0) {
    const names: Record<Field, string> = {
      sku: 'SKU',
      location: 'Location',
      onHand: 'OnHand',
      reserved: 'Reserved',
      reorderPoint: 'ReorderPoint',
      maxStock: 'MaxStock',
    };
    throw AppError.badRequest(
      `Missing column${missing.length > 1 ? 's' : ''}: ${missing.map((f) => names[f]).join(', ')}. ` +
        `Expected ${IMPORT_TEMPLATE_HEADER.join(', ')}.`,
    );
  }
  return raw.map((row) => {
    const mapped: Partial<Record<Field, string>> = {};
    for (const [header, field] of fieldOf) mapped[field] = (row[header] ?? '').trim();
    return mapped;
  });
}

async function readImportFile(fileName: string, contentBase64: string): Promise<Partial<Record<Field, string>>[]> {
  const buffer = Buffer.from(contentBase64, 'base64');
  if (buffer.length === 0) throw AppError.badRequest('The file is empty');
  if (buffer.length > MAX_IMPORT_BYTES) throw AppError.badRequest('The file is larger than 2 MB');

  let raw: Record<string, string>[];
  try {
    raw = await readSheet(buffer, fileName);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw AppError.badRequest(/csv|xlsx/i.test(message) ? message : `Could not read the file: ${message}`);
  }
  const rows = mapColumns(raw).filter((r) => Object.values(r).some((v) => v !== ''));
  if (rows.length === 0) throw AppError.badRequest('The file has no data rows');
  if (rows.length > MAX_IMPORT_ROWS) {
    throw AppError.badRequest(`The file has ${rows.length} rows; the limit is ${MAX_IMPORT_ROWS.toLocaleString('en-IN')}`);
  }
  return rows;
}

// ─── Matching and checking rows ───

interface LocationRef {
  id: number;
  name: string;
  city: string;
}

/** Finds the one location a text refers to: full name, then city, then start of the name. */
export function matchLocation(text: string, locations: LocationRef[]): LocationRef | null {
  const wanted = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!wanted) return null;
  const byName = locations.filter((l) => l.name.toLowerCase() === wanted);
  if (byName.length === 1) return byName[0];
  const byCity = locations.filter((l) => l.city.toLowerCase() === wanted);
  if (byCity.length === 1) return byCity[0];
  const byPrefix = locations.filter((l) => l.name.toLowerCase().startsWith(wanted));
  return byPrefix.length === 1 ? byPrefix[0] : null;
}

/** "1,200" or "1200" -> 1200. Returns null when empty, NaN when not a whole number. */
function parseWholeNumber(text: string | undefined): number | null {
  const cleaned = (text ?? '').replace(/,/g, '').trim();
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isInteger(value) ? value : Number.NaN;
}

interface ExistingItem {
  id: number;
  quantityOnHand: number;
  quantityReserved: number;
  reorderPoint: number;
  maxStock: number;
}

/** A checked row plus what to write if it is applied. */
interface PlannedRow extends ImportRow {
  productId: number | null;
  locationId: number | null;
  itemId: number | null;
  values: { quantityOnHand: number; quantityReserved: number; reorderPoint: number; maxStock: number } | null;
}

async function planImport(rows: Partial<Record<Field, string>>[]): Promise<PlannedRow[]> {
  const skus = [...new Set(rows.map((r) => (r.sku ?? '').toUpperCase()).filter(Boolean))];
  const [products, locations] = await Promise.all([
    prisma.product.findMany({ where: { sku: { in: skus } }, select: { id: true, sku: true, name: true } }),
    prisma.location.findMany({ select: { id: true, name: true, city: true } }),
  ]);
  const productBySku = new Map(products.map((p) => [p.sku.toUpperCase(), p]));
  const items = await prisma.inventoryItem.findMany({
    where: { productId: { in: products.map((p) => p.id) } },
    select: {
      id: true,
      productId: true,
      locationId: true,
      quantityOnHand: true,
      quantityReserved: true,
      reorderPoint: true,
      maxStock: true,
    },
  });
  const itemByKey = new Map<string, ExistingItem>(items.map((i) => [`${i.productId}:${i.locationId}`, i]));
  const firstLineByKey = new Map<string, number>();

  return rows.map((row, index) => {
    const line = index + 2; // line 1 is the header
    const sku = row.sku ?? '';
    const locationText = row.location ?? '';
    const errors: string[] = [];

    const product = sku ? productBySku.get(sku.toUpperCase()) : undefined;
    if (!sku) errors.push('SKU is missing');
    else if (!product) errors.push(`Unknown SKU "${sku}"`);

    const location = matchLocation(locationText, locations);
    if (!locationText) errors.push('Location is missing');
    else if (!location) errors.push(`Unknown location "${locationText}"`);

    const existing = product && location ? itemByKey.get(`${product.id}:${location.id}`) : undefined;

    const onHand = parseWholeNumber(row.onHand);
    const reserved = parseWholeNumber(row.reserved);
    const reorderPoint = parseWholeNumber(row.reorderPoint);
    const maxStock = parseWholeNumber(row.maxStock);

    if (onHand === null) errors.push('OnHand is required');
    else if (Number.isNaN(onHand) || onHand < 0) errors.push('OnHand must be a whole number of 0 or more');
    if (reserved !== null && (Number.isNaN(reserved) || reserved < 0)) {
      errors.push('Reserved must be a whole number of 0 or more');
    }
    if (reorderPoint !== null && (Number.isNaN(reorderPoint) || reorderPoint < 0)) {
      errors.push('ReorderPoint must be a whole number of 0 or more');
    }
    if (maxStock !== null && (Number.isNaN(maxStock) || maxStock <= 0)) {
      errors.push('MaxStock must be a whole number above 0');
    }

    const isNew = Boolean(product && location && !existing);
    if (isNew && (reorderPoint === null || maxStock === null)) {
      errors.push('ReorderPoint and MaxStock are required for a product not yet stocked at this location');
    }

    if (product && location) {
      const key = `${product.id}:${location.id}`;
      const firstLine = firstLineByKey.get(key);
      if (firstLine !== undefined) errors.push(`Duplicate of line ${firstLine} (same SKU and location)`);
      else firstLineByKey.set(key, line);
    }

    // Combine the file's values with the current ones, then check them together.
    let values: PlannedRow['values'] = null;
    if (errors.length === 0 && onHand !== null) {
      values = {
        quantityOnHand: onHand,
        quantityReserved: reserved ?? existing?.quantityReserved ?? 0,
        reorderPoint: reorderPoint ?? existing?.reorderPoint ?? 0,
        maxStock: maxStock ?? existing?.maxStock ?? 0,
      };
      if (values.quantityReserved > values.quantityOnHand) {
        errors.push(
          reserved !== null
            ? `Reserved (${reserved}) cannot be more than OnHand (${onHand})`
            : `OnHand (${onHand}) is below the current reserved quantity (${values.quantityReserved}); add a Reserved value`,
        );
      }
      if (values.reorderPoint >= values.maxStock) {
        errors.push(`ReorderPoint (${values.reorderPoint}) must be below MaxStock (${values.maxStock})`);
      }
    }

    const currentOnHand = existing?.quantityOnHand ?? null;
    const validOnHand = onHand !== null && !Number.isNaN(onHand) && onHand >= 0 ? onHand : null;
    const base = {
      line,
      sku,
      location: location?.name ?? locationText,
      productName: product?.name ?? null,
      currentOnHand,
      newOnHand: validOnHand,
      productId: product?.id ?? null,
      locationId: location?.id ?? null,
      itemId: existing?.id ?? null,
    };

    if (errors.length > 0 || !values) {
      return { ...base, change: null, status: 'error', error: errors.join('; '), values: null };
    }

    const change = values.quantityOnHand - (existing?.quantityOnHand ?? 0);
    const sameRules =
      existing !== undefined &&
      existing.quantityReserved === values.quantityReserved &&
      existing.reorderPoint === values.reorderPoint &&
      existing.maxStock === values.maxStock;
    const status: ImportRowStatus = !existing ? 'new' : change === 0 && sameRules ? 'unchanged' : 'update';
    return { ...base, change, status, error: null, values };
  });
}

function summarize(rows: PlannedRow[]): ImportResult['summary'] {
  const errors = rows.filter((r) => r.status === 'error').length;
  return {
    rows: rows.length,
    valid: rows.length - errors,
    errors,
    unchanged: rows.filter((r) => r.status === 'unchanged').length,
    unitsChange: rows.reduce((sum, r) => sum + (r.status === 'error' ? 0 : (r.change ?? 0)), 0),
    newItems: rows.filter((r) => r.status === 'new').length,
  };
}

const toPublicRow = ({ productId: _p, locationId: _l, itemId: _i, values: _v, ...row }: PlannedRow): ImportRow => row;

// ─── Applying ───

const REFERENCE_PREFIX = 'IMP-';

/** IMP-000001, IMP-000002, … continuing from the last import (audit trail or movements). */
async function nextReference(db: Pick<typeof prisma, 'auditLog' | 'stockMovement'>): Promise<string> {
  const [lastAudit, lastMovement] = await Promise.all([
    db.auditLog.findFirst({
      where: { action: 'import.stock', entityId: { startsWith: REFERENCE_PREFIX } },
      orderBy: { id: 'desc' },
      select: { entityId: true },
    }),
    db.stockMovement.findFirst({
      where: { reference: { startsWith: REFERENCE_PREFIX } },
      orderBy: { id: 'desc' },
      select: { reference: true },
    }),
  ]);
  const numberOf = (ref: string | null | undefined) => Number(ref?.slice(REFERENCE_PREFIX.length)) || 0;
  const next = Math.max(numberOf(lastAudit?.entityId), numberOf(lastMovement?.reference)) + 1;
  return `${REFERENCE_PREFIX}${String(next).padStart(6, '0')}`;
}

async function applyImport(rows: PlannedRow[], fileName: string, user: AuthUser): Promise<string> {
  const now = new Date();
  const toWrite = rows.filter((r) => r.status === 'update' || r.status === 'new');

  const reference = await prisma.$transaction(async (tx) => {
    const ref = await nextReference(tx);
    const touched: number[] = [];
    for (const row of toWrite) {
      if (!row.values || row.productId === null || row.locationId === null) continue;
      const item = row.itemId
        ? await tx.inventoryItem.update({ where: { id: row.itemId }, data: { ...row.values, lastUpdated: now } })
        : await tx.inventoryItem.create({
            data: { productId: row.productId, locationId: row.locationId, ...row.values, lastUpdated: now },
          });
      touched.push(item.id);
      if (row.change) {
        await tx.stockMovement.create({
          data: {
            productId: row.productId,
            locationId: row.locationId,
            type: 'Adjustment',
            quantity: row.change,
            timestamp: now,
            reference: ref,
          },
        });
      }
    }

    if (touched.length > 0) await syncAlertsForItems(tx, touched, now);

    const summary = summarize(rows);
    await recordAudit(
      user,
      {
        action: 'import.stock',
        entityType: 'Import',
        entityId: ref,
        summary:
          `Imported ${fileName}: ${toWrite.length} item${toWrite.length === 1 ? '' : 's'} changed` +
          ` (${summary.newItems} new), net ${summary.unitsChange >= 0 ? '+' : ''}${summary.unitsChange.toLocaleString('en-IN')} units`,
        details: { fileName, reference: ref, ...summary },
      },
      tx,
    );
    return ref;
  }, { timeout: 60_000 }); // a big file means many writes; the 5 s default is too short
  return reference;
}

/**
 * Preview or apply a stock file. Apply with errors in the file is refused (400) and the
 * caller gets the preview, so the user can see what to fix.
 */
export async function importStock(
  input: { fileName: string; contentBase64: string; mode: ImportMode },
  user: AuthUser,
): Promise<{ ok: true; result: ImportResult } | { ok: false; result: ImportResult }> {
  const planned = await planImport(await readImportFile(input.fileName, input.contentBase64));
  const summary = summarize(planned);
  const preview: ImportResult = {
    mode: 'preview',
    fileName: input.fileName,
    reference: null,
    summary,
    rows: planned.map(toPublicRow),
  };

  if (input.mode === 'preview') return { ok: true, result: preview };
  if (summary.errors > 0) return { ok: false, result: preview };

  const reference = await applyImport(planned, input.fileName, user);
  return { ok: true, result: { ...preview, mode: 'apply', reference } };
}
