/**
 * tests/helpers.ts
 * Shared helpers for API tests: one app instance, demo logins, and a token cache so each
 * role logs in only once per test file.
 */
import request from 'supertest';
import { createApp } from '../src/app';
import type { Role } from '../src/domain/constants';
import type { AuthUser } from '../src/types/auth';

export const app = createApp();

export const DEMO_CREDENTIALS: Record<Role, { email: string; password: string }> = {
  Planner: { email: 'sandeep@demo.local', password: 'Sandeep@123' },
  Manager: { email: 'naruto@demo.local', password: 'Naruto@123' },
  OpsHead: { email: 'hinata@demo.local', password: 'Hinata@123' },
};

const sessions = new Map<Role, { token: string; user: AuthUser }>();

export async function loginAs(role: Role): Promise<{ token: string; user: AuthUser }> {
  const cached = sessions.get(role);
  if (cached) return cached;
  const res = await request(app).post('/api/auth/login').send(DEMO_CREDENTIALS[role]);
  if (res.status !== 200) throw new Error(`Login as ${role} failed: ${res.status}`);
  const session = { token: String(res.body.token), user: res.body.user as AuthUser };
  sessions.set(role, session);
  return session;
}

/** GET a path as the given role. */
export async function getAs(role: Role, path: string) {
  const { token } = await loginAs(role);
  return request(app).get(path).set('Authorization', `Bearer ${token}`);
}

/** PATCH a path as the given role. */
export async function patchAs(role: Role, path: string, body: object) {
  const { token } = await loginAs(role);
  return request(app).patch(path).set('Authorization', `Bearer ${token}`).send(body);
}

/** POST a path as the given role. */
export async function postAs(role: Role, path: string, body: object = {}) {
  const { token } = await loginAs(role);
  return request(app).post(path).set('Authorization', `Bearer ${token}`).send(body);
}
