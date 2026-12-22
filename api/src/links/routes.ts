import { randomBytes } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { User } from '@prisma/client';
import { z } from 'zod';
import { firstIssue } from '../auth/validation.js';
import { addDays, todayIso } from '../exchanges/routes.js';
import { endsOnOf, expiresAtOf, settleDueLinks, settleLink, WARN_DAYS } from './settle.js';

// /api/links: los links temporales del dueño (crear, ver los activos y anular). Nunca se le dice
// si alguien tomó algo mientras el link está activo.

export const MAX_DAYS = 90;
export const MAX_ACTIVE = 20;

export const linkSchema = z.object({
  occasion: z.string().trim().min(1, 'Escribí la ocasión.').max(40, 'La ocasión puede tener hasta 40 caracteres.'),
  endsOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Elegí hasta cuándo vale el link.')
    .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), 'Elegí hasta cuándo vale el link.'),
  showNotes: z.boolean(),
  itemIds: z.array(z.string().min(1)).min(1, 'Elegí al menos un producto para compartir.').max(1000),
});

// Vence entre mañana y 90 días.
export function endsOnIssue(endsOn: string, today = todayIso()) {
  if (endsOn <= today) return { message: 'Elegí una fecha desde mañana.', field: 'endsOn' };
  if (endsOn > addDays(today, MAX_DAYS)) return { message: `Elegí una fecha dentro de los próximos ${MAX_DAYS} días.`, field: 'endsOn' };
  return undefined;
}

export async function linksRoutes(app: FastifyInstance) {
  const { db } = app;

  const timer = setInterval(() => {
    settleDueLinks(db).catch((err) => app.log.error(err));
  }, 15 * 60_000);
  timer.unref();
  app.addHook('onClose', async () => clearInterval(timer));

  app.addHook('preHandler', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ message: 'Entrá para seguir.' });
    if (!req.user.handle) return reply.code(403).send({ message: 'Elegí tu usuario para seguir.' });
  });

  const me = (req: FastifyRequest) => req.user as User;

  app.get('/', async (req) => {
    await settleDueLinks(db);
    const links = await db.shareLink.findMany({
      where: { userId: me(req).id, status: 'active' },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { items: true } } },
    });
    return {
      links: links.map((l) => ({
        id: l.id,
        occasion: l.occasion,
        token: l.token,
        endsOn: endsOnOf(l.expiresAt),
        showNotes: l.showNotes,
        itemCount: l._count.items,
      })),
    };
  });

  app.post('/', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = linkSchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = firstIssue(parsed.error);
      return reply.code(400).send({ ...issue, field: parsed.error.issues[0]?.path[0]?.toString() });
    }
    const userId = me(req).id;
    const { occasion, endsOn, showNotes, itemIds } = parsed.data;
    const bad = endsOnIssue(endsOn);
    if (bad) return reply.code(400).send(bad);
    // Solo productos propios; si alguno se borró mientras tanto, se saltea.
    const items = await db.item.findMany({ where: { userId, id: { in: itemIds } }, select: { id: true } });
    if (items.length === 0) return reply.code(400).send({ message: 'Elegí al menos un producto para compartir.', field: 'itemIds' });
    if ((await db.shareLink.count({ where: { userId, status: 'active' } })) >= MAX_ACTIVE) {
      return reply.code(400).send({ message: `Podés tener hasta ${MAX_ACTIVE} links activos. Anulá alguno para crear otro.` });
    }
    const link = await db.shareLink.create({
      data: {
        userId,
        occasion,
        showNotes,
        token: randomBytes(16).toString('base64url'),
        expiresAt: expiresAtOf(endsOn),
        // Un link que nace por vencer no necesita aviso.
        warnedAt: endsOn <= addDays(todayIso(), WARN_DAYS) ? new Date() : null,
        items: { create: items.map((i) => ({ itemId: i.id })) },
      },
    });
    return reply.code(201).send({
      link: { id: link.id, occasion, token: link.token, endsOn, showNotes, itemCount: items.length },
    });
  });

  // Anular: el link deja de funcionar y la lista se actualiza en el momento.
  app.delete<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const link = await db.shareLink.findFirst({ where: { id: req.params.id, userId: me(req).id } });
    if (!link) return reply.code(404).send({ message: 'Ese link ya no está.' });
    await db.$transaction((tx) => settleLink(tx, link, 'annulled'));
    return reply.code(204).send();
  });
}
