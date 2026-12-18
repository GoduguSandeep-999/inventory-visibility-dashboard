/**
 * domain/constants.ts
 * The single source of truth for every "enum-like" value in the app (roles, alert types,
 * movement types...). SQLite stores these as plain strings, so we define the allowed values
 * here as `as const` arrays. From each array we get:
 *   - a TypeScript union type (e.g. Role = 'Planner' | 'Manager' | 'OpsHead')
 *   - a list Zod can validate against: z.enum(ROLES)
 */

export const ROLES = ['Planner', 'Manager', 'OpsHead'] as const;
export type Role = (typeof ROLES)[number];

export const LOCATION_TYPES = ['Warehouse', 'Store'] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

export const MOVEMENT_TYPES = ['Inbound', 'Outbound', 'Transfer', 'Adjustment'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

/** Computed status of an inventory item (never stored; always derived from quantities). */
export const STOCK_STATUSES = ['Healthy', 'Low', 'OutOfStock', 'Overstock'] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

export const ALERT_TYPES = ['LowStock', 'OutOfStock', 'Overstock'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export const ALERT_SEVERITIES = ['High', 'Medium', 'Low'] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ALERT_STATUSES = ['Open', 'Acknowledged', 'Resolved'] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

/** Alerts that still need attention (not yet resolved). */
export const ACTIVE_ALERT_STATUSES: readonly AlertStatus[] = ['Open', 'Acknowledged'];

/** ERP/WMS data sync (Phase 2). */
export const SYNC_SOURCES = ['simulated', 'http'] as const;
export type SyncSourceName = (typeof SYNC_SOURCES)[number];
export const SYNC_STATUSES = ['Running', 'Succeeded', 'Failed'] as const;
export type SyncStatus = (typeof SYNC_STATUSES)[number];

/** Customer orders waiting for stock (Phase 2). */
export const BACKORDER_STATUSES = ['Open', 'Fulfilled'] as const;
export type BackorderStatus = (typeof BACKORDER_STATUSES)[number];
