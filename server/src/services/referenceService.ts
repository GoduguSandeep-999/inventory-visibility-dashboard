/**
 * services/referenceService.ts
 * Small lookup lists for filters and the location switcher: locations (role-scoped) and
 * product categories.
 */
import { prisma } from '../db/prisma';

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
