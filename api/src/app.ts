import Fastify, { type FastifyError } from 'fastify';
import { fileURLToPath } from 'node:url';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import type { PrismaClient, User } from '@prisma/client';
import type { Env } from './env.js';
import { SESSION_COOKIE, findSessionUser } from './auth/session.js';
import { authRoutes } from './auth/routes.js';
import { listRoutes } from './list/routes.js';
import { MercadoLibre, mercadoLibreConfigured } from './integrations/mercadolibre.js';
import { integrationRoutes } from './integrations/routes.js';
import { friendsRoutes } from './friends/routes.js';
import { noticesRoutes } from './notices/routes.js';
import { exchangesRoutes } from './exchanges/routes.js';
import { linksRoutes } from './links/routes.js';
import { sharedRoutes } from './links/shared.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: PrismaClient;
    env: Env;
    // null si faltan ML_CLIENT_ID / ML_CLIENT_SECRET.
    mercadoLibre: MercadoLibre | null;
  }
  interface FastifyRequest {
    user: User | null;
  }
}

// web/dist, tanto desde api/src (tsx) como desde api/dist (compilado).
const WEB_DIST = fileURLToPath(new URL('../../web/dist', import.meta.url));

export async function buildApp({ env, db }: { env: Env; db: PrismaClient }) {
  const app = Fastify({
    logger: env.NODE_ENV !== 'test',
    // Render pone un proxy HTTPS adelante: hace falta para cookies seguras y para limitar intentos por IP real.
    trustProxy: env.NODE_ENV === 'production',
  });

  app.decorate('db', db);
  app.decorate('env', env);
  app.decorate('mercadoLibre', mercadoLibreConfigured(env) ? new MercadoLibre(db, env) : null);
  app.decorateRequest('user', null);

  await app.register(cookie, { secret: env.SESSION_SECRET });
  await app.register(rateLimit, { global: false });

  app.addHook('onRequest', async (req) => {
    const token = req.cookies[SESSION_COOKIE];
    req.user = token ? await findSessionUser(db, token) : null;
  });

  app.setErrorHandler<FastifyError>((err, req, reply) => {
    if (err.statusCode === 429) {
      return reply.code(429).send({ message: 'Demasiados intentos. Esperá un minuto y probá de nuevo.' });
    }
    req.log.error(err);
    return reply.code(err.statusCode && err.statusCode < 500 ? err.statusCode : 500).send({
      message: 'Algo falló de nuestro lado. Probá de nuevo en un rato.',
    });
  });

  app.get('/api/health', async () => ({ ok: true }));
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(listRoutes, { prefix: '/api/list' });
  await app.register(integrationRoutes, { prefix: '/api/ml' });
  await app.register(friendsRoutes, { prefix: '/api/friends' });
  await app.register(noticesRoutes, { prefix: '/api/notices' });
  await app.register(exchangesRoutes, { prefix: '/api/exchanges' });
  await app.register(linksRoutes, { prefix: '/api/links' });
  await app.register(sharedRoutes, { prefix: '/api/shared' });

  // En producción la API sirve también la web compilada: un solo origen para la cookie y el callback de Google.
  if (env.NODE_ENV === 'production') {
    await app.register(fastifyStatic, { root: WEB_DIST, wildcard: false });
    app.setNotFoundHandler((req, reply) => {
      if (req.method !== 'GET' || req.url.startsWith('/api/')) {
        return reply.code(404).send({ message: 'No encontramos lo que buscás.' });
      }
      // Los links temporales son para quien los recibe, no para buscadores.
      if (req.url.startsWith('/l/')) reply.header('X-Robots-Tag', 'noindex');
      // Rutas de la app (/amigos, /perfil…): las resuelve React Router.
      return reply.sendFile('index.html');
    });
  }

  return app;
}
