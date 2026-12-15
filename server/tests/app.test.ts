/**
 * tests/app.test.ts
 * Smoke tests for the Express setup: the health check works, unknown routes and malformed
 * JSON come back in the standard { error: { code, message } } format, and /api is protected.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, getAs } from './helpers';

describe('app setup', () => {
  it('GET /api/health is public and returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('API routes require a token (401 before anything else)', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('unknown routes return 404 in the standard error format when logged in', async () => {
    const res = await getAs('Planner', '/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route GET /api/does-not-exist not found' },
    });
  });

  it('malformed JSON returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('CORS', () => {
  it('allows the frontend origin to send credentials (the session cookie)', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});
