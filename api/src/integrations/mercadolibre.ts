import type { PrismaClient } from '@prisma/client';
import type { Env } from '../env.js';
import { pkceChallenge } from '../auth/google.js';
import type { ProductMetadata } from '../list/metadata.js';
import { open, seal } from './secretBox.js';

// Integración con la API oficial de Mercado Libre para leer nombre, precio e imagen de sus links.
// Mercado Libre no deja leer sus páginas desde un servidor (manda a verificación de cuenta) y su API
// pide token. No hay token "de app": la dueña de la app la autoriza una vez con su cuenta
// (authorization_code + PKCE) y después el servidor renueva solo el token cada 6 horas.
// Docs: https://developers.mercadolibre.com.ar/es_ar/autenticacion-y-autorizacion

export const ML_PROVIDER = 'mercadolibre';
const AUTH_URL = 'https://auth.mercadolibre.com.ar/authorization';
const API = 'https://api.mercadolibre.com';
const STORE = 'mercadolibre.com.ar';
// Se renueva un poco antes de que venza, para no usar un token que expira en medio del pedido.
const REFRESH_MARGIN_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 6000;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export function mercadoLibreConfigured(env: Env): boolean {
  return Boolean(env.ML_CLIENT_ID && env.ML_CLIENT_SECRET);
}

export function isMercadoLibreUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return host === STORE || host.endsWith(`.${STORE}`);
}

// Códigos que aparecen en los links:
// - catálogo: mercadolibre.com.ar/<slug>/p/MLA66006500
// - publicación: articulo.mercadolibre.com.ar/MLA-1414372637-<slug>, o ?item_id= / ?wid= en links de catálogo
export function mercadoLibreIds(url: URL): { productId?: string; itemId?: string } {
  const ids: { productId?: string; itemId?: string } = {};
  const product = url.pathname.match(/\/p\/(MLA\d+)/i);
  if (product) ids.productId = product[1]!.toUpperCase();
  for (const key of ['item_id', 'wid']) {
    const value = url.searchParams.get(key)?.match(/^(MLA)-?(\d+)$/i);
    if (value) {
      ids.itemId = `MLA${value[2]}`;
      break;
    }
  }
  if (!ids.itemId && !ids.productId) {
    const item = url.pathname.match(/\/(MLA)-?(\d{6,})/i);
    if (item) ids.itemId = `MLA${item[2]}`;
  }
  return ids;
}

export function mlAuthorizeUrl(params: { clientId: string; redirectUri: string; state: string; verifier: string }) {
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    state: params.state,
    code_challenge: pkceChallenge(params.verifier),
    code_challenge_method: 'S256',
  }).toString();
  return url.toString();
}

function httpsImage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value.replace(/^http:/, 'https:'));
    return url.protocol === 'https:' ? url.toString().slice(0, 2000) : undefined;
  } catch {
    return undefined;
  }
}

function price(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

type Json = Record<string, unknown>;
const pictures = (data: Json) => (Array.isArray(data.pictures) ? (data.pictures as Json[]) : []);

// Respuesta de GET /items/{id}: title, price, currency_id, pictures[].secure_url, thumbnail.
export function metadataFromItem(data: Json): ProductMetadata {
  return {
    title: typeof data.title === 'string' ? data.title.trim().slice(0, 200) : undefined,
    store: STORE,
    price: price(data.price),
    currency: typeof data.currency_id === 'string' ? data.currency_id : undefined,
    imageUrl: httpsImage(pictures(data)[0]?.secure_url ?? pictures(data)[0]?.url ?? data.thumbnail),
  };
}

// Respuesta de GET /products/{id} (catálogo): name, pictures[].url, buy_box_winner.price/currency_id.
export function metadataFromProduct(data: Json): ProductMetadata {
  const winner = (data.buy_box_winner ?? {}) as Json;
  return {
    title: typeof data.name === 'string' ? data.name.trim().slice(0, 200) : undefined,
    store: STORE,
    price: price(winner.price),
    currency: typeof winner.currency_id === 'string' ? winner.currency_id : undefined,
    imageUrl: httpsImage(pictures(data)[0]?.secure_url ?? pictures(data)[0]?.url),
  };
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export class MercadoLibre {
  private refreshing: Promise<string | null> | null = null;

  constructor(
    private readonly db: PrismaClient,
    private readonly env: Env,
    private readonly fetchImpl: FetchLike = fetch,
  ) {}

  get redirectUri(): string {
    return `${this.env.APP_URL}/api/ml/callback`;
  }

  authorizeUrl(state: string, verifier: string): string {
    return mlAuthorizeUrl({ clientId: this.env.ML_CLIENT_ID!, redirectUri: this.redirectUri, state, verifier });
  }

  private async tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
    const res = await this.fetchImpl(`${API}/oauth/token`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.env.ML_CLIENT_ID!,
        client_secret: this.env.ML_CLIENT_SECRET!,
        ...body,
      }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<TokenResponse> & { error?: string };
    if (!res.ok || !data.access_token || !data.refresh_token || !data.expires_in) {
      throw new Error(`Mercado Libre rechazó el token: ${data.error ?? res.status}`);
    }
    return data as TokenResponse;
  }

  private async save(token: TokenResponse) {
    const secret = this.env.SESSION_SECRET;
    const data = {
      accessToken: seal(token.access_token, secret),
      refreshToken: seal(token.refresh_token, secret),
      expiresAt: new Date(Date.now() + token.expires_in * 1000),
    };
    await this.db.integrationToken.upsert({
      where: { provider: ML_PROVIDER },
      create: { provider: ML_PROVIDER, ...data },
      update: data,
    });
    return token.access_token;
  }

  async connect(code: string, verifier: string): Promise<void> {
    await this.save(
      await this.tokenRequest({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri,
        code_verifier: verifier,
      }),
    );
  }

  async disconnect(): Promise<void> {
    await this.db.integrationToken.deleteMany({ where: { provider: ML_PROVIDER } });
  }

  async status(): Promise<{ connected: boolean; expiresAt: Date | null }> {
    const row = await this.db.integrationToken.findUnique({ where: { provider: ML_PROVIDER } });
    return { connected: Boolean(row), expiresAt: row?.expiresAt ?? null };
  }

  // El refresh token de Mercado Libre se puede usar una sola vez: dos renovaciones en paralelo
  // invalidarían la conexión. Por eso hay una sola renovación en curso por proceso.
  private refresh(): Promise<string | null> {
    this.refreshing ??= (async () => {
      try {
        const row = await this.db.integrationToken.findUnique({ where: { provider: ML_PROVIDER } });
        if (!row) return null;
        const token = await this.tokenRequest({
          grant_type: 'refresh_token',
          refresh_token: open(row.refreshToken, this.env.SESSION_SECRET),
        });
        return await this.save(token);
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  async accessToken(): Promise<string | null> {
    if (this.refreshing) return this.refreshing;
    const row = await this.db.integrationToken.findUnique({ where: { provider: ML_PROVIDER } });
    if (!row) return null;
    if (row.expiresAt.getTime() - Date.now() > REFRESH_MARGIN_MS) {
      return open(row.accessToken, this.env.SESSION_SECRET);
    }
    return this.refresh();
  }

  private async get(path: string): Promise<Json | null> {
    let token = await this.accessToken();
    if (!token) return null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await this.fetchImpl(`${API}${path}`, {
        headers: { accept: 'application/json', authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      // Token revocado o vencido antes de tiempo: se renueva una vez y se reintenta.
      if (res.status === 401 && attempt === 0) {
        token = await this.refresh();
        if (!token) return null;
        continue;
      }
      return res.ok ? ((await res.json()) as Json) : null;
    }
    return null;
  }

  // Devuelve null si no está conectada, el link no tiene código o la API no responde:
  // en ese caso se sigue con la lectura común de la página (y la carga a mano).
  async lookup(url: URL): Promise<ProductMetadata | null> {
    const { productId, itemId } = mercadoLibreIds(url);
    try {
      if (itemId) {
        const item = await this.get(`/items/${itemId}`);
        if (item) return metadataFromItem(item);
      }
      if (productId) {
        const product = await this.get(`/products/${productId}`);
        if (!product) return null;
        const metadata = metadataFromProduct(product);
        if (metadata.price === undefined) {
          // Sin "ganador" en el catálogo: precio de la primera publicación del producto.
          const offers = await this.get(`/products/${productId}/items?limit=1`);
          const first = Array.isArray(offers?.results) ? (offers.results[0] as Json | undefined) : undefined;
          if (first) {
            metadata.price = price(first.price);
            metadata.currency = typeof first.currency_id === 'string' ? first.currency_id : undefined;
          }
        }
        return metadata;
      }
    } catch {
      return null;
    }
    return null;
  }
}
