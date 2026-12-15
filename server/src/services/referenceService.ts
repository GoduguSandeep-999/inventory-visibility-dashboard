/**
 * services/referenceService.ts
 * Small lookup lists for filters and the location switcher: locations (role-scoped) and
 * product categories. Also turns a "region" filter into the list of locations it covers.
 */
import { prisma } from '../db/prisma';
import type { LocationFilter } from './inventoryService';

export async function listLocations(locationId: number | undefined) {
  const locations = await prisma.location.findMany({
    where: locationId !== undefined ? { id: locationId } : {},
    orderBy: [{ type: 'desc' }, { name: 'asc' }], // "Warehouse" before "Store"
  });
  return locations;
}

export async function listCategories(): Promise<string[]> {
  const rows = await prisma.product.findMany({
    distinct: ['category'],
    select: { category: true },
    orderBy: { category: 'asc' },
  });
  return rows.map((r) => r.category);
}

/**
 * Combines the (already role-checked) location scope with an optional region:
 *   - no region          -> the scope unchanged (one location, or undefined = all)
 *   - region only        -> the ids of every location in that region
 *   - location + region  -> that location if it is in the region, otherwise an empty list
 * An empty list means "no locations", so the caller returns empty results.
 */
export async function applyRegion(
  scopeLocationId: number | undefined,
  region: string | undefined,
): Promise<LocationFilter> {
  if (!region) return scopeLocationId;
  const locations = await prisma.location.findMany({
    where: { region, ...(scopeLocationId !== undefined ? { id: scopeLocationId } : {}) },
    select: { id: true },
  });
  return locations.map((l) => l.id);
}
