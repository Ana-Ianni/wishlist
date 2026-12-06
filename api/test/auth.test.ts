import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { buildApp } from '../src/app.js';
import { loadEnv } from '../src/env.js';
import { hashPassword, verifyPassword } from '../src/auth/password.js';
import { handleSchema, passwordSchema, safeNext } from '../src/auth/validation.js';
import { authorizeUrl, pkceChallenge } from '../src/auth/google.js';

const env = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://x@localhost/x',
  SESSION_SECRET: 'x'.repeat(32),
});

// Estas pruebas no tocan la base: fallan antes de llegar a ella.
const noDb = new Proxy({}, {
  get(_, prop) {
    if (prop === 'user' || prop === 'session') throw new Error('la base no debería usarse en esta prueba');
    return undefined;
  },
}) as PrismaClient;

describe('password', () => {
  it('verifica la contraseña correcta y rechaza otra', async () => {
    const stored = await hashPassword('regalo-sorpresa');
    expect(stored.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('regalo-sorpresa', stored)).toBe(true);
    expect(await verifyPassword('otra-cosa', stored)).toBe(false);
  });
});

describe('handle', () => {
  it('normaliza @ y mayúsculas', () => {
    expect(handleSchema.parse('@Sofi_22')).toBe('sofi_22');
  });
  it('rechaza espacios y largos fuera de rango', () => {
    expect(handleSchema.safeParse('so').success).toBe(false);
    expect(handleSchema.safeParse('sofi perez').success).toBe(false);
  });
});

describe('safeNext', () => {
  it('solo acepta rutas propias', () => {
    expect(safeNext('/amigos')).toBe('/amigos');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext(undefined)).toBe('/');
  });
});

describe('google', () => {
  it('arma la URL con PKCE S256', () => {
    const url = new URL(
      authorizeUrl({ clientId: 'cid', redirectUri: 'http://localhost:5173/cb', state: 's', nonce: 'n', verifier: 'v' }),
    );
    expect(url.searchParams.get('code_challenge')).toBe(pkceChallenge('v'));
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
  });
});

describe('rutas', () => {
  it('health responde', async () => {
    const app = await buildApp({ env, db: noDb });
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.json()).toEqual({ ok: true });
  });

  it('/me sin sesión devuelve 401', async () => {
    const app = await buildApp({ env, db: noDb });
    const res = await app.inject({ method: 'GET', url: '/api/auth/me' });
    expect(res.statusCode).toBe(401);
  });

  it('registro con datos inválidos devuelve el campo con error', async () => {
    const app = await buildApp({ env, db: noDb });
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'ana@ejemplo.com', password: 'corta', handle: 'ana' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ message: 'La contraseña tiene que tener al menos 8 caracteres.', field: 'password' });
  });

  it.skipIf(!existsSync(new URL('../../web/dist/index.html', import.meta.url)))(
    'en producción sirve la web y deja 404 en JSON para la API',
    async () => {
      const app = await buildApp({ env: { ...env, NODE_ENV: 'production' }, db: noDb });
      const page = await app.inject({ method: 'GET', url: '/amigos' });
      expect(page.statusCode).toBe(200);
      expect(page.headers['content-type']).toContain('text/html');
      const api = await app.inject({ method: 'GET', url: '/api/no-existe' });
      expect(api.statusCode).toBe(404);
      expect(api.json()).toEqual({ message: 'No encontramos lo que buscás.' });
    },
  );

  it('Google sin configurar devuelve 503', async () => {
    const app = await buildApp({ env, db: noDb });
    const res = await app.inject({ method: 'GET', url: '/api/auth/google/start' });
    expect(res.statusCode).toBe(503);
  });
});

describe('passwordSchema', () => {
  it('pide 8 caracteres, un número y un símbolo', () => {
    expect(passwordSchema.safeParse('regalo!1').success).toBe(true);
    expect(passwordSchema.safeParse('regalo1').success).toBe(false);
    expect(passwordSchema.safeParse('regalosorpresa!').success).toBe(false);
    expect(passwordSchema.safeParse('regalosorpresa1').success).toBe(false);
  });
});
