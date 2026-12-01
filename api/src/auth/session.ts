import { createHash, randomBytes } from 'node:crypto';
import type { PrismaClient, User } from '@prisma/client';
import type { CookieSerializeOptions } from '@fastify/cookie';
import type { Env } from '../env.js';

export const SESSION_COOKIE = 'sid';
const TTL_DAYS = 30;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(db: PrismaClient, userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.session.create({
    data: { id: hashToken(token), userId, expiresAt: new Date(Date.now() + TTL_DAYS * 86_400_000) },
  });
  return token;
}

export async function findSessionUser(db: PrismaClient, token: string): Promise<User | null> {
  const session = await db.session.findUnique({ where: { id: hashToken(token) }, include: { user: true } });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  return session.user;
}

export async function deleteSession(db: PrismaClient, token: string): Promise<void> {
  await db.session.deleteMany({ where: { id: hashToken(token) } });
}

export function sessionCookieOptions(env: Env): CookieSerializeOptions {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: TTL_DAYS * 86_400,
  };
}

// Lo único que el cliente ve de su propia cuenta.
export function publicUser(user: User) {
  return { id: user.id, handle: user.handle, displayName: user.displayName, email: user.email };
}
