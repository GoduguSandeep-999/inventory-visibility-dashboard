/**
 * db/prisma.ts
 * One shared PrismaClient for the whole server. Each client keeps its own pool of
 * database connections, so creating one per request would waste resources.
 * Routes and services import `prisma` from here.
 */
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
