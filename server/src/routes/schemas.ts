/**
 * routes/schemas.ts
 * Zod schemas for the input shared by several routes. Query strings always arrive as text,
 * so `z.coerce.number()` turns "3" into 3 (and rejects "abc" with a 400).
 */
import { z } from 'zod';

export const idParam = z.object({
  id: z.coerce.number().int().positive(),
});

/** Optional ?locationId=… used by every stock endpoint (the location switcher). */
export const locationQuery = z.object({
  locationId: z.coerce.number().int().positive().optional(),
});

/** The five regions locations are grouped into (Location.region). */
export const REGIONS = ['North', 'South', 'East', 'West', 'Central'] as const;
export type Region = (typeof REGIONS)[number];

/**
 * Optional ?locationId=…&region=… : "these locations". Both together mean the intersection
 * (the location, if it is in that region).
 */
export const scopeQuery = locationQuery.extend({
  region: z.enum(REGIONS).optional(),
});
