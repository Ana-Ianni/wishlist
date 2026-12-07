import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Prisma, PrismaClient, User } from '@prisma/client';
import { z } from 'zod';
import { priceSchema } from '../list/routes.js';

// /api/exchanges: amigo invisible (SPEC § Amigo invisible). Quien lo crea elige a sus amigos y el
// sorteo es inmediato. Cada participante solo conoce a quién le regala; nadie, ni quien lo creó,
// ve el resto del sorteo. Mientras dura, el sorteo le deja ver la lista de esa persona aunque no
// sean amigos (como un link temporal).

export const MIN_PARTICIPANTS = 3;
export const MAX_PARTICIPANTS = 30;
export const MAX_DAYS = 90;

// Hoy en Argentina, como "AAAA-MM-DD".
export function todayIso(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(now);
}

export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return isoDay(d);
}

// Sigue vigente hasta el final de su último día.
export function isOngoing(ex: { status: string; endsOn: Date }, today: string): boolean {
  return ex.status === 'active' && isoDay(ex.endsOn) >= today;
}

// Sorteo: se mezcla la lista y cada persona le regala a la siguiente, en ronda. Nadie se toca a
// sí mismo y todos quedan en un solo círculo. Devuelve [quien regala, a quien].
export function drawCycle(ids: string[], random: () => number = Math.random): [string, string][] {
  const order = [...ids];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((giver, i) => [giver, order[(i + 1) % order.length]]);
}

// Eventos terminados (su último día ya pasó) o cancelados.
export function finishedWhere(today: string): Prisma.GiftExchangeWhereInput {
  return { OR: [{ status: 'cancelled' }, { endsOn: { lt: new Date(`${today}T00:00:00Z`) } }] };
}

// Al terminar o cancelarse un amigo invisible, lo que se tomó por él y quedó solo reservado se
// libera: vuelve a estar libre para todos. Lo que pasó a "Ya lo compré" queda.
export function releaseFinishedReservations(db: PrismaClient) {
  return db.itemClaim.deleteMany({ where: { status: 'reserved', exchange: finishedWhere(todayIso()) } });
}

// Amigos invisibles vigentes en los que `giverId` le regala a `recipientId`.
export async function exchangesGiving(db: PrismaClient, giverId: string, recipientId: string) {
  const rows = await db.exchangeParticipant.findMany({
    where: { userId: giverId, recipientId, exchange: { status: 'active' } },
    include: { exchange: true },
  });
  const today = todayIso();
  return rows.map((r) => r.exchange).filter((ex) => isOngoing(ex, today));
}

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Elegí la fecha de fin.')
  .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), 'Elegí la fecha de fin.');

const baseSchema = {
  name: z.string().trim().min(1, 'Ponele un nombre.').max(40, 'El nombre puede tener hasta 40 caracteres.'),
  endsOn: dateSchema,
  priceLimit: priceSchema,
  currency: z.enum(['ARS', 'USD', 'EUR']).optional(),
};
const createSchema = z.object({
  ...baseSchema,
  participants: z.array(z.string().trim().toLowerCase().min(1)).max(MAX_PARTICIPANTS - 1),
});
const updateSchema = z.object(baseSchema);

type Issue = { message: string; field?: string };

function issueOf(err: z.ZodError): Issue {
  const first = err.issues[0];
  return { message: first?.message ?? 'Revisá los datos.', field: first?.path[0]?.toString() };
}

// La fecha va de hoy a 90 días.
function dateIssue(endsOn: string): Issue | undefined {
  const today = todayIso();
  if (endsOn < today) return { message: 'La fecha ya pasó. Elegí hoy o un día que venga.', field: 'endsOn' };
  if (endsOn > addDays(today, MAX_DAYS)) return { message: `Elegí una fecha dentro de los próximos ${MAX_DAYS} días.`, field: 'endsOn' };
  return undefined;
}

type ExchangeWithPeople = Prisma.GiftExchangeGetPayload<{
  include: { creator: true; participants: { include: { user: true; recipient: true } } };
}>;

// Lo que ve un participante: datos del evento, todos los @usuario y solo SU asignado.
export function publicExchange(ex: ExchangeWithPeople, viewerId: string, friendIds: Set<string>) {
  const mine = ex.participants.find((p) => p.userId === viewerId);
  return {
    id: ex.id,
    name: ex.name,
    endsOn: isoDay(ex.endsOn),
    priceLimit: ex.priceLimit === null ? null : Number(ex.priceLimit),
    currency: ex.currency,
    creator: { handle: ex.creator.handle },
    isCreator: ex.creatorId === viewerId,
    participants: ex.participants
      .map((p) => ({ handle: p.user.handle, isYou: p.userId === viewerId }))
      .sort((a, b) => Number(b.isYou) - Number(a.isYou) || (a.handle ?? '').localeCompare(b.handle ?? '')),
    recipient: mine ? { handle: mine.recipient.handle, isFriend: friendIds.has(mine.recipientId) } : null,
  };
}

export async function exchangesRoutes(app: FastifyInstance) {
  const { db } = app;

  app.addHook('preHandler', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ message: 'Entrá para seguir.' });
    if (!req.user.handle) return reply.code(403).send({ message: 'Elegí tu usuario para seguir.' });
  });

  // Además de liberarlas al leer listas, se revisa cada 15 minutos (los eventos vencen solos).
  const timer = setInterval(() => {
    releaseFinishedReservations(db).catch((err) => app.log.error(err, 'No se pudieron liberar reservas'));
  }, 15 * 60 * 1000);
  timer.unref();
  app.addHook('onClose', async () => clearInterval(timer));

  const me = (req: FastifyRequest) => req.user as User;
  const withPeople = { creator: true, participants: { include: { user: true, recipient: true } } } as const;

  async function friendIdsOf(userId: string) {
    const rows = await db.friendship.findMany({
      where: { status: 'accepted', OR: [{ requesterId: userId }, { addresseeId: userId }] },
      select: { requesterId: true, addresseeId: true },
    });
    return new Set(rows.map((r) => (r.requesterId === userId ? r.addresseeId : r.requesterId)));
  }

  // Un evento vigente del que la persona participa; si no, undefined (404 para no revelar nada).
  async function findFor(id: string, userId: string) {
    const ex = await db.giftExchange.findFirst({
      where: { id, status: 'active', participants: { some: { userId } } },
      include: withPeople,
    });
    return ex && isOngoing(ex, todayIso()) ? ex : undefined;
  }

  // Los amigos invisibles vigentes de la persona, para la card de Amigos.
  app.get('/', async (req) => {
    const userId = me(req).id;
    const rows = await db.giftExchange.findMany({
      where: { status: 'active', endsOn: { gte: new Date(`${todayIso()}T00:00:00Z`) }, participants: { some: { userId } } },
      include: withPeople,
      orderBy: { endsOn: 'asc' },
    });
    const friends = await friendIdsOf(userId);
    return { exchanges: rows.map((ex) => publicExchange(ex, userId, friends)) };
  });

  app.get<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const userId = me(req).id;
    const ex = await findFor(req.params.id, userId);
    if (!ex) return reply.code(404).send({ message: 'Ese amigo invisible ya no está.' });
    return { exchange: publicExchange(ex, userId, await friendIdsOf(userId)) };
  });

  // Crear y sortear. Solo con amigos de quien lo crea; quien lo crea participa siempre.
  app.post('/', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(issueOf(parsed.error));
    const creator = me(req);
    const { name, endsOn, priceLimit, currency, participants } = parsed.data;
    const bad = dateIssue(endsOn);
    if (bad) return reply.code(400).send(bad);

    const handles = [...new Set(participants.map((h) => h.replace(/^@/, '')))].filter((h) => h !== creator.handle);
    if (handles.length + 1 < MIN_PARTICIPANTS) {
      return reply.code(400).send({ message: `Elegí al menos ${MIN_PARTICIPANTS - 1} amigos: con menos se sabe quién te tocó.`, field: 'participants' });
    }
    const users = await db.user.findMany({ where: { handle: { in: handles } }, select: { id: true, handle: true } });
    const friends = await friendIdsOf(creator.id);
    if (users.length !== handles.length || users.some((u) => !friends.has(u.id))) {
      return reply.code(400).send({ message: 'Solo podés sumar a tus amigos.', field: 'participants' });
    }

    const pairs = drawCycle([creator.id, ...users.map((u) => u.id)]);
    const ex = await db.$transaction(async (tx) => {
      const created = await tx.giftExchange.create({
        data: {
          creatorId: creator.id,
          name,
          endsOn: new Date(`${endsOn}T00:00:00Z`),
          priceLimit: priceLimit ?? null,
          currency: currency ?? 'ARS',
          participants: { create: pairs.map(([userId, recipientId]) => ({ userId, recipientId })) },
        },
      });
      await tx.notification.createMany({
        data: users.map((u) => ({
          userId: u.id,
          type: 'exchange_added' as const,
          payload: { exchangeId: created.id, name, handle: creator.handle },
        })),
      });
      return created;
    });
    return reply.code(201).send({ id: ex.id });
  });

  // Editar nombre, fecha y límite de precio. Los participantes y el sorteo no cambian.
  app.patch<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(issueOf(parsed.error));
    const userId = me(req).id;
    const ex = await findFor(req.params.id, userId);
    if (!ex) return reply.code(404).send({ message: 'Ese amigo invisible ya no está.' });
    if (ex.creatorId !== userId) return reply.code(403).send({ message: 'Solo lo puede editar quien lo creó.' });
    const { name, endsOn, priceLimit, currency } = parsed.data;
    const bad = dateIssue(endsOn);
    if (bad) return reply.code(400).send(bad);
    await db.giftExchange.update({
      where: { id: ex.id },
      data: { name, endsOn: new Date(`${endsOn}T00:00:00Z`), priceLimit: priceLimit ?? null, currency: currency ?? 'ARS' },
    });
    return { id: ex.id };
  });

  // Cancelar: solo quien lo creó. Al resto le llega un aviso y las reservas del evento se liberan.
  app.delete<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const user = me(req);
    const ex = await findFor(req.params.id, user.id);
    if (!ex) return reply.code(404).send({ message: 'Ese amigo invisible ya no está.' });
    if (ex.creatorId !== user.id) return reply.code(403).send({ message: 'Solo lo puede cancelar quien lo creó.' });
    await db.$transaction([
      db.giftExchange.update({ where: { id: ex.id }, data: { status: 'cancelled' } }),
      db.itemClaim.deleteMany({ where: { exchangeId: ex.id, status: 'reserved' } }),
      db.notification.createMany({
        data: ex.participants
          .filter((p) => p.userId !== user.id)
          .map((p) => ({ userId: p.userId, type: 'exchange_cancelled' as const, payload: { name: ex.name, handle: user.handle } })),
      }),
    ]);
    return reply.code(204).send();
  });
}
