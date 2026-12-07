import http from 'node:http';
import https from 'node:https';
import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import { BlockList, isIP } from 'node:net';
import zlib from 'node:zlib';
import type { Readable } from 'node:stream';

// Lee nombre, tienda, precio e imagen de la página de un producto (JSON-LD y OpenGraph).
// La URL la escribe cualquier usuario, así que el pedido se blinda contra SSRF:
// solo http/https en puertos 80/443, cada IP resuelta se valida antes de conectar
// (también en cada redirección), con tiempo y tamaño máximos.

export interface ProductMetadata {
  title?: string;
  store: string;
  price?: number;
  currency?: string;
  imageUrl?: string;
  // Nombre armado desde el link ("remera-basica-algodon" → "Remera basica algodon"), solo para
  // proponer en la carga a mano cuando la tienda no deja leer la página. Nunca cuenta como dato encontrado.
  suggestedTitle?: string;
}

const TIMEOUT_MS = 6000;
const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 3;

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv4');
}
for (const [net, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv6');
}

export function isPublicAddress(address: string): boolean {
  // IPv4 escrita como IPv6 (::ffff:127.0.0.1): se valida la IPv4 de adentro.
  // No va como subred en la BlockList porque Node la compara también contra toda IPv4.
  const mapped = address.match(/^::ffff:(d+.d+.d+.d+)$/i);
  if (mapped) return isPublicAddress(mapped[1]!);
  if (/^::ffff:/i.test(address)) return false;
  const family = isIP(address);
  if (family === 0) return false;
  return !blocked.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

// Páginas a las que las tiendas mandan a los bots (verificación, captcha, login).
// No se intentan esquivar: si la tienda redirige ahí, el producto se carga a mano.
const BOT_WALL = /account-verification|captcha|challenge|\/login|\/signin|\/security|\/blocked/i;

export function titleFromSlug(url: URL): string | undefined {
  const words = url.pathname
    .split('/')
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    })
    .filter((part) => part.includes('-') && /[a-z]/i.test(part))
    .sort((a, b) => b.length - a.length)[0]
    ?.replace(/\.[a-z]{2,5}$/i, '')
    .split(/[-_]+/)
    // Sin códigos de producto (MLA66006500, 12345).
    .filter((word) => word && !/\d/.test(word));
  if (!words || words.length < 2) return undefined;
  const text = words.join(' ').toLocaleLowerCase('es-AR').slice(0, 200);
  return text.charAt(0).toLocaleUpperCase('es-AR') + text.slice(1);
}

export function storeFromUrl(url: URL): string {
  return url.hostname.replace(/^www\./, '');
}

export function parseProductUrl(raw: string): URL | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    if (url.port && url.port !== '80' && url.port !== '443') return null;
    // El #... no llega a la tienda: suele ser rastreo de recomendaciones (#reco_item_pos=…).
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

// lookup que se niega a devolver direcciones privadas: valida justo antes de conectar.
function safeLookup(
  hostname: string,
  options: object,
  callback: (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void,
) {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, []);
    const list = addresses as LookupAddress[];
    if (list.length === 0 || !list.every((a) => isPublicAddress(a.address))) {
      return callback(Object.assign(new Error('Dirección no permitida'), { code: 'EBLOCKED' }), []);
    }
    if ((options as { all?: boolean }).all) return callback(null, list);
    return callback(null, list[0]!.address, list[0]!.family);
  });
}

function get(url: URL, redirects = 0): Promise<{ url: URL; html: string }> {
  return new Promise((resolve, reject) => {
    if (isIP(url.hostname.replace(/^\[|\]$/g, '')) && !isPublicAddress(url.hostname.replace(/^\[|\]$/g, ''))) {
      return reject(new Error('Dirección no permitida'));
    }
    const client = url.protocol === 'https:' ? https : http;
    const req = client.get(
      url,
      {
        lookup: safeLookup as never,
        timeout: TIMEOUT_MS,
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; WishlistBot/1.0)',
          accept: 'text/html,application/xhtml+xml',
          'accept-language': 'es-AR,es;q=0.9',
          // Varias tiendas (VTEX, por ejemplo) comprimen igual aunque se pida sin comprimir.
          'accept-encoding': 'gzip, deflate, br',
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          if (redirects >= MAX_REDIRECTS) return reject(new Error('Demasiadas redirecciones'));
          const next = parseProductUrl(new URL(res.headers.location, url).toString());
          if (next && BOT_WALL.test(next.pathname)) return reject(new Error('La tienda pide verificación'));
          if (!next) return reject(new Error('Redirección no permitida'));
          return resolve(get(next, redirects + 1));
        }
        if (status < 200 || status >= 300) {
          res.resume();
          return reject(new Error(`HTTP ${status}`));
        }
        const encoding = String(res.headers['content-encoding'] ?? '').trim().toLowerCase();
        const decoder: Readable | null =
          encoding === 'gzip' || encoding === 'x-gzip'
            ? zlib.createGunzip()
            : encoding === 'deflate'
              ? zlib.createInflate()
              : encoding === 'br'
                ? zlib.createBrotliDecompress()
                : null;
        const body: Readable = decoder ? res.pipe(decoder as zlib.Gunzip) : res;
        const chunks: Buffer[] = [];
        let size = 0;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve({ url, html: Buffer.concat(chunks).toString('utf8') });
        };
        body.on('data', (chunk: Buffer) => {
          if (done) return;
          // El límite cuenta lo descomprimido: una página chica comprimida no puede inflarse sin fin.
          size += chunk.length;
          if (size > MAX_BYTES) {
            // Alcanza con el principio de la página: ahí están los metadatos.
            finish();
            res.destroy();
            decoder?.destroy();
            return;
          }
          chunks.push(chunk);
        });
        body.on('end', finish);
        body.on('error', (err) => (done ? undefined : reject(err)));
        res.on('error', (err) => (done ? undefined : reject(err)));
      },
    );
    req.on('timeout', () => req.destroy(new Error('Tiempo agotado')));
    req.on('error', reject);
  });
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function clean(text: unknown, max: number): string | undefined {
  if (typeof text !== 'string') return undefined;
  const value = decodeEntities(text).replace(/\s+/g, ' ').trim();
  return value ? value.slice(0, max) : undefined;
}

export function toPrice(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : undefined;
  if (typeof value !== 'string') return undefined;
  // "24900", "24900.00", "24.900,50" o "24,900.50".
  let text = value.replace(/[^\d.,]/g, '');
  if (!text) return undefined;
  const lastDot = text.lastIndexOf('.');
  const lastComma = text.lastIndexOf(',');
  if (lastComma > lastDot) text = text.replace(/\./g, '').replace(',', '.');
  else if (lastDot > -1 && lastComma > -1) text = text.replace(/,/g, '');
  // Solo puntos y tres dígitos al final: separador de miles ("24.900" son 24900 pesos).
  else if (lastDot > -1 && text.length - lastDot - 1 === 3) text = text.replace(/\./g, '');
  const price = Number(text);
  return Number.isFinite(price) && price >= 0 && price < 1e10 ? price : undefined;
}

function metaTags(html: string): Map<string, string> {
  const tags = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = new Map<string, string>();
    for (const [, name, , dq, sq] of tag.matchAll(/([a-zA-Z:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
      attrs.set(name!.toLowerCase(), dq ?? sq ?? '');
    }
    const key = (attrs.get('property') ?? attrs.get('name') ?? attrs.get('itemprop'))?.toLowerCase();
    const content = attrs.get('content');
    if (key && content !== undefined && !tags.has(key)) tags.set(key, content);
  }
  return tags;
}

type Json = Record<string, unknown>;

interface Candidate {
  product: Json;
  // Viene de mainEntity de la página: es el producto principal, no una recomendación.
  main: boolean;
}

const isProduct = (obj: Json) => {
  const type = obj['@type'];
  return type === 'Product' || (Array.isArray(type) && type.includes('Product'));
};

function collectProducts(node: unknown, main: boolean, out: Candidate[]) {
  if (Array.isArray(node)) {
    for (const child of node) collectProducts(child, main, out);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const obj = node as Json;
  if (isProduct(obj)) out.push({ product: obj, main });
  collectProducts(obj['@graph'], main, out);
  collectProducts(obj.mainEntity, true, out);
}

// "https://x.com/a/b/?q#h" → "x.com/a/b": para comparar links de producto.
function pageKey(value: unknown, base: URL): string | undefined {
  if (typeof value !== 'string' || !value) return undefined;
  try {
    const url = new URL(decodeEntities(value), base);
    return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch {
    return undefined;
  }
}

// Links con los que el producto dice a qué página pertenece.
function productPages(product: Json, base: URL): string[] {
  const owner = product.mainEntityOfPage;
  const offers = Array.isArray(product.offers) ? product.offers[0] : product.offers;
  return [
    product.url,
    product['@id'],
    typeof owner === 'string' ? owner : (owner as Json | undefined)?.['@id'],
    (offers as Json | undefined)?.url,
  ].flatMap((v) => pageKey(v, base) ?? []);
}

// Muchas tiendas suman a la página los productos recomendados ("También te puede interesar"),
// cada uno con su JSON-LD. El producto correcto es el que apunta a esta página (o a su canonical),
// o el mainEntity de la página. Uno que apunta a otra página nunca es el de este link.
function jsonLdProduct(html: string, url: URL, canonical: string[]): Json | undefined {
  const candidates: Candidate[] = [];
  for (const [, body] of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      collectProducts(JSON.parse(body!.trim()), false, candidates);
    } catch {
      // JSON-LD roto: se sigue con OpenGraph.
    }
  }
  const here = new Set([pageKey(url.toString(), url), ...canonical.map((c) => pageKey(c, url))].filter(Boolean));
  const scored = candidates.map((c) => {
    const pages = productPages(c.product, url);
    return { ...c, matches: pages.some((p) => here.has(p)), elsewhere: pages.length > 0 && !pages.some((p) => here.has(p)) };
  });
  return (
    scored.find((c) => c.matches)?.product ??
    scored.find((c) => c.main && !c.elsewhere)?.product ??
    (scored.length === 1 && !scored[0]!.elsewhere ? scored[0]!.product : undefined)
  );
}

function firstImage(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return firstImage(value[0]);
  if (value && typeof value === 'object') return firstImage((value as Json).url);
  return undefined;
}

function absoluteHttpUrl(value: string | undefined, base: URL): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(decodeEntities(value), base);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString().slice(0, 2000) : undefined;
  } catch {
    return undefined;
  }
}

// "PANTALÓN BALOOM HIBISCO" → "Pantalón baloom hibisco". Solo si no tiene ninguna minúscula.
export function tidyTitle(title: string | undefined): string | undefined {
  if (!title || !/\p{Lu}/u.test(title) || /\p{Ll}/u.test(title)) return title;
  const lower = title.toLocaleLowerCase('es-AR');
  return lower.charAt(0).toLocaleUpperCase('es-AR') + lower.slice(1);
}

const brandKey = (text: string) =>
  text
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/(\.[a-z]{2,3})+$/, '')
    .replace(/[^a-z0-9]/g, '');

// Saca el nombre de la tienda de un título: "Amazon.com: Botas SOREL : Ropa" → "Botas SOREL",
// "Remera | Tienda" → "Remera". Si el título es solo el nombre de la tienda ("Amazon"), no sirve.
export function withoutSiteName(title: string | undefined, url: URL, site?: string): string | undefined {
  if (!title) return undefined;
  const brands = new Set([brandKey(storeFromUrl(url))]);
  if (site) brands.add(brandKey(site));
  brands.delete('');
  const isBrand = (text: string) => brands.has(brandKey(text.trim()));
  if (isBrand(title)) return undefined;
  const prefix = title.match(/^([^:|–—]{2,40}?)\s*[:|–—]\s+(.+)$/);
  if (prefix && isBrand(prefix[1]!)) {
    // Amazon agrega la categoría al final: "Amazon.com: {nombre} : {categoría}".
    const rest = prefix[2]!;
    const cut = rest.lastIndexOf(' : ');
    return cut > 0 ? rest.slice(0, cut).trim() : rest.trim();
  }
  const suffix = title.match(/^(.+?)\s+[:|–—-]\s+([^:|–—-]{2,40})$/);
  if (suffix && isBrand(suffix[2]!)) return suffix[1]!.trim();
  return title;
}

export function parseMetadata(html: string, url: URL): ProductMetadata {
  const meta = metaTags(html);
  const canonical = [
    meta.get('og:url'),
    html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i)?.[1],
    html.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["']/i)?.[1],
  ].filter((v): v is string => Boolean(v));
  const product = jsonLdProduct(html, url, canonical);
  const offersRaw = product?.offers;
  const offers = (Array.isArray(offersRaw) ? offersRaw[0] : offersRaw) as Json | undefined;

  const site = clean(meta.get('og:site_name') ?? meta.get('og:sitename'), 100);
  const title = [
    product?.name,
    meta.get('og:title'),
    meta.get('twitter:title'),
    meta.get('title'),
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1],
  ]
    .map((value) => withoutSiteName(clean(value, 300), url, site))
    .find((value) => value !== undefined)
    ?.slice(0, 200);
  const price =
    toPrice(offers?.price) ??
    toPrice(offers?.lowPrice) ??
    toPrice(meta.get('product:price:amount')) ??
    toPrice(meta.get('og:price:amount')) ??
    toPrice(meta.get('price'));
  const currency =
    clean(offers?.priceCurrency, 3) ??
    clean(meta.get('product:price:currency'), 3) ??
    clean(meta.get('og:price:currency'), 3) ??
    clean(meta.get('pricecurrency'), 3);
  const imageUrl = absoluteHttpUrl(firstImage(product?.image) ?? meta.get('og:image') ?? meta.get('twitter:image'), url);

  return {
    title: tidyTitle(title),
    store: storeFromUrl(url),
    price,
    currency: currency && /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : undefined,
    imageUrl,
  };
}

// Nunca falla: si la tienda no responde o bloquea, devuelve al menos la tienda y se carga a mano.
// Fuentes con API propia, consultadas antes que la página (hoy, Mercado Libre).
export interface MetadataSource {
  handles(url: URL): boolean;
  lookup(url: URL): Promise<ProductMetadata | null>;
}

export async function fetchMetadata(url: URL, sources: MetadataSource[] = []): Promise<ProductMetadata> {
  for (const source of sources) {
    if (!source.handles(url)) continue;
    const metadata = await source.lookup(url).catch(() => null);
    if (metadata?.title) return { ...metadata, title: tidyTitle(metadata.title) };
  }
  try {
    const page = await get(url);
    const metadata = parseMetadata(page.html, page.url);
    return metadata.title ? metadata : { ...metadata, suggestedTitle: titleFromSlug(url) };
  } catch {
    return { store: storeFromUrl(url), suggestedTitle: titleFromSlug(url) };
  }
}
