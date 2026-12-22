import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { Prisma, type ItemClaim } from '@prisma/client';
import { ownerView, publicSection } from '../list/routes.js';
import { allTaken, endsOnOf, isOpen, lockOpen, settleDueLinks, settleLink, TX } from './settle.js';

// /api/shared/:token: la lista vista desde un link temporal. Se lee sin cuenta; para tomar o
// liberar un producto hay que haber entrado, y solo libera quien lo tomó.

export type SharedState = 'free' | 'taken' | 'mine';
type Claim = Pick<ItemClaim, 'claimerId' | 'via' | 'linkId'> | null;

// "mine" solo si lo tomaste vos desde ESTE link: es lo único que se puede liberar acá.
export function sharedState(claim: Claim, viewerId: string | null, linkId: string): SharedState {
  if (!claim) return 'free';
  return viewerId !== null && claim.claimerId === viewerId && claim.via === 'link' && claim.linkId === linkId ? 'mine' : 'taken';
}

const withDetail = {
  claim: { include: { link: true } },
  fields: true,
  section: { include: { fields: true } },
} satisfies Prisma.ItemInclude;

const GONE = { message: 'Este link ya terminó.', ended: true };

export async function sharedRoutes(app: FastifyInstance) {
  const { db } = app;

  const rate = (max: number) => ({ config: { rateLimit: { max, timeWindow: '1 minute' } } });

  app.get<{ Params: { token: string } }>('/:token', rate(120), async (req, reply) => {
    await settleDueLinks(db);
    const link = await db.shareLink.findUnique({
      where: { token: req.params.token },
      include: {
        user: { select: { handle: true } },
        items: { include: { item: { include: withDetail } }, orderBy: { item: { createdAt: 'desc' } } },
      },
    });
    if (!link) return reply.code(404).send({ message: 'Ese link no existe. Fijate que esté copiado entero.' });
    const viewerId = req.user?.id ?? null;
    const isOwner = viewerId === link.userId;
    const open = isOpen(link);
    // Terminado, el link no muestra más la lista: solo lo que tomaste vos, para que lo encuentres.
    // Lo que tomaste sigue estando para vos aunque quien armó el link lo haya sacado después.
    const shown = new Set(link.items.map((row) => row.itemId));
    const removed = viewerId
      ? await db.item.findMany({
          where: { id: { notIn: [...shown] }, claim: { is: { linkId: link.id, via: 'link', claimerId: viewerId } } },
          include: withDetail,
        })
      : [];
    const items = [...link.items.map((row) => row.item), ...removed]
      .filter((item) => open || sharedState(item.claim, viewerId, link.id) === 'mine');
    const sections = new Map(items.flatMap((i) => (i.section ? [[i.section.id, i.section] as const] : [])));
    return {
      occasion: link.occasion,
      owner: { handle: link.user.handle },
      endsOn: endsOnOf(link.expiresAt),
      ended: !open,
      isOwner,
      sections: [...sections.values()].sort((a, b) => a.position - b.position).map(publicSection),
      items: items.map((item) => ({
        id: item.id,
        url: item.url,
        title: item.title,
        store: item.store,
        price: item.price === null ? null : Number(item.price),
        currency: item.currency,
        note: link.showNotes ? item.note : null,
        imageUrl: item.imageUrl,
        sectionId: item.sectionId,
        fields: item.fields.map((f) => ({ fieldId: f.fieldId, value: f.value })),
        // El dueño ve acá lo mismo que en su lista: nada de lo tomado desde un link activo.
        state: isOwner ? (ownerView(item.claim).taken ? 'taken' : 'free') : sharedState(item.claim, viewerId, link.id),
      })),
    };
  });

  const requireAccount = async (req: FastifyRequest, reply: FastifyReply) => {
    if (!req.user) return reply.code(401).send({ message: 'Para marcar un regalo, entrá o creá tu cuenta.' });
    if (!req.user.handle) return reply.code(403).send({ message: 'Elegí tu usuario para seguir.' });
  };

  type ItemParams = { Params: { token: string; id: string } };

  // "Lo voy a comprar". No avisa al dueño. Si con esto queda todo tomado, el link termina.
  app.post<ItemParams>('/:token/items/:id/claim', { ...rate(60), preHandler: requireAccount }, async (req, reply) => {
    const viewerId = req.user!.id;
    const { token, id } = req.params;
    try {
      const result = await db.$transaction(async (tx) => {
        const link = await lockOpen(tx, token);
        if (!link) return { code: 410, body: GONE };
        const shared = await tx.shareLinkItem.findUnique({
          where: { linkId_itemId: { linkId: link.id, itemId: id } },
          include: { item: { include: { claim: true } } },
        });
        if (!shared || link.userId === viewerId) return { code: 404, body: { message: 'Ese producto ya no está en la lista.' } };
        const claim = shared.item.claim;
        if (claim) {
          const state = sharedState(claim, viewerId, link.id);
          return state === 'mine' ? { code: 200, body: { state, ended: false } } : { code: 409, body: { message: 'Alguien ya lo tomó.', state } };
        }
        await tx.itemClaim.create({ data: { itemId: id, claimerId: viewerId, via: 'link', status: 'reserved', linkId: link.id } });
        const rows = await tx.shareLinkItem.findMany({ where: { linkId: link.id }, include: { item: { include: { claim: true } } } });
        const ended = allTaken(link.id, rows.map((r) => r.item.claim)) && (await settleLink(tx, link, 'completed'));
        return { code: 200, body: { state: 'mine' as const, ended } };
      }, TX);
      return reply.code(result.code).send(result.body);
    } catch (err) {
      // Dos personas a la vez (por ejemplo, un amigo desde la app): gana la primera.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return reply.code(409).send({ message: 'Alguien lo tomó recién.', state: 'taken' });
      }
      throw err;
    }
  });

  // "Liberar": solo con tu cuenta y solo lo que tomaste vos desde este link, mientras esté activo.
  app.delete<ItemParams>('/:token/items/:id/claim', { ...rate(60), preHandler: requireAccount }, async (req, reply) => {
    const viewerId = req.user!.id;
    const { token, id } = req.params;
    const result = await db.$transaction(async (tx) => {
      const link = await lockOpen(tx, token);
      if (!link) return { code: 410, body: GONE };
      const [shared, claim] = [
        await tx.shareLinkItem.findUnique({ where: { linkId_itemId: { linkId: link.id, itemId: id } } }),
        await tx.itemClaim.findUnique({ where: { itemId: id } }),
      ];
      const state = sharedState(claim, viewerId, link.id);
      // Lo tuyo se puede liberar aunque ya lo hayan sacado del link.
      if (!shared && state !== 'mine') return { code: 404, body: { message: 'Ese producto ya no está en la lista.' } };
      if (state === 'taken') return { code: 403, body: { message: 'Solo lo puede liberar quien lo tomó.' } };
      await tx.itemClaim.deleteMany({ where: { itemId: id, claimerId: viewerId, via: 'link', linkId: link.id } });
      return { code: 200, body: { state: 'free' as const } };
    }, TX);
    return reply.code(result.code).send(result.body);
  });
}
