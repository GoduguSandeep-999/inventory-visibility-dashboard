/**
 * services/authService.ts
 * Login and JWT handling.
 *
 * How login works:
 *   1. Find the user by email and compare the password with the stored bcrypt hash.
 *   2. If it matches, sign a JWT (a tamper-proof token) containing the user's id, role and
 *      location. The client sends it back on every request as `Authorization: Bearer <token>`.
 *   3. The server verifies the signature on each request. No session table is needed.
 *
 * Security details:
 *   - The same "Invalid email or password" message is used whether the email or the password
 *     is wrong, so attackers can't find out which emails exist.
 *   - When the email doesn't exist we still run bcrypt against a dummy hash, so the response
 *     takes the same time either way (prevents timing attacks).
 */
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { prisma } from '../db/prisma';
import { ROLES } from '../domain/constants';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/AppError';

const DUMMY_HASH = bcrypt.hashSync('timing-attack-protection', 10);

/** Shape we expect inside a verified token. Anything else is rejected. */
const tokenPayloadSchema = z.object({
  sub: z.string().regex(/^\d+$/),
  name: z.string(),
  email: z.string(),
  role: z.enum(ROLES),
  locationId: z.number().int().nullable(),
});

export async function login(
  email: string,
  password: string,
): Promise<{ token: string; user: AuthUser }> {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordMatches) {
    throw AppError.unauthorized('Invalid email or password');
  }

  const authUser: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: z.enum(ROLES).parse(user.role),
    locationId: user.locationId,
  };
  return { token: signToken(authUser), user: authUser };
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { name: user.name, email: user.email, role: user.role, locationId: user.locationId },
    env.JWT_SECRET,
    {
      subject: String(user.id),
      algorithm: 'HS256',
      // The env value is a duration string like "8h"; jsonwebtoken's type is stricter than string.
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    },
  );
}

/** Verify signature + expiry, then check the payload shape. Throws 401 on any problem. */
export function verifyToken(token: string): AuthUser {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    const payload = tokenPayloadSchema.parse(decoded);
    return {
      id: Number(payload.sub),
      name: payload.name,
      email: payload.email,
      role: payload.role,
      locationId: payload.locationId,
    };
  } catch {
    throw AppError.unauthorized('Your session has expired or is invalid. Please log in again.');
  }
}
