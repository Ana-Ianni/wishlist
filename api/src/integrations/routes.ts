import type { FastifyInstance } from 'fastify';
import { randomToken } from '../auth/google.js';

// /api/ml: conectar la app con Mercado Libre. Solo para quien administra la app (ADMIN_EMAILS):
// el token que se guarda es de su cuenta y lo usa el servidor para leer los links de todos.

const ML_COOKIE = 'ml_oauth';
const COOKIE_PATH = '/api/ml';

export async function integrationRoutes(app: FastifyInstance) {
  const { env } = app;

  app.addHook('preHandler', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ message: 'Entrá para seguir.' });
    if (!env.ADMIN_EMAILS.includes(req.user.email.toLowerCase())) {
      return reply.code(403).send({ message: 'Esta sección es solo para quien administra la app.' });
    }
  });

  app.get('/status', async () => {
    const ml = app.mercadoLibre;
    if (!ml) return { configured: false, connected: false, expiresAt: null, redirectUri: null };
    return { configured: true, ...(await ml.status()), redirectUri: ml.redirectUri };
  });

  app.get('/connect', async (_req, reply) => {
    const ml = app.mercadoLibre;
    if (!ml) return reply.code(503).send({ message: 'Faltan ML_CLIENT_ID y ML_CLIENT_SECRET.' });
    const state = randomToken();
    const verifier = randomToken();
    reply.setCookie(ML_COOKIE, JSON.stringify({ state, verifier }), {
      path: COOKIE_PATH,
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      signed: true,
      maxAge: 600,
    });
    return reply.redirect(ml.authorizeUrl(state, verifier));
  });

  app.get('/callback', async (req, reply) => {
    const ml = app.mercadoLibre;
    const raw = req.cookies[ML_COOKIE];
    reply.clearCookie(ML_COOKIE, { path: COOKIE_PATH });
    const fail = () => reply.redirect('/perfil?ml=error');
    if (!ml || !raw) return fail();
    const unsigned = req.unsignCookie(raw);
    if (!unsigned.valid || !unsigned.value) return fail();
    const { state, verifier } = JSON.parse(unsigned.value) as { state: string; verifier: string };
    const { code, state: returned } = req.query as { code?: string; state?: string };
    if (!code || returned !== state) return fail();
    try {
      await ml.connect(code, verifier);
    } catch (err) {
      req.log.warn({ err }, 'No se pudo conectar Mercado Libre');
      return fail();
    }
    return reply.redirect('/perfil?ml=conectado');
  });

  app.post('/disconnect', async (_req, reply) => {
    await app.mercadoLibre?.disconnect();
    return reply.code(204).send();
  });
}
