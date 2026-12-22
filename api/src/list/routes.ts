import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { Prisma, type Item, type ItemClaim, type ItemFieldValue, type PrismaClient, type Section, type SectionField, type ShareLink, type User } from '@prisma/client';
import { z } from 'zod';
import { firstIssue } from '../auth/validation.js';
import { fetchMetadata as readMetadata, parseProductUrl, storeFromUrl, toPrice, type MetadataSource } from './metadata.js';
import { settleDueLinks } from '../links/settle.js';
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

// Campos propios de una sección (ej.: "Talle" en Ropa): solo texto corto.
export const FIELD_LIMIT = 8;
const nameKeyOf = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es-AR');
const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ');

export const sectionUpdateSchema = z
  .object({
    name: sectionNameSchema,
    fields: z
      .array(
        z.object({
          id: z.string().min(1).optional(),
          name: z
            .string()
            .trim()
            .min(1, 'Escribí el nombre del campo o sacalo.')
            .max(30, 'El nombre del campo puede tener hasta 30 caracteres.'),
        }),
      )
      .max(FIELD_LIMIT, `Podés tener hasta ${FIELD_LIMIT} campos por sección.`),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.fields.forEach((field, index) => {
      const key = nameKeyOf(field.name);
      if (seen.has(key)) {
        ctx.addIssue({ code: 'custom', path: ['fields', index, 'name'], message: `Ya hay un campo “${cleanName(field.name)}”.` });
      }
      seen.add(key);
    });
  });

// Error de validación de la sección: los campos se señalan como "field-<índice>".
function sectionIssue(error: z.ZodError) {
  const issue = error.issues[0];
  const [first, index] = issue?.path ?? [];
  if (first === 'fields' && typeof index === 'number') return { message: issue!.message, field: `field-${index}` };
  return firstIssue(error);
}

const fieldValuesSchema = z.record(z.string(), z.string().max(60, 'Cada dato puede tener hasta 60 caracteres.')).optional();

// Valores de campos que se guardan: solo de campos de la sección del producto y sin vacíos.
export function fieldValuesFor(allowed: { id: string }[], input: Record<string, string> | undefined) {
  const ids = new Set(allowed.map((f) => f.id));
  return Object.entries(input ?? {})
    .map(([fieldId, value]) => ({ fieldId, value: cleanName(value) }))
    .filter((v) => ids.has(v.fieldId) && v.value !== '');
}

export const priceSchema = z
  .union([z.number(), z.string().trim()])
  .transform((v, ctx) => {
    if (v === '') return null;
    // "24900", "24.900", "129,99" o "129.99" (dos decimales con punto, como en dólares).
    const n = typeof v === 'number' ? v : /^[\d.,\s]+$/.test(v) ? toPrice(v) : undefined;
    if (n === undefined || !Number.isFinite(n) || n < 0 || n >= 1e10) {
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
  fields: fieldValuesSchema,
});

type ClaimWithLink = ItemClaim & { link: ShareLink | null };

// Lo que el dueño puede saber de un producto tomado, sin saber quién (CLAUDE.md, SPEC § Reglas).
// Lo tomado desde un link activo no se refleja hasta que el link vence, se anula o se completa.
export function ownerView(claim: ClaimWithLink | null): { taken: boolean; gifted: boolean } {
  if (!claim) return { taken: false, gifted: false };
  const visible = claim.via === 'friend' || (claim.link !== null && claim.link.status !== 'active');
  return { taken: visible, gifted: visible && (claim.via === 'link' || claim.status === 'gifted') };
}

function publicItem(item: Item & { claim: ClaimWithLink | null; fields: ItemFieldValue[] }) {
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
    fields: item.fields.map((f) => ({ fieldId: f.fieldId, value: f.value })),
    createdAt: item.createdAt,
    ...ownerView(item.claim),
  };
}

export function publicSection(section: Section & { fields: SectionField[] }) {
  return {
    id: section.id,
    name: section.name,
    fields: [...section.fields].sort((a, b) => a.position - b.position).map((f) => ({ id: f.id, name: f.name })),
  };
}

const withClaim = { claim: { include: { link: true } }, fields: true } satisfies Prisma.ItemInclude;
const withFields = { fields: true } satisfies Prisma.SectionInclude;

// Nombre repetido (sin distinguir mayúsculas) reutiliza la sección existente (SPEC § Secciones).
export async function findOrCreateSection(db: PrismaClient, userId: string, rawName: string) {
  const name = rawName.trim().replace(/\s+/g, ' ');
  const nameKey = name.toLocaleLowerCase('es-AR');
  const existing = await db.section.findUnique({ where: { userId_nameKey: { userId, nameKey } } });
  if (existing) return { section: await db.section.findUniqueOrThrow({ where: { id: existing.id }, include: withFields }), created: false };
  const last = await db.section.findFirst({ where: { userId }, orderBy: { position: 'desc' } });
  try {
    const section = await db.section.create({
      data: { userId, name, nameKey, position: (last?.position ?? -1) + 1 },
      include: withFields,
    });
    return { section, created: true };
  } catch {
    // Dos pedidos a la vez con el mismo nombre: gana el primero.
    const section = await db.section.findUniqueOrThrow({ where: { userId_nameKey: { userId, nameKey } }, include: withFields });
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

  // Sección elegida para un producto, con sus campos. null = sin sección; undefined = no es del usuario.
  async function ownSection(userId: string, sectionId: string | null | undefined, reply: FastifyReply) {
    if (!sectionId) return null;
    const section = await db.section.findFirst({ where: { id: sectionId, userId }, include: withFields });
    if (!section) {
      reply.code(400).send({ message: 'Esa sección ya no existe. Elegí otra.', field: 'sectionId' });
      return undefined;
    }
    return section;
  }

  app.get('/', async (req) => {
    const userId = me(req).id;
    await settleDueLinks(db);
    const [sections, items] = await Promise.all([
      db.section.findMany({ where: { userId }, orderBy: { position: 'asc' }, include: withFields }),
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

  // Editar sección: nombre y campos propios. Cuenta cuántos productos tienen cargado cada campo,
  // para avisar antes de borrar uno.
  app.get<{ Params: { id: string } }>('/sections/:id', async (req, reply) => {
    const section = await db.section.findFirst({ where: { id: req.params.id, userId: me(req).id }, include: withFields });
    if (!section) return reply.code(404).send({ message: 'Esa sección ya no existe.' });
    const counts = await db.itemFieldValue.groupBy({
      by: ['fieldId'],
      where: { fieldId: { in: section.fields.map((f) => f.id) } },
      _count: { _all: true },
    });
    const usage = Object.fromEntries(counts.map((c) => [c.fieldId, c._count._all]));
    const items = await db.item.count({ where: { sectionId: section.id } });
    return { section: publicSection(section), usage, items };
  });

  // Guarda el nombre y la lista completa de campos: los que faltan se borran con sus valores.
  app.patch<{ Params: { id: string } }>('/sections/:id', async (req, reply) => {
    const parsed = sectionUpdateSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(sectionIssue(parsed.error));
    const userId = me(req).id;
    const current = await db.section.findFirst({ where: { id: req.params.id, userId }, include: withFields });
    if (!current) return reply.code(404).send({ message: 'Esa sección ya no existe.' });
    const { name, fields } = parsed.data;
    const byId = new Map(current.fields.map((f) => [f.id, f]));
    const wanted = fields.map((f, position) => ({
      id: f.id && byId.has(f.id) ? f.id : undefined,
      name: cleanName(f.name),
      nameKey: nameKeyOf(f.name),
      position,
    }));
    const keptIds = new Set(wanted.flatMap((f) => (f.id ? [f.id] : [])));
    const removed = current.fields.filter((f) => !keptIds.has(f.id)).map((f) => f.id);
    const changed = wanted.filter((f) => {
      const before = f.id ? byId.get(f.id) : undefined;
      return before && (before.name !== f.name || before.position !== f.position);
    });
    // Si un campo toma el nombre de otro que sigue (intercambio), primero van claves provisorias.
    const keysInUse = new Set(current.fields.filter((f) => keptIds.has(f.id)).map((f) => f.nameKey));
    const swap = changed.some((f) => f.nameKey !== byId.get(f.id!)!.nameKey && keysInUse.has(f.nameKey));
    const sectionName = cleanName(name);
    const writes: Prisma.PrismaPromise<unknown>[] = [];
    if (sectionName !== current.name) {
      writes.push(db.section.update({ where: { id: current.id }, data: { name: sectionName, nameKey: nameKeyOf(name) } }));
    }
    if (removed.length > 0) writes.push(db.sectionField.deleteMany({ where: { id: { in: removed } } }));
    if (swap) {
      for (const f of changed) writes.push(db.sectionField.update({ where: { id: f.id }, data: { nameKey: `~${f.id}` } }));
    }
    for (const f of changed) {
      writes.push(db.sectionField.update({ where: { id: f.id }, data: { name: f.name, nameKey: f.nameKey, position: f.position } }));
    }
    const created = wanted.filter((f) => !f.id);
    if (created.length > 0) {
      writes.push(
        db.sectionField.createMany({
          data: created.map((f) => ({ sectionId: current.id, name: f.name, nameKey: f.nameKey, position: f.position })),
        }),
      );
    }
    try {
      if (writes.length > 0) await db.$transaction(writes);
      const section = await db.section.findUniqueOrThrow({ where: { id: current.id }, include: withFields });
      return { section: publicSection(section) };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return reply.code(409).send({ message: 'Ya tenés otra sección con ese nombre.', field: 'name' });
      }
      throw err;
    }
  });

  // Eliminar una sección: sus productos quedan en la lista, en "Sin sección", y pierden los
  // valores de los campos de esa sección (igual que al cambiar de sección). Lo tomado sigue tomado.
  app.delete<{ Params: { id: string } }>('/sections/:id', async (req, reply) => {
    const { count } = await db.section.deleteMany({ where: { id: req.params.id, userId: me(req).id } });
    if (count === 0) return reply.code(404).send({ message: 'Esa sección ya no existe.' });
    return reply.code(204).send();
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
    const section = await ownSection(userId, data.sectionId, reply);
    if (section === undefined) return reply;
    const sectionId = section?.id ?? null;
    const allowed = section?.fields ?? [];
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
        fields: { create: fieldValuesFor(allowed, data.fields) },
      },
      include: withClaim,
    });
    return reply.code(201).send({ item: publicItem(item) });
  });

  // Editar: link, nombre, precio, sección y nota. Si cambia el link, la tienda y la imagen se vuelven
  // a leer desde la página, y el precio también si la página lo trae; si no, queda el que se escribió.
  app.patch<{ Params: { id: string } }>('/items/:id', async (req, reply) => {
    const parsed = itemSchema
      .pick({ url: true, title: true, price: true, currency: true, note: true, sectionId: true, fields: true })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send(firstIssue(parsed.error));
    const userId = me(req).id;
    const data = parsed.data;
    const [current, section] = await Promise.all([
      db.item.findFirst({ where: { id: req.params.id, userId } }),
      ownSection(userId, data.sectionId, reply),
    ]);
    if (section === undefined) return reply;
    if (!current) return reply.code(404).send({ message: 'Ese producto ya no está en tu lista.' });
    const sectionId = section?.id ?? null;

    const url = parseProductUrl(data.url)!;
    const update: Prisma.ItemUpdateInput = {
      title: data.title,
      note: data.note ?? null,
      section: sectionId ? { connect: { id: sectionId } } : { disconnect: true },
    };
    if (data.price !== undefined) update.price = data.price;
    if (data.currency !== undefined) update.currency = data.currency;
    if (url.toString() !== current.url) {
      const metadata = await fetchMetadata(url);
      Object.assign(update, {
        url: url.toString(),
        store: metadata.store,
        ...(metadata.price !== undefined && { price: metadata.price, currency: metadata.currency ?? 'ARS' }),
        imageUrl: metadata.imageUrl ?? null,
      });
    }
    // Valores de campos: se reemplazan; si cambió de sección, quedan solo los de la sección nueva.
    const allowed = section?.fields ?? [];
    const [, , item] = await db.$transaction([
      db.itemFieldValue.deleteMany({
        where:
          data.fields === undefined
            ? { itemId: current.id, fieldId: { notIn: allowed.map((f) => f.id) } }
            : { itemId: current.id },
      }),
      db.itemFieldValue.createMany({
        data: data.fields === undefined ? [] : fieldValuesFor(allowed, data.fields).map((v) => ({ ...v, itemId: current.id })),
      }),
      db.item.update({ where: { id: current.id }, data: update, include: withClaim }),
    ]);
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
      // El nombre de la tienda se propone; lo cambia la persona si quiere.
      return { item: publicItem(item), title: metadata.title };
    },
  );

  app.delete<{ Params: { id: string } }>('/items/:id', async (req, reply) => {
    const { count } = await db.item.deleteMany({ where: { id: req.params.id, userId: me(req).id } });
    if (count === 0) return reply.code(404).send({ message: 'Ese producto ya no está en tu lista.' });
    return reply.code(204).send();
  });
}
