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
  - `ADMIN_EMAILS` = tu email (ve "Administración" en Perfil)
  - `ML_CLIENT_ID`, `ML_CLIENT_SECRET` (opcionales, ver Mercado Libre)

Cada push a `main` se publica solo.

## Ingreso con Google

1. En Google Cloud Console creá credenciales OAuth de tipo "Aplicación web".
2. URIs de redirección autorizadas:
   - `http://localhost:5173/api/auth/google/callback`
   - `https://<tu-servicio>.onrender.com/api/auth/google/callback`
3. Copiá el client ID y el secret en `api/.env` y en las variables de Render.
4. Poné el logo oficial en `web/public/brand/google-g.svg` (ver el README de esa carpeta).

Sin credenciales, el botón de Google devuelve "no está configurado" y el ingreso con email funciona igual.

## Mercado Libre

Mercado Libre no deja leer sus páginas desde un servidor (redirige a una verificación de cuenta), así que
sus links usan la API oficial. Sin configurarla, se cargan a mano como cualquier tienda que bloquea.

1. Pedí acceso con el [formulario de solicitud](https://forms.gle/2Q39SStHLJNQLjuK9) (la aprobación puede tardar hasta 10 días).
2. Cuando te aprueben, creá la app en el [DevCenter](https://developers.mercadolibre.com.ar/devcenter/) con estas URIs de redirección:
   - `http://localhost:5173/api/ml/callback`
   - `https://<tu-servicio>.onrender.com/api/ml/callback`
3. Copiá el App ID y el Secret Key como `ML_CLIENT_ID` y `ML_CLIENT_SECRET`, y tu email en `ADMIN_EMAILS`,
   en `api/.env` y en Render.
4. Entrá a la app con ese email, andá a **Perfil → Administración → Conectar Mercado Libre** y autorizá con tu
   cuenta. Se hace una vez por base de datos (local y Render por separado).

El token dura 6 horas y se renueva solo; se guarda cifrado en la tabla `integration_tokens`. Si cambiás
`SESSION_SECRET`, hay que volver a conectar.

## Comandos

- `npm test`: pruebas de la API (no necesitan base).
- `npm run typecheck`, `npm run build`.
