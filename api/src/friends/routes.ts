import type { FastifyInstance, FastifyRequest } from 'fastify';
import { Prisma, type ItemClaim, type PrismaClient, type User } from '@prisma/client';
import { z } from 'zod';
import { firstIssue, handleSchema } from '../auth/validation.js';
import { publicSection } from '../list/routes.js';
import { exchangesGiving, isoDay, releaseFinishedReservations } from '../exchanges/routes.js';

// /api/friends: amistades (SPEC § Perfiles privados) y la lista de un amigo con "Lo voy a comprar"
// y "Ya lo compré" (SPEC § Estados de un ítem). Quién tomó un producto nunca se le muestra al dueño.

export type Relation = 'self' | 'none' | 'requested' | 'incoming' | 'friends';

type FriendshipRow = { requesterId: string; addresseeId: string; status: 'pending' | 'accepted' | 'rejected' };

// Relación vista desde `viewerId`. Una solicitud rechazada se le sigue mostrando como "enviada" a
// quien la mandó: nunca se entera del rechazo, y no puede insistir.
export function relationOf(viewerId: string, otherId: string, rows: FriendshipRow[]): Relation {
  if (viewerId === otherId) return 'self';
  if (rows.some((r) => r.status === 'accepted')) return 'friends';
  if (rows.some((r) => r.requesterId === viewerId)) return 'requested';
  if (rows.some((r) => r.requesterId === otherId && r.status === 'pending')) return 'incoming';
  return 'none';
}

export type FriendItemState = 'free' | 'taken' | 'mine' | 'given';

// Estado de un producto para un amigo que mira la lista. Lo tomado por otra persona es "Tomado",
// sin decir quién ni si ya lo compró. Lo que tomaste vos desde un link temporal también figura
// "Tomado" acá: pasarlo a "Ya lo compré" avisaría al dueño, y lo del link no avisa (CLAUDE.md).
export function friendItemState(
  claim: Pick<ItemClaim, 'claimerId' | 'status' | 'via'> | null,
  viewerId: string,
): FriendItemState {
  if (!claim) return 'free';
  if (claim.claimerId !== viewerId || claim.via !== 'friend') return 'taken';
  return claim.status === 'gifted' ? 'given' : 'mine';
}

// Solo se libera lo que reservaste vos desde la lista de amigos. "Ya lo compré" no se deshace:
// el dueño ya recibió el aviso. Lo tomado desde un link se maneja en el link.
export function canRelease(claim: Pick<ItemClaim, 'claimerId' | 'status' | 'via'> | null, viewerId: string) {
  return Boolean(claim && claim.claimerId === viewerId && claim.via === 'friend' && claim.status === 'reserved');
}

const requestSchema = z.object({ handle: handleSchema });
const claimSchema = z.object({ status: z.enum(['reserved', 'gifted']) });

const normalizeHandle = (raw: unknown) => (typeof raw === 'string' ? raw.trim().replace(/^@/, '').toLowerCase() : '');

export async function areFriends(db: PrismaClient, a: string, b: string) {
  const row = await db.friendship.findFirst({
    where: {
      status: 'accepted',
      OR: [
        { requesterId: a, addresseeId: b },
        { requesterId: b, addresseeId: a },
      ],
    },
  });
  return Boolean(row);
}

export async function friendsRoutes(app: FastifyInstance) {
  const { db } = app;

  app.addHook('preHandler', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ message: 'Entrá para seguir.' });
    if (!req.user.handle) return reply.code(403).send({ message: 'Elegí tu usuario para seguir.' });
  });

  const me = (req: FastifyRequest) => req.user as User;

  // La lista se ve con amistad mutua o, mientras dura, si el amigo invisible te la asignó.
  const canSeeList = async (viewerId: string, ownerId: string) =>
    (await areFriends(db, viewerId, ownerId)) || (await exchangesGiving(db, viewerId, ownerId)).length > 0;

  const between = (a: string, b: string) =>
    db.friendship.findMany({
      where: {
        OR: [
          { requesterId: a, addresseeId: b },
          { requesterId: b, addresseeId: a },
        ],
      },
    });

  // Amigos, solicitudes recibidas y enviadas.
  app.get('/', async (req) => {
    const userId = me(req).id;
    const rows = await db.friendship.findMany({
      where: { OR: [{ requesterId: userId }, { addresseeId: userId }], status: { in: ['pending', 'accepted'] } },
      include: {
        requester: { select: { id: true, handle: true, displayName: true, _count: { select: { items: true } } } },
        addressee: { select: { id: true, handle: true, displayName: true, _count: { select: { items: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    const friends = rows
      .filter((r) => r.status === 'accepted')
      .map((r) => (r.requesterId === userId ? r.addressee : r.requester))
      .map((u) => ({ handle: u.handle, displayName: u.displayName, itemCount: u._count.items }))
      .sort((a, b) => (a.handle ?? '').localeCompare(b.handle ?? ''));
    const incoming = rows
      .filter((r) => r.status === 'pending' && r.addresseeId === userId)
      .map((r) => ({ id: r.id, handle: r.requester.handle }));
    const outgoing = rows
      .filter((r) => r.status === 'pending' && r.requesterId === userId)
      .map((r) => ({ handle: r.addressee.handle }));
    return { friends, incoming, outgoing };
  });

  // Búsqueda exacta por @usuario: no se listan usuarios parecidos, y solo se muestra el @usuario.
  app.get(
    '/search',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req) => {
      const handle = normalizeHandle((req.query as { handle?: string }).handle);
      if (!handle) return { user: null };
      const other = await db.user.findUnique({ where: { handle }, select: { id: true, handle: true } });
      if (!other) return { user: null };
      const relation = relationOf(me(req).id, other.id, await between(me(req).id, other.id));
      return { user: { handle: other.handle, relation } };
    },
  );

  app.post(
    '/requests',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = requestSchema.safeParse({ handle: normalizeHandle((req.body as { handle?: unknown })?.handle) });
      if (!parsed.success) return reply.code(400).send(firstIssue(parsed.error));
      const userId = me(req).id;
      const other = await db.user.findUnique({ where: { handle: parsed.data.handle } });
      if (!other) return reply.code(404).send({ message: 'No encontramos a nadie con ese usuario.' });
      if (other.id === userId) return reply.code(400).send({ message: 'Ese sos vos.' });

      const rows = await between(userId, other.id);
      const relation = relationOf(userId, other.id, rows);
      if (relation === 'friends' || relation === 'requested') return { relation };
      if (relation === 'incoming') {
        // Ya te había mandado una: pedirla de vuelta es aceptarla.
        const row = rows.find((r) => r.requesterId === other.id)!;
        await accept(row.id, other.id, me(req));
        return { relation: 'friends' as Relation };
      }
      try {
        await db.friendship.upsert({
          where: { requesterId_addresseeId: { requesterId: userId, addresseeId: other.id } },
          create: { requesterId: userId, addresseeId: other.id },
          update: {},
        });
      } catch (err) {
        if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
      }
      return { relation: 'requested' as Relation };
    },
  );

  async function accept(friendshipId: string, requesterId: string, accepter: User) {
    await db.$transaction([
      db.friendship.update({ where: { id: friendshipId }, data: { status: 'accepted' } }),
      db.notification.create({
        data: { userId: requesterId, type: 'friend_accepted', payload: { handle: accepter.handle } },
      }),
    ]);
  }

  // Solo quien recibió la solicitud la acepta o la rechaza.
  async function pendingFor(id: string, userId: string) {
    return db.friendship.findFirst({ where: { id, addresseeId: userId, status: 'pending' } });
  }

  app.post<{ Params: { id: string } }>('/requests/:id/accept', async (req, reply) => {
    const row = await pendingFor(req.params.id, me(req).id);
    if (!row) return reply.code(404).send({ message: 'Esa solicitud ya no está.' });
    await accept(row.id, row.requesterId, me(req));
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string } }>('/requests/:id/reject', async (req, reply) => {
    const row = await pendingFor(req.params.id, me(req).id);
    if (!row) return reply.code(404).send({ message: 'Esa solicitud ya no está.' });
    await db.friendship.update({ where: { id: row.id }, data: { status: 'rejected' } });
    return reply.code(204).send();
  });

  // Lista de un amigo, o de quien te tocó en un amigo invisible vigente. Si no, 404 (no se
  // distingue de un usuario que no existe).
  app.get<{ Params: { handle: string } }>('/:handle/list', async (req, reply) => {
    const viewerId = me(req).id;
    const owner = await db.user.findUnique({ where: { handle: normalizeHandle(req.params.handle) } });
    if (!owner || owner.id === viewerId) return reply.code(404).send({ message: 'Solo ves la lista de tus amigos.' });
    await releaseFinishedReservations(db);
    const [friend, exchanges] = await Promise.all([areFriends(db, viewerId, owner.id), exchangesGiving(db, viewerId, owner.id)]);
    if (!friend && exchanges.length === 0) return reply.code(404).send({ message: 'Solo ves la lista de tus amigos.' });
    const [sections, items] = await Promise.all([
      db.section.findMany({ where: { userId: owner.id }, orderBy: { position: 'asc' }, include: { fields: true } }),
      db.item.findMany({
        where: { userId: owner.id },
        orderBy: { createdAt: 'desc' },
        include: { claim: true, fields: true },
      }),
    ]);
    return {
      owner: { handle: owner.handle, displayName: owner.displayName },
      access: friend ? ('friend' as const) : ('exchange' as const),
      // Amigos invisibles en los que le regalás a esta persona (para el filtro de precio).
      exchanges: exchanges.map((ex) => ({
        id: ex.id,
        name: ex.name,
        endsOn: isoDay(ex.endsOn),
        priceLimit: ex.priceLimit === null ? null : Number(ex.priceLimit),
        currency: ex.currency,
      })),
      sections: sections.map(publicSection),
      items: items.map((item) => ({
        id: item.id,
        url: item.url,
        title: item.title,
        store: item.store,
        price: item.price === null ? null : Number(item.price),
        currency: item.currency,
        note: item.note,
        imageUrl: item.imageUrl,
        sectionId: item.sectionId,
        fields: item.fields.map((f) => ({ fieldId: f.fieldId, value: f.value })),
        state: friendItemState(item.claim, viewerId),
      })),
    };
  });

  // "Lo voy a comprar" → reserved (sin aviso) o gifted ("Ya lo compré": aviso anónimo al dueño).
  // Sobre lo que ya reservaste vos, pasa a gifted. Lo tomado por otra persona no se puede tomar.
  app.post<{ Params: { id: string } }>(
    '/items/:id/claim',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = claimSchema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ message: 'Elegí si ya lo compraste o solo lo reservás.' });
      const viewerId = me(req).id;
      await releaseFinishedReservations(db);
      const item = await db.item.findUnique({ where: { id: req.params.id }, include: { claim: true } });
      if (!item || item.userId === viewerId) return reply.code(404).send({ message: 'Ese producto ya no está en la lista.' });
      const [friend, exchanges] = await Promise.all([areFriends(db, viewerId, item.userId), exchangesGiving(db, viewerId, item.userId)]);
      if (!friend && exchanges.length === 0) return reply.code(404).send({ message: 'Ese producto ya no está en la lista.' });
      // Si le regalás a esta persona en un amigo invisible, lo que tomes queda atado a ese evento.
      const exchangeId = exchanges[0]?.id ?? null;
      const { status } = parsed.data;
      const claim = item.claim;
      if (claim && (claim.claimerId !== viewerId || claim.via !== 'friend')) {
        return reply.code(409).send({ message: 'Alguien ya lo tomó.', state: 'taken' });
      }
      if (claim?.status === 'gifted' || (claim && status === 'reserved')) {
        return { state: friendItemState(claim, viewerId) };
      }
      const notify = db.notification.create({
        data: { userId: item.userId, type: 'gift_received', payload: { itemId: item.id, title: item.title } },
      });
      try {
        if (claim) {
          await db.$transaction([db.itemClaim.update({ where: { id: claim.id }, data: { status: 'gifted' } }), notify]);
        } else if (status === 'gifted') {
          await db.$transaction([
            db.itemClaim.create({ data: { itemId: item.id, claimerId: viewerId, via: 'friend', status: 'gifted', exchangeId } }),
            notify,
          ]);
        } else {
          await db.itemClaim.create({ data: { itemId: item.id, claimerId: viewerId, via: 'friend', status: 'reserved', exchangeId } });
        }
      } catch (err) {
        // Dos personas a la vez: gana la primera.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          return reply.code(409).send({ message: 'Alguien lo tomó recién.', state: 'taken' });
        }
        throw err;
      }
      return { state: status === 'gifted' || claim ? ('given' as const) : ('mine' as const) };
    },
  );

  // "Liberar": soltar una reserva propia. El producto vuelve a quedar libre para todos; al dueño
  // no se le avisa (tampoco se le avisó al reservar).
  app.delete<{ Params: { id: string } }>(
    '/items/:id/claim',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const viewerId = me(req).id;
      const item = await db.item.findUnique({ where: { id: req.params.id }, include: { claim: true } });
      if (!item || item.userId === viewerId || !(await canSeeList(viewerId, item.userId))) {
        return reply.code(404).send({ message: 'Ese producto ya no está en la lista.' });
      }
      if (!item.claim) return { state: 'free' as const };
      if (!canRelease(item.claim, viewerId)) {
        return reply.code(409).send({
          message: item.claim.claimerId === viewerId ? 'Ya lo regalaste: no se puede liberar.' : 'No lo tomaste vos.',
          state: friendItemState(item.claim, viewerId),
        });
      }
      // deleteMany: si justo se liberó en otra pestaña, no falla.
      await db.itemClaim.deleteMany({ where: { id: item.claim.id, status: 'reserved' } });
      return { state: 'free' as const };
    },
  );

  // "Desamigarme": la amistad es mutua, así que se termina para las dos personas. No se avisa.
  // Las reservas que cada una tenía en la lista de la otra se liberan (ya no podría verlas ni
  // soltarlas); lo regalado queda, porque el dueño ya recibió el aviso.
  app.delete<{ Params: { handle: string } }>('/:handle', async (req, reply) => {
    const viewer = me(req);
    const other = await db.user.findUnique({ where: { handle: normalizeHandle(req.params.handle) } });
    if (!other || other.id === viewer.id || !(await areFriends(db, viewer.id, other.id))) {
      return reply.code(404).send({ message: 'No son amigos.' });
    }
    await db.$transaction([
      db.friendship.deleteMany({
        where: {
          OR: [
            { requesterId: viewer.id, addresseeId: other.id },
            { requesterId: other.id, addresseeId: viewer.id },
          ],
        },
      }),
      db.itemClaim.deleteMany({
        where: {
          via: 'friend',
          status: 'reserved',
          OR: [
            { claimerId: viewer.id, item: { userId: other.id } },
            { claimerId: other.id, item: { userId: viewer.id } },
          ],
        },
      }),
    ]);
    return reply.code(204).send();
  });
}
