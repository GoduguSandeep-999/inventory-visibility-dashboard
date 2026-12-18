/**
 * services/auditService.ts
 * The audit trail: one row per meaningful action (who, what, when), shown on the Activity page.
 *
 * Call `recordAudit` AFTER the action succeeded, ideally inside the same transaction (pass `tx`),
 * so an action and its audit row are saved together or not at all.
 */
import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../db/prisma';
import type { AuthUser } from '../types/auth';

/** Every action the app records. Add new ones here so the Activity filter can list them. */
export const AUDIT_ACTIONS = [
  'auth.login',
  'alert.acknowledge',
  'alert.resolve',
  'transfer.create',
  'purchaseOrder.export',
  'import.stock',
  'export.inventory',
  'notification.send',
  'sync.run',
  'backorder.fulfil',
  'inventory.applyForecast',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditEntry {
  action: AuditAction;
  entityType: string;
  entityId?: string | number | null;
  /** One plain-English line, e.g. "Moved 1,405 × Sugar 1kg from Mumbai Central to Delhi North". */
  summary: string;
  details?: Record<string, unknown>;
}

/** The actor: a signed-in user, or `null` for the system (e.g. the alert job). */
type Actor = Pick<AuthUser, 'id' | 'name' | 'role'> | null;

type Db = PrismaClient | Prisma.TransactionClient;

export async function recordAudit(actor: Actor, entry: AuditEntry, db: Db = prisma): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: actor?.id ?? null,
      userName: actor?.name ?? 'System',
      role: actor?.role ?? 'System',
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId === undefined || entry.entityId === null ? null : String(entry.entityId),
      summary: entry.summary,
      details: entry.details ? JSON.stringify(entry.details) : null,
    },
  });
}

export interface AuditQuery {
  action?: string;
  userId?: number;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

export async function listAudit(query: AuditQuery) {
  const where: Prisma.AuditLogWhereInput = {
    ...(query.action ? { action: query.action } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.from || query.to ? { createdAt: { gte: query.from, lte: query.to } } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { id: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return {
    items: rows.map((r) => ({
      id: r.id,
      at: r.createdAt.toISOString(),
      userName: r.userName,
      role: r.role,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      summary: r.summary,
      details: r.details ? (JSON.parse(r.details) as Record<string, unknown>) : null,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}
