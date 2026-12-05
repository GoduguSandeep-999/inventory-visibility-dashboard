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
