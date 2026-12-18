/**
 * tests/auth.api.test.ts
 * Login, token checks, the session cookie, logout, sign-in audit and the /auth/me endpoint.
 */
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { DEMO_USERS } from '../prisma/seed-data';
import { app, DEMO_CREDENTIALS, loginAs } from './helpers';

describe('POST /api/auth/login', () => {
  it('returns a token and the user (never the password hash)', async () => {
    const res = await request(app).post('/api/auth/login').send(DEMO_CREDENTIALS.Planner);
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({ email: 'sandeep@demo.local', role: 'Planner', locationId: null });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('accepts the email in any letter case', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'SANDEEP@demo.local', password: 'Sandeep@123' });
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
      .send({ email: 'sandeep@demo.local', password: 'wrong' });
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

describe('session cookie, logout and sign-in audit', () => {
  it('login sets an httpOnly, SameSite=Strict ivd_token cookie on /api', async () => {
    const res = await request(app).post('/api/auth/login').send(DEMO_CREDENTIALS.OpsHead);
    const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('ivd_token='));
    expect(cookie).toBeDefined();
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api');
    expect(cookie).toContain('Max-Age=28800');
    expect(cookie).not.toContain('Secure'); // only in production
  });

  it('the cookie alone authenticates a request', async () => {
    const { token } = await loginAs('Planner');
    const res = await request(app).get('/api/auth/me').set('Cookie', `other=1; ivd_token=${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('Planner');
    expect((await request(app).get('/api/auth/me').set('Cookie', 'ivd_token=garbage')).status).toBe(401);
  });

  it('logout is public and clears the cookie', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('ivd_token='));
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it('records each successful sign-in in the audit trail (not failed ones)', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: DEMO_CREDENTIALS.Planner.email } });
    const count = () => prisma.auditLog.count({ where: { action: 'auth.login', userId: user.id } });
    const before = await count();
    await request(app).post('/api/auth/login').send(DEMO_CREDENTIALS.Planner);
    await request(app).post('/api/auth/login').send({ email: DEMO_CREDENTIALS.Planner.email, password: 'wrong' });
    expect(await count()).toBe(before + 1);
  });
});

describe('one manager per location', () => {
  const managers = DEMO_USERS.filter((u) => u.role === 'Manager');

  it('every location has a manager who signs in and sees only that location', async () => {
    const locations = await prisma.location.findMany();
    expect(managers).toHaveLength(locations.length);
    const seen = new Set<number>();
    for (const manager of managers) {
      const login = await request(app).post('/api/auth/login').send({ email: manager.email, password: manager.password });
      expect(login.status, manager.name).toBe(200);
      const { locationId } = login.body.user as { locationId: number };
      expect(locationId, manager.name).toEqual(expect.any(Number));
      seen.add(locationId);

      const res = await request(app)
        .get('/api/inventory?pageSize=100')
        .set('Authorization', `Bearer ${String(login.body.token)}`);
      expect(res.status, manager.name).toBe(200);
      const expected = await prisma.inventoryItem.count({ where: { locationId } });
      expect(res.body.total, manager.name).toBe(expected);
      expect(res.body.items.every((row: { locationId: number }) => row.locationId === locationId), manager.name).toBe(true);
    }
    expect(seen.size).toBe(locations.length);
  });
});
