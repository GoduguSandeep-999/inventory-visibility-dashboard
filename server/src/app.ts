/**
 * app.ts
 * Builds the Express application (middleware + routes) WITHOUT starting it.
 * Keeping "build the app" separate from "listen on a port" (index.ts) lets the
 * Supertest API tests call the app directly, with no real network port.
 */
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { env } from './config/env';
import { prisma } from './db/prisma';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createApiRouter } from './routes';

/** The app version, from server/package.json (kept in step with the root package). */
const APP_VERSION: string = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('../package.json') as { version: string }).version;
  } catch {
    return 'unknown';
  }
})();

export function createApp(): Express {
  const app = express();

  app.use(helmet()); // sensible security headers
  // Only our frontend may call the API from a browser; `credentials` lets it send the session cookie.
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  // Stock imports carry the file as base64 (up to 2 MB of file = ~2.7 MB of text), so that one
  // route gets a bigger cap. It must come first: once a body is parsed, the next parser skips it.
  app.use('/api/import', express.json({ limit: '3mb' }));
  app.use(express.json({ limit: '100kb' })); // parse JSON bodies, with a size cap

  // Health check (public): is the API up AND can it reach the database? Load balancers, Docker
  // and monitoring call this. 200 = healthy, 503 = the database is unreachable.
  app.get('/api/health', async (_req, res) => {
    const started = Date.now();
    let database: 'ok' | 'unreachable' = 'ok';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'unreachable';
    }
    res.status(database === 'ok' ? 200 : 503).json({
      status: database === 'ok' ? 'ok' : 'degraded',
      version: APP_VERSION,
      database,
      databaseLatencyMs: Date.now() - started,
      uptimeSeconds: Math.round(process.uptime()),
      aiProvider: env.AI_PROVIDER,
      syncSource: env.SYNC_SOURCE,
      time: new Date().toISOString(),
    });
  });

  // All feature routes. Everything except /api/auth/login and /api/auth/logout requires a valid token.
  app.use('/api', createApiRouter());

  // Production (Phase 2): the API also serves the built web app, so one container runs both.
  // Any non-API path returns index.html and the React router takes over.
  const clientDist = process.env.CLIENT_DIST ?? path.resolve(__dirname, '../../client/dist');
  if (env.NODE_ENV === 'production' && existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  // Must come last: anything unmatched becomes a 404, and every error gets the standard format.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
