import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Item, ItemClaim, Prisma, PrismaClient, Section, ShareLink, User } from '@prisma/client';
import { z } from 'zod';
import { firstIssue } from '../auth/validation.js';
import { fetchMetadata as readMetadata, parseProductUrl, storeFromUrl, type MetadataSource } from './metadata.js';
import { isMercadoLibreUrl } from '../integrations/mercadolibre.js';

// Mi lista: secciones y productos del dueño. Todas las rutas son solo del dueño de la lista.

const urlSchema = z
  .string()
  .trim()
  .min(1, 'Pegá el link del producto.')
  .max(2000, 'El link es demasiado largo.')
  .refine((v) => parseProductUrl(v) !== null, 'Ese link no parece válido. Copialo entero desde la tienda (empieza con https://).');

const sectionNameSchema = z
  .string()
  .trim()
  .min(1, 'Escribí un nombre para la sección.')
  .max(40, 'El nombre puede tener hasta 40 caracteres.');

const priceSchema = z
  .union([z.number(), z.string().trim()])
  .transform((v, ctx) => {
    if (v === '') return null;
    const n = typeof v === 'number' ? v : Number(v.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n >= 1e10) {
      ctx.addIssue({ code: 'custom', message: 'Escribí el precio solo con números.' });
      return z.NEVER;
    }
    return Math.round(n * 100) / 100;
  })
  .nullable()
  .optional();

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => v || null)
    .nullable()
    .optional();

const itemSchema = z.object({
  url: urlSchema,
  title: z.string().trim().min(1, 'Escribí el nombre del producto.').max(200, 'El nombre puede tener hasta 200 caracteres.'),
  store: optionalText(100, 'La tienda puede tener hasta 100 caracteres.'),
  price: priceSchema,
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  note: optionalText(140, 'La nota puede tener hasta 140 caracteres: talle, color o modelo.'),
  imageUrl: z
    .string()
    .max(2000)
    .refine((v) => parseProductUrl(v) !== null)
    .nullable()
    .optional(),
  sectionId: z.string().min(1).nullable().optional(),
});

type ClaimWithLink = ItemClaim & { link: ShareLink | null };

// Lo que el dueño puede saber de un producto tomado, sin saber quién (CLAUDE.md, SPEC § Reglas).
// Lo tomado desde un link activo no se refleja hasta que el link vence, se anula o se completa.
export function ownerView(claim: ClaimWithLink | null): { taken: boolean; gifted: boolean } {
  if (!claim) return { taken: false, gifted: false };
  const visible = claim.via === 'friend' || (claim.link !== null && claim.link.status !== 'active');
  return { taken: visible, gifted: visible && (claim.via === 'link' || claim.status === 'gifted') };
}

function publicItem(item: Item & { claim: ClaimWithLink | null }) {
  return {
    id: item.id,
    url: item.url,
    title: item.title,
    store: item.store,
    price: item.price === null ? null : Number(item.price),
    currency: item.currency,
    note: item.note,
    imageUrl: item.imageUrl,
    sectionId: item.sectionId,
    createdAt: item.createdAt,
    ...ownerView(item.claim),
  };
}

function publicSection(section: Section) {
  return { id: section.id, name: section.name };
}

const withClaim = { claim: { include: { link: true } } } satisfies Prisma.ItemInclude;

// Nombre repetido (sin distinguir mayúsculas) reutiliza la sección existente (SPEC § Secciones).
export async function findOrCreateSection(db: PrismaClient, userId: string, rawName: string) {
  const name = rawName.trim().replace(/\s+/g, ' ');
  const nameKey = name.toLocaleLowerCase('es-AR');
  const existing = await db.section.findUnique({ where: { userId_nameKey: { userId, nameKey } } });
  if (existing) return { section: existing, created: false };
  const last = await db.section.findFirst({ where: { userId }, orderBy: { position: 'desc' } });
  try {
    const section = await db.section.create({ data: { userId, name, nameKey, position: (last?.position ?? -1) + 1 } });
    return { section, created: true };
  } catch {
    // Dos pedidos a la vez con el mismo nombre: gana el primero.
    const section = await db.section.findUniqueOrThrow({ where: { userId_nameKey: { userId, nameKey } } });
    return { section, created: false };
  }
}

export async function listRoutes(app: FastifyInstance) {
  const { db } = app;
  const sources: MetadataSource[] = app.mercadoLibre
    ? [{ handles: isMercadoLibreUrl, lookup: (url) => app.mercadoLibre!.lookup(url) }]
    : [];
  const fetchMetadata = (url: URL) => readMetadata(url, sources);

  app.addHook('preHandler', async (req, reply) => {
    if (!req.user) return reply.code(401).send({ message: 'Entrá para seguir.' });
    if (!req.user.handle) return reply.code(403).send({ message: 'Elegí tu usuario para seguir.' });
  });

  const me = (req: FastifyRequest) => req.user as User;

  async function ownSectionId(userId: string, sectionId: string | null | undefined, reply: FastifyReply) {
    if (!sectionId) return null;
    const section = await db.section.findFirst({ where: { id: sectionId, userId } });
    if (!section) {
      reply.code(400).send({ message: 'Esa sección ya no existe. Elegí otra.', field: 'sectionId' });
      return undefined;
    }
    return section.id;
  }

  app.get('/', async (req) => {
    const userId = me(req).id;
    const [sections, items] = await Promise.all([
      db.section.findMany({ where: { userId }, orderBy: { position: 'asc' } }),
      db.item.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, include: withClaim }),
    ]);
    return { sections: sections.map(publicSection), items: items.map(publicItem) };
  });

  app.post('/sections', async (req, reply) => {
    const parsed = z.object({ name: sectionNameSchema }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(firstIssue(parsed.error));
    const { section, created } = await findOrCreateSection(db, me(req).id, parsed.data.name);
    return reply.code(created ? 201 : 200).send({ section: publicSection(section), created });
  });

  // Trae los datos de la página del producto para completar el formulario.
  app.post(
    '/preview',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = z.object({ url: urlSchema }).safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ ...firstIssue(parsed.error), field: 'url' });
      const metadata = await fetchMetadata(parseProductUrl(parsed.data.url)!);
      return { metadata };
    },
  );

  app.get<{ Params: { id: string } }>('/items/:id', async (req, reply) => {
    const item = await db.item.findFirst({ where: { id: req.params.id, userId: me(req).id }, include: withClaim });
    if (!item) return reply.code(404).send({ message: 'Ese producto ya no está en tu lista.' });
    return { item: publicItem(item) };
  });

  app.post('/items', async (req, reply) => {
    const parsed = itemSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(firstIssue(parsed.error));
    const userId = me(req).id;
    const data = parsed.data;
    const sectionId = await ownSectionId(userId, data.sectionId, reply);
    if (sectionId === undefined) return reply;
    const url = parseProductUrl(data.url)!;
    const item = await db.item.create({
      data: {
        userId,
        sectionId,
        url: url.toString(),
        title: data.title,
        store: data.store ?? storeFromUrl(url),
        price: data.price ?? null,
        currency: data.currency ?? 'ARS',
        note: data.note ?? null,
        imageUrl: data.imageUrl ?? null,
      },
      include: withClaim,
    });
    return reply.code(201).send({ item: publicItem(item) });
  });

  // Editar: link, nombre, sección y nota. Si cambia el link, el precio, la tienda y la imagen
  // se vuelven a leer desde la página ("El precio se actualiza desde el link").
  app.patch<{ Params: { id: string } }>('/items/:id', async (req, reply) => {
    const parsed = itemSchema.pick({ url: true, title: true, note: true, sectionId: true }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(firstIssue(parsed.error));
    const userId = me(req).id;
    const current = await db.item.findFirst({ where: { id: req.params.id, userId } });
    if (!current) return reply.code(404).send({ message: 'Ese producto ya no está en tu lista.' });
    const data = parsed.data;
    const sectionId = await ownSectionId(userId, data.sectionId, reply);
    if (sectionId === undefined) return reply;

    const url = parseProductUrl(data.url)!;
    const update: Prisma.ItemUpdateInput = {
      title: data.title,
      note: data.note ?? null,
      section: sectionId ? { connect: { id: sectionId } } : { disconnect: true },
    };
    if (url.toString() !== current.url) {
      const metadata = await fetchMetadata(url);
      Object.assign(update, {
        url: url.toString(),
        store: metadata.store,
        price: metadata.price ?? null,
        currency: metadata.currency ?? 'ARS',
        imageUrl: metadata.imageUrl ?? null,
      });
    }
    const item = await db.item.update({ where: { id: current.id }, data: update, include: withClaim });
    return { item: publicItem(item) };
  });

  // Vuelve a leer precio, tienda e imagen del link guardado. El nombre no se toca: puede ser del usuario.
  app.post<{ Params: { id: string } }>(
    '/items/:id/refresh',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const current = await db.item.findFirst({ where: { id: req.params.id, userId: me(req).id } });
      if (!current) return reply.code(404).send({ message: 'Ese producto ya no está en tu lista.' });
      const url = parseProductUrl(current.url);
      const metadata = url ? await fetchMetadata(url) : undefined;
      if (!metadata?.title) {
        return reply.code(422).send({ message: 'La tienda no nos dejó leer la página. Podés seguir editándolo a mano.' });
      }
      const item = await db.item.update({
        where: { id: current.id },
        data: {
          store: metadata.store,
          price: metadata.price ?? current.price,
          currency: metadata.currency ?? current.currency,
          imageUrl: metadata.imageUrl ?? current.imageUrl,
        },
        include: withClaim,
      });
      return { item: publicItem(item) };
    },
  );

  app.delete<{ Params: { id: string } }>('/items/:id', async (req, reply) => {
    const { count } = await db.item.deleteMany({ where: { id: req.params.id, userId: me(req).id } });
    if (count === 0) return reply.code(404).send({ message: 'Ese producto ya no está en tu lista.' });
    return reply.code(204).send();
  });
}
