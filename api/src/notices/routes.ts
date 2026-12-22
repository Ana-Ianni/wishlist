import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Notification, User } from '@prisma/client';
import { settleDueLinks } from '../links/settle.js';

// /api/notices: avisos de la persona (SPEC § Pantallas 8). Los de regalo nunca dicen quién.

export function publicNotice(n: Notification) {
  const payload = (n.payload ?? {}) as Record<string, unknown>;
  return {
    id: n.id,
    type: n.type,
    createdAt: n.createdAt,
    read: n.readAt !== null,
    itemId: typeof payload.itemId === 'string' ? payload.itemId : null,
    title: typeof payload.title === 'string' ? payload.title : null,
    handle: typeof payload.handle === 'string' ? payload.handle : null,
    exchangeId: typeof payload.exchangeId === 'string' ? payload.exchangeId : null,
    name: typeof payload.name === 'string' ? payload.name : null,
    count: typeof payload.count === 'number' ? payload.count : null,
    endsOn: typeof payload.endsOn === 'string' ? payload.endsOn : null,
  };
}

export async function noticesRoutes(app: FastifyInstance) {
  const { db } = app;

  app.addHook('preHandler', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ message: 'Entrá para seguir.' });
  });

  const me = (req: FastifyRequest) => req.user as User;

  app.get('/', async (req) => {
    await settleDueLinks(db);
    const notices = await db.notification.findMany({
      where: { userId: me(req).id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { notices: notices.map(publicNotice) };
  });

  app.get('/unread', async (req) => {
    await settleDueLinks(db);
    return { count: await db.notification.count({ where: { userId: me(req).id, readAt: null } }) };
  });

  // Al abrir Avisos se marcan como leídos.
  app.post('/read', async (req, reply) => {
    await db.notification.updateMany({ where: { userId: me(req).id, readAt: null }, data: { readAt: new Date() } });
    return reply.code(204).send();
  });
}
