/**
 * app.ts
 * Builds the Express application (middleware + routes) WITHOUT starting it.
 * Keeping "build the app" separate from "listen on a port" (index.ts) lets the
 * Supertest API tests call the app directly, with no real network port.
 */
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createApiRouter } from './routes';

export function createApp(): Express {
  const app = express();

  app.use(helmet()); // sensible security headers
  app.use(cors({ origin: env.CORS_ORIGIN })); // only our frontend may call the API from a browser
  app.use(express.json({ limit: '100kb' })); // parse JSON bodies, with a size cap

  // Health check: a public endpoint to confirm the API is up (used by the client in Step 1).
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', aiProvider: env.AI_PROVIDER, time: new Date().toISOString() });
  });

  // All feature routes. Everything except /api/auth/login requires a valid token.
  app.use('/api', createApiRouter());

  // Must come last: anything unmatched becomes a 404, and every error gets the standard format.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
