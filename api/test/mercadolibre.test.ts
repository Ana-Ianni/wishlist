import { describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { loadEnv } from '../src/env.js';
import {
  MercadoLibre,
  isMercadoLibreUrl,
  mercadoLibreIds,
  metadataFromItem,
  metadataFromProduct,
  mlAuthorizeUrl,
  type FetchLike,
} from '../src/integrations/mercadolibre.js';
import { open, seal } from '../src/integrations/secretBox.js';
import { fetchMetadata } from '../src/list/metadata.js';

const env = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://x@localhost/x',
  SESSION_SECRET: 'x'.repeat(32),
  ML_CLIENT_ID: 'app-id',
  ML_CLIENT_SECRET: 'app-secret',
});

describe('links de Mercado Libre', () => {
  it('reconoce los dominios de Mercado Libre Argentina y nada más', () => {
    expect(isMercadoLibreUrl(new URL('https://www.mercadolibre.com.ar/x/p/MLA1'))).toBe(true);
    expect(isMercadoLibreUrl(new URL('https://articulo.mercadolibre.com.ar/MLA-1'))).toBe(true);
    expect(isMercadoLibreUrl(new URL('https://mercadolibre.com.ar.evil.com/'))).toBe(false);
    expect(isMercadoLibreUrl(new URL('https://notmercadolibre.com.ar/'))).toBe(false);
  });

  it('saca el código de catálogo y el de publicación', () => {
    expect(
      mercadoLibreIds(new URL('https://www.mercadolibre.com.ar/audifonos-jbl/p/MLA66006500#reco_item_pos=0')),
    ).toEqual({ productId: 'MLA66006500' });
    expect(mercadoLibreIds(new URL('https://www.mercadolibre.com.ar/x/p/MLA66006500?item_id=MLA1414372637'))).toEqual({
      productId: 'MLA66006500',
      itemId: 'MLA1414372637',
    });
    expect(mercadoLibreIds(new URL('https://articulo.mercadolibre.com.ar/MLA-1414372637-remera-_JM'))).toEqual({
      itemId: 'MLA1414372637',
    });
    expect(mercadoLibreIds(new URL('https://www.mercadolibre.com.ar/'))).toEqual({});
  });

  it('arma la URL de autorización con PKCE S256 y state', () => {
    const url = new URL(mlAuthorizeUrl({ clientId: 'app-id', redirectUri: 'https://x/api/ml/callback', state: 's', verifier: 'v' }));
    expect(url.origin + url.pathname).toBe('https://auth.mercadolibre.com.ar/authorization');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('state')).toBe('s');
    expect(url.searchParams.get('code_challenge')).not.toBe('v');
  });

  it('traduce publicaciones y productos de catálogo', () => {
    expect(
      metadataFromItem({
        title: 'Remera básica',
        price: 24900,
        currency_id: 'ARS',
        pictures: [{ secure_url: 'https://http2.mlstatic.com/a.jpg' }],
      }),
    ).toEqual({ title: 'Remera básica', store: 'mercadolibre.com.ar', price: 24900, currency: 'ARS', imageUrl: 'https://http2.mlstatic.com/a.jpg' });
    expect(
      metadataFromProduct({
        name: 'Auriculares JBL',
        pictures: [{ url: 'http://http2.mlstatic.com/b.jpg' }],
        buy_box_winner: { price: 59999, currency_id: 'ARS' },
      }),
    ).toMatchObject({ title: 'Auriculares JBL', price: 59999, imageUrl: 'https://http2.mlstatic.com/b.jpg' });
  });
});

describe('secretBox', () => {
  it('cifra y descifra; con otra clave falla', () => {
    const sealed = seal('APP_USR-123', 'clave-uno');
    expect(sealed).not.toContain('APP_USR');
    expect(open(sealed, 'clave-uno')).toBe('APP_USR-123');
    expect(() => open(sealed, 'clave-dos')).toThrow();
  });
});

// Base en memoria con lo único que usa la integración.
function memoryDb() {
  let row: { provider: string; accessToken: string; refreshToken: string; expiresAt: Date } | null = null;
  const db = {
    integrationToken: {
      findUnique: async () => row,
      upsert: async ({ create, update }: { create: typeof row; update: Partial<NonNullable<typeof row>> }) =>
        (row = row ? { ...row, ...update } : create),
      deleteMany: async () => {
        row = null;
        return { count: 1 };
      },
    },
  };
  return { db: db as unknown as PrismaClient, current: () => row };
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

// API de Mercado Libre simulada: cada refresh token sirve una sola vez, como la real.
function fakeApi() {
  const calls: string[] = [];
  let validRefresh = 'refresh-1';
  let n = 1;
  let validAccess = 'access-1';
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push(input);
    if (input.endsWith('/oauth/token')) {
      const body = new URLSearchParams(String(init?.body));
      if (body.get('grant_type') === 'authorization_code') {
        return json(200, { access_token: validAccess, refresh_token: validRefresh, expires_in: 21600 });
      }
      if (body.get('refresh_token') !== validRefresh) return json(400, { error: 'invalid_grant' });
      n += 1;
      validRefresh = `refresh-${n}`;
      validAccess = `access-${n}`;
      return json(200, { access_token: validAccess, refresh_token: validRefresh, expires_in: 21600 });
    }
    const auth = new Headers(init?.headers).get('authorization');
    if (auth !== `Bearer ${validAccess}`) return json(401, { message: 'invalid_token' });
    if (input.includes('/products/MLA66006500/items')) return json(200, { results: [{ price: 61000, currency_id: 'ARS' }] });
    if (input.includes('/products/MLA66006500')) {
      return json(200, { name: 'Auriculares JBL Soundgear Clips', pictures: [{ url: 'https://http2.mlstatic.com/c.jpg' }] });
    }
    return json(404, {});
  };
  return {
    fetchImpl,
    calls,
    revokeAccess: () => {
      validAccess = 'otro';
    },
  };
}

const link = new URL('https://www.mercadolibre.com.ar/audifonos/p/MLA66006500');

describe('MercadoLibre', () => {
  it('sin conectar no consulta nada y la lectura sigue por la página', async () => {
    const { db } = memoryDb();
    const api = fakeApi();
    expect(await new MercadoLibre(db, env, api.fetchImpl).lookup(link)).toBeNull();
    expect(api.calls).toEqual([]);
  });

  it('conecta, guarda los tokens cifrados y lee el producto de catálogo', async () => {
    const mem = memoryDb();
    const api = fakeApi();
    const ml = new MercadoLibre(mem.db, env, api.fetchImpl);
    await ml.connect('code', 'verifier');
    expect(mem.current()?.accessToken).not.toContain('access-1');
    // Sin buy_box_winner: el precio sale de la primera publicación.
    expect(await ml.lookup(link)).toEqual({
      title: 'Auriculares JBL Soundgear Clips',
      store: 'mercadolibre.com.ar',
      price: 61000,
      currency: 'ARS',
      imageUrl: 'https://http2.mlstatic.com/c.jpg',
    });
  });

  it('renueva el token vencido una sola vez aunque lleguen dos pedidos juntos', async () => {
    const mem = memoryDb();
    const api = fakeApi();
    const ml = new MercadoLibre(mem.db, env, api.fetchImpl);
    await ml.connect('code', 'verifier');
    mem.current()!.expiresAt = new Date(Date.now() - 1000);
    const [a, b] = await Promise.all([ml.lookup(link), ml.lookup(link)]);
    expect(a?.title).toBe('Auriculares JBL Soundgear Clips');
    expect(b?.title).toBe('Auriculares JBL Soundgear Clips');
    const refreshes = api.calls.filter((c) => c.endsWith('/oauth/token')).length - 1;
    expect(refreshes).toBe(1);
  });

  it('si el token fue revocado antes de vencer, lo renueva y reintenta', async () => {
    const mem = memoryDb();
    const api = fakeApi();
    const ml = new MercadoLibre(mem.db, env, api.fetchImpl);
    await ml.connect('code', 'verifier');
    api.revokeAccess();
    expect((await ml.lookup(link))?.price).toBe(61000);
  });

  it('fetchMetadata usa la API para los links de Mercado Libre', async () => {
    const mem = memoryDb();
    const api = fakeApi();
    const ml = new MercadoLibre(mem.db, env, api.fetchImpl);
    await ml.connect('code', 'verifier');
    const source = { handles: isMercadoLibreUrl, lookup: (url: URL) => ml.lookup(url) };
    expect((await fetchMetadata(link, [source])).title).toBe('Auriculares JBL Soundgear Clips');
  });
});
