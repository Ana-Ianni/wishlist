# Wishlist social — contexto para Claude Code

App web (mobile-first) de listas de deseos **sociales**: cada persona arma una lista con links a productos de cualquier tienda, los amigos la ven y pueden marcar lo que van a regalar sin que la persona sepa quién. No hay envíos ni direcciones: la lista es una referencia para regalar.

## Stack sugerido
React + TypeScript (Vite), Node.js (API), base relacional (Postgres). Mobile-first; los textos de la UI están en español rioplatense.

## Cómo trabajar
1. Leé `docs/SPEC.md` (reglas de producto, pantallas, modelo de datos, flujos).
2. Leé `docs/DESIGN.md` (tokens y componentes).
3. El prototipo clickeable de referencia está en `prototype-source/` (`Prototipo.dc.html` tiene toda la lógica de estado; el resto son pantallas estáticas). Son archivos HTML de un formato propio del editor de diseño: sirven para leer estructura, textos y comportamiento, no para ejecutarlos.
4. Empezá por el plan de `docs/SPEC.md` § Orden de implementación. Pedí confirmación antes de cambiar una regla de producto.

## Reglas que no se negocian
- No se guarda información personal sensible: sin direcciones, sin teléfonos. Los datos de perfil son opcionales.
- "Tomado" es anónimo: el dueño nunca ve quién tomó un producto.
- Tomar un producto desde un link temporal NO notifica al dueño (ver SPEC).
