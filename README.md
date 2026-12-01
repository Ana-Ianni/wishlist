# Wishlist

Listas de deseos sociales: cada persona arma su lista con links de cualquier tienda y sus amigos marcan qué van a regalar sin que sepa quién. Producto: [docs/SPEC.md](docs/SPEC.md). Diseño: [design system](https://claude.ai/artifact/LkBDCvQ1yf8xTGvRzteQ93) (tokens en [design/tokens.json](design/tokens.json)).

## Estructura

- `api/`: Node + Fastify + Prisma (Postgres en Neon). Sesión por cookie httpOnly; ingreso con email y contraseña o con Google (OAuth con PKCE). En producción sirve también la web compilada.
- `web/`: Vite + React + TypeScript, organizado con atomic design en `src/components/{atoms,molecules,organisms,templates}` y `src/pages`. Solo las páginas llaman a la API.
- `design/tokens.json`: tokens del design system. `npm run tokens -w web` genera `web/src/styles/tokens.css` (tema oscuro por defecto, claro con `data-theme="light"`).

## Desarrollo local

La base vive en Neon: no hace falta instalar Postgres ni Docker.

1. En Neon, creá una rama `dev` y copiá su connection string.
2. `npm install`
3. Copiá `api/.env.example` como `api/.env` y completá `DATABASE_URL` (rama `dev`) y `SESSION_SECRET`.
4. `npm run db:deploy` crea las tablas.
5. `npm run dev` abre la API en `:3000` y la web en http://localhost:5173.

Para cambiar el modelo: editá `api/prisma/schema.prisma` y corré `npm run db:migrate` (crea la migración y la aplica en `dev`).

## Publicación en Render

Un solo Web Service (región Virginia, la misma que Neon):

- **Build Command:** `npm ci --include=dev && npm run build`
- **Start Command:** `npm start` (aplica las migraciones pendientes y arranca)
- **Health Check Path:** `/api/health`
- **Variables de entorno:**
  - `NODE_ENV` = `production`
  - `DATABASE_URL` = connection string de la rama principal de Neon (producción)
  - `SESSION_SECRET` = otro valor al azar, distinto del de desarrollo
  - `APP_URL` = la dirección del servicio, por ejemplo `https://wishlist.onrender.com`
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

Cada push a `main` se publica solo.

## Ingreso con Google

1. En Google Cloud Console creá credenciales OAuth de tipo "Aplicación web".
2. URIs de redirección autorizadas:
   - `http://localhost:5173/api/auth/google/callback`
   - `https://<tu-servicio>.onrender.com/api/auth/google/callback`
3. Copiá el client ID y el secret en `api/.env` y en las variables de Render.
4. Poné el logo oficial en `web/public/brand/google-g.svg` (ver el README de esa carpeta).

Sin credenciales, el botón de Google devuelve "no está configurado" y el ingreso con email funciona igual.

## Comandos

- `npm test`: pruebas de la API (no necesitan base).
- `npm run typecheck`, `npm run build`.
