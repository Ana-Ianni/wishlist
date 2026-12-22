import type { FastifyInstance, FastifyReply } from 'fastify';
import { Prisma } from '@prisma/client';
import { googleConfigured } from '../env.js';
import { hashPassword, verifyPassword } from './password.js';
import {
  SESSION_COOKIE,
  createSession,
  deleteSession,
  publicUser,
  sessionCookieOptions,
} from './session.js';
import { chooseHandleSchema, firstIssue, loginSchema, registerSchema, safeNext } from './validation.js';
import { authorizeUrl, exchangeCode, randomToken, verifyIdToken } from './google.js';

const OAUTH_COOKIE = 'g_oauth';
const LOGIN_FAILED = 'El email o la contraseña no coinciden.';
const authRateLimit = { rateLimit: { max: 10, timeWindow: '1 minute' } };

export async function authRoutes(app: FastifyInstance) {
  const { db, env } = app;
  const redirectUri = `${env.APP_URL}/api/auth/google/callback`;

  async function startSession(reply: FastifyReply, userId: string) {
    const token = await createSession(db, userId);
    reply.setCookie(SESSION_COOKIE, token, sessionCookieOptions(env));
  }

  app.get('/me', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ message: 'Entrá para seguir.' });
    return { user: publicUser(req.user) };
  });

  app.post('/register', { config: authRateLimit }, async (req, reply) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(firstIssue(parsed.error));
    const { email, password, handle, displayName } = parsed.data;

    try {
      const user = await db.user.create({
        data: { email, handle, displayName: displayName || null, passwordHash: await hashPassword(password) },
      });
      await startSession(reply, user.id);
      return reply.code(201).send({ user: publicUser(user) });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const target = String(err.meta?.target ?? '');
        return target.includes('handle')
          ? reply.code(409).send({ message: 'Ese usuario ya existe. Probá con otro.', field: 'handle' })
          : reply
              .code(409)
              .send({ message: 'Ese email ya tiene cuenta. Entrá con tu contraseña o con Google.', field: 'email' });
      }
      throw err;
    }
  });

  app.post('/login', { config: authRateLimit }, async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(firstIssue(parsed.error));
    const { email, password } = parsed.data;

    const user = await db.user.findUnique({ where: { email } });
    if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
      return reply.code(401).send({ message: LOGIN_FAILED });
    }
    await startSession(reply, user.id);
    return { user: publicUser(user) };
  });

  app.post('/logout', async (req, reply) => {
    const token = req.cookies[SESSION_COOKIE];
    if (token) await deleteSession(db, token);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.code(204).send();
  });

  // Alta con Google: la cuenta existe pero falta el @usuario.
  app.post('/handle', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ message: 'Entrá para seguir.' });
    if (req.user.handle) return reply.code(409).send({ message: 'Ya elegiste tu usuario.' });
    const parsed = chooseHandleSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(firstIssue(parsed.error));

    try {
      const user = await db.user.update({
        where: { id: req.user.id },
        data: {
          handle: parsed.data.handle,
          displayName: parsed.data.displayName || req.user.displayName,
        },
      });
      return { user: publicUser(user) };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return reply.code(409).send({ message: 'Ese usuario ya existe. Probá con otro.', field: 'handle' });
      }
      throw err;
    }
  });

  app.get('/google/start', async (req, reply) => {
    if (!googleConfigured(env)) {
      return reply.code(503).send({ message: 'El ingreso con Google no está configurado.' });
    }
    const { next } = req.query as { next?: string };
    const state = randomToken();
    const nonce = randomToken();
    const verifier = randomToken();
    reply.setCookie(OAUTH_COOKIE, JSON.stringify({ state, nonce, verifier, next: safeNext(next) }), {
      path: '/api/auth/google',
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      signed: true,
      maxAge: 600,
    });
    return reply.redirect(
      authorizeUrl({ clientId: env.GOOGLE_CLIENT_ID!, redirectUri, state, nonce, verifier }),
    );
  });

  app.get('/google/callback', async (req, reply) => {
    const fail = () => reply.redirect(`${env.APP_URL}/entrar?error=google`);
    const { code, state } = req.query as { code?: string; state?: string };
    const raw = req.cookies[OAUTH_COOKIE];
    reply.clearCookie(OAUTH_COOKIE, { path: '/api/auth/google' });
    if (!googleConfigured(env) || !code || !state || !raw) return fail();

    const unsigned = req.unsignCookie(raw);
    if (!unsigned.valid || !unsigned.value) return fail();
    const saved = JSON.parse(unsigned.value) as { state: string; nonce: string; verifier: string; next: string };
    if (saved.state !== state) return fail();

    let profile;
    try {
      const idToken = await exchangeCode({
        code,
        verifier: saved.verifier,
        clientId: env.GOOGLE_CLIENT_ID!,
        clientSecret: env.GOOGLE_CLIENT_SECRET!,
        redirectUri,
      });
      profile = await verifyIdToken(idToken, env.GOOGLE_CLIENT_ID!, saved.nonce);
    } catch (err) {
      req.log.warn({ err }, 'google oauth falló');
      return fail();
    }

    let user = await db.user.findUnique({ where: { googleSub: profile.sub } });
    if (!user && profile.email && profile.emailVerified) {
      // Mismo email verificado por Google: se vincula a la cuenta existente.
      const byEmail = await db.user.findUnique({ where: { email: profile.email } });
      user = byEmail
        ? await db.user.update({ where: { id: byEmail.id }, data: { googleSub: profile.sub } })
        : await db.user.create({
            data: { email: profile.email, googleSub: profile.sub, displayName: profile.name ?? null },
          });
    }
    if (!user) return fail();

    await startSession(reply, user.id);
    return reply.redirect(`${env.APP_URL}${user.handle ? saved.next : `/elegir-usuario?next=${encodeURIComponent(saved.next)}`}`);
  });
}
