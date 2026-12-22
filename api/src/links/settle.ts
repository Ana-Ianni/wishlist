import type { Prisma, PrismaClient, ShareLink } from '@prisma/client';

// Cierre de un link temporal (SPEC § Link temporal). Mientras está activo, el dueño no se entera
// de nada; al terminar, lo tomado pasa a "Regalado" y recibe un único aviso si hubo al menos uno.

// Con cuántos días de anticipación se avisa que un link está por vencer.
export const WARN_DAYS = 3;
const DAY = 86_400_000;

// Argentina está siempre en UTC-3. El link vale hasta el final de su último día.
export const expiresAtOf = (endsOn: string) => new Date(new Date(`${endsOn}T03:00:00Z`).getTime() + DAY);
export const endsOnOf = (expiresAt: Date) => new Date(expiresAt.getTime() - 3 * 3_600_000 - 1).toISOString().slice(0, 10);

export const isOpen = (link: Pick<ShareLink, 'status' | 'expiresAt'>, now = new Date()) =>
  link.status === 'active' && link.expiresAt > now;

// La base puede estar lejos: más margen que los 5 s por defecto.
export const TX = { maxWait: 10_000, timeout: 15_000 };

// Toma el link con la fila bloqueada: tomar, liberar, editar, anular y vencer no se pisan entre sí.
export async function lockOpen(tx: Prisma.TransactionClient, token: string): Promise<ShareLink | null> {
  await tx.$queryRaw`SELECT id FROM share_links WHERE token = ${token} FOR UPDATE`;
  const link = await tx.shareLink.findUnique({ where: { token } });
  return link && isOpen(link) ? link : null;
}

type Ended = 'expired' | 'annulled' | 'completed';

// Devuelve false si otro pedido ya lo había cerrado: así el aviso sale una sola vez.
export async function settleLink(tx: Prisma.TransactionClient, link: Pick<ShareLink, 'id' | 'userId' | 'occasion'>, status: Ended) {
  const { count } = await tx.shareLink.updateMany({ where: { id: link.id, status: 'active' }, data: { status } });
  if (count === 0) return false;
  const taken = await tx.itemClaim.updateMany({ where: { linkId: link.id, via: 'link' }, data: { status: 'gifted' } });
  if (taken.count > 0) {
    await tx.notification.create({
      data: {
        userId: link.userId,
        type: status === 'completed' ? 'link_completed' : 'link_settled',
        payload: { name: link.occasion, count: taken.count },
      },
    });
  }
  return true;
}

// ¿Está todo tomado? Cuenta lo tomado desde este link y lo que ya figura "Regalado" para el dueño.
// Lo que un amigo solo reservó, o lo que se tomó desde otro link activo, no cuenta: el aviso diría
// que se lo regalaron (o delataría al otro link).
export function allTaken(linkId: string, claims: ({ linkId: string | null; status: string } | null)[]) {
  return claims.length > 0 && claims.every((c) => c !== null && (c.linkId === linkId || c.status === 'gifted'));
}

// Cierra los links vencidos y avisa de los que están por vencer. Corre al leer la lista o los
// avisos y cada 15 minutos.
export async function settleDueLinks(db: PrismaClient, now = new Date()) {
  const links = await db.shareLink.findMany({
    where: {
      status: 'active',
      OR: [{ expiresAt: { lte: now } }, { warnedAt: null, expiresAt: { lte: new Date(now.getTime() + WARN_DAYS * DAY) } }],
    },
  });
  for (const link of links) {
    await db.$transaction(async (tx) => {
      if (link.expiresAt <= now) {
        await settleLink(tx, link, 'expired');
        return;
      }
      const { count } = await tx.shareLink.updateMany({
        where: { id: link.id, status: 'active', warnedAt: null },
        data: { warnedAt: now },
      });
      if (count === 0) return;
      await tx.notification.create({
        data: { userId: link.userId, type: 'link_expiring', payload: { name: link.occasion, endsOn: endsOnOf(link.expiresAt) } },
      });
    });
  }
}
