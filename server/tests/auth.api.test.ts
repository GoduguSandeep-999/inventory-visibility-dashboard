/**
 * tests/auth.api.test.ts
 * Login, token checks and the /auth/me endpoint.
 */
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, DEMO_CREDENTIALS, loginAs } from './helpers';

describe('POST /api/auth/login', () => {
  it('returns a token and the user (never the password hash)', async () => {
    const res = await request(app).post('/api/auth/login').send(DEMO_CREDENTIALS.Planner);
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({ email: 'planner@demo.local', role: 'Planner', locationId: null });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('accepts the email in any letter case', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'PLANNER@demo.local', password: 'Planner@123' });
    expect(res.status).toBe(200);
  });

  it('gives Managers their location', async () => {
    const { user } = await loginAs('Manager');
    expect(user.role).toBe('Manager');
    expect(user.locationId).toEqual(expect.any(Number));
  });

  it('rejects a wrong password with a generic 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'planner@demo.local', password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.error).toEqual({ code: 'UNAUTHORIZED', message: 'Invalid email or password' });
  });

  it('uses the SAME message for an unknown email (no account enumeration)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@demo.local', password: 'whatever' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('validates input with a 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('token checks', () => {
  it('rejects requests with no token', async () => {
    const res = await request(app).get('/api/inventory');
    expect(res.status).toBe(401);
  });

  it('rejects a token signed with a different secret', async () => {
    const forged = jwt.sign(
      { name: 'X', email: 'x@x.com', role: 'OpsHead', locationId: null },
      'some-other-secret-value',
      { subject: '1' },
    );
    const res = await request(app).get('/api/inventory').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const expired = jwt.sign(
      { name: 'X', email: 'x@x.com', role: 'OpsHead', locationId: null },
      'test-secret-at-least-16-chars',
      { subject: '1', expiresIn: -10 },
    );
    const res = await request(app).get('/api/inventory').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
  });

  it('GET /api/auth/me returns the logged-in user', async () => {
    const { token } = await loginAs('OpsHead');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('OpsHead');
  });
});
