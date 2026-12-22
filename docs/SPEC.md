# Especificación de producto

Estudio de mercado (competidores, riesgos, MVP): ver el documento "Estudio de mercado: wishlist social con compra para terceros" en la cuenta de la persona.

## Pantallas (prototipo)
1. **Mi lista**: secciones como pills (Todo + secciones + "+ Sección" que crea una al instante), cards agrupadas por sección, botón Agregar, ícono de compartir. Tocar una card abre Editar.
2. **Agregar producto**: pegar link → se traen nombre/tienda/precio ("Datos encontrados"; alternativa de carga manual) → Sección (dropdown + "Nueva sección") → Nota opcional (talle, color; sin datos personales). Si la tienda no publica el precio, se carga a mano con su moneda (pesos, dólares o euros); en Editar también se puede corregir.
2b. **Editar sección** (lápiz junto al título del grupo): nombre y campos propios de la sección, con "Agregar campo" y X por campo (confirmación en modal si hay productos con ese dato), y "Eliminar sección" con confirmación.
2c. **Editar producto**: link, nombre, sección, nota, Eliminar con confirmación en modal. Si el producto ya fue tomado, aviso de que cambiarlo no notifica a quien lo tomó.
3. **Link temporal** (ícono de link en Mi lista): links activos (Copiar, Ver, Editar, Anular con confirmación en modal) y, debajo, el formulario: ocasión, fecha de vencimiento elegida en calendario (mañana a 90 días), qué se comparte (casilla por sección, que marca todos sus productos, y al abrirla una casilla por producto; lo que no tiene sección va en el grupo "Sin sección"), mostrar notas sí/no. "Crear y copiar link" lo crea y lo deja en el portapapeles; el link queda arriba de todo. El botón va al final del formulario, no fijo en la pantalla. Botones de demo "Simular vencimiento" (solo prototipo).
4. **Vista pública del link**: título "@usuario compartió su lista *ocasión* con vos"; solo lectura, sin cuenta; para "Lo voy a comprar" y "Liberar" hace falta cuenta (al entrar, vuelve al link). Terminado el link, no muestra más la lista: quien tomó algo ve solo lo que tomó.
5. **Amigos**: buscar por @usuario → Solicitar; solicitudes recibidas (aceptar/rechazar); lista de amigos.
6. **Lista de un amigo**: pills de sección, "Lo voy a comprar" (reserva), "Ya lo compré" (confirma), "Liberar" (suelta la reserva propia), acceso a Datos para regalar, "Desamigarme" al pie.
7. **Confirmar compra** (bottom sheet): "Ya lo compré" (notifica anónimo) / "Solo lo reservo" (queda Tomado, sin aviso).
8. **Avisos**: "Alguien te regaló X", link por vencer (3 días antes; no se avisa si el link se creó con 3 días o menos), link terminado con regalos, solicitud aceptada.
9/10. **Mi perfil**: cumpleaños (día y mes, sin año) + datos para regalar opcionales con placeholders (talle de remera, pantalón, zapatillas, altura, colores favoritos), "Agregar dato" propio con validación (vacío o repetido), X por dato con confirmación en modal, Guardar.
12. **Amigo invisible**: ícono de dos dados arriba a la derecha en Amigos → Nuevo amigo invisible (nombre, fecha de fin, límite de precio opcional con moneda, participantes elegidos entre tus amigos; vos siempre participás; mínimo 3) → "Sortear". Card del evento en Amigos, entre la búsqueda y la lista de amigos. Detalle: nombre, fecha, límite, "Te toca regalarle a @x" con "Ver su lista", participantes; quien lo creó lo edita (nombre, fecha, límite) y lo cancela.
11. **Datos de un amigo**: cumpleaños + "Agregar al calendario" (descarga `.ics` con `RRULE:FREQ=YEARLY`) + sus datos completados.

## Reglas de negocio
- **Perfiles privados**: solo se ve la lista de alguien tras amistad mutua (solicitud + aceptación). Buscando, solo se ve el @usuario, y solo con el @usuario exacto (no se listan parecidos). Una solicitud rechazada le sigue figurando "Enviada" a quien la mandó: no se entera del rechazo ni puede insistir. Si las dos personas se mandan solicitud, quedan amigas. Al aceptar, quien la mandó recibe "@x aceptó tu solicitud". **Desamigarme**: la amistad es mutua, así que se termina para las dos (no hay seguidores de un solo lado); no se avisa, y para volver a ser amigos alguna manda otra solicitud. Las reservas que cada una tenía en la lista de la otra se liberan; lo regalado queda.
- **Estados de un ítem (desde la lista de un amigo)**: libre → *reservado* ("Lo voy a comprar"; otros lo ven "Tomado", sin saber quién) → *regalado* ("Ya lo compré"; el dueño recibe "Alguien te regaló X" y su ítem pasa a "Regalado"). "Solo lo reservo" no notifica. Lo tomado por otra persona figura "Tomado" para el resto de los amigos, reservado o regalado, sin decir quién. Si dos amigos lo toman a la vez, gana el primero. **Liberar**: quien reservó puede soltar la reserva y el ítem vuelve a libre, sin aviso; lo que ya pasó a "Ya lo compré" no se libera (el dueño ya recibió el aviso). Lo que alguien tomó desde un link temporal no se puede pasar a "Ya lo compré" desde la lista de amigos (avisaría al dueño).
- **Amigo invisible**: solo con amigos de quien lo crea (los participantes pueden no ser amigos entre sí). El sorteo es inmediato y en ronda: nadie se toca a sí mismo. Cada participante ve solo a quién le regala; nadie, ni quien lo creó, ve el resto del sorteo, y nadie sabe quién le regala. Entran directo, con el aviso "@x te sumó al amigo invisible …". Todos ven el @usuario de los participantes. Si a alguien le tocó una persona que no es su amiga, ve su lista (y puede reservar o regalar como en la de un amigo) solo hasta la fecha de fin; nunca su perfil. La fecha va de hoy a 90 días. El límite de precio filtra la lista de quien te tocó (se puede sacar el filtro): quedan afuera lo más caro, lo que no tiene precio y lo que está en otra moneda. Solo quien lo creó lo edita (nombre, fecha, límite; los participantes y el sorteo no cambian) o lo cancela; al cancelar, el resto recibe un aviso y se corta el acceso a las listas. Lo que se reservó desde el evento (amigos o no) y no pasó a "Ya lo compré" se libera al terminar o cancelarse; lo comprado queda.
- **Link temporal** (solo lectura, no requiere cuenta para ver, sí para marcar):
  - Lo que se toma figura "Tomado" para los demás. **El dueño no recibe notificación y su lista no cambia mientras el link está activo.**
  - Al **vencer o anularse** el link, la lista del dueño se actualiza (los tomados pasan a "Regalado") y recibe un único aviso resumen si hubo al menos uno.
  - Si se toman **todos** los artículos compartidos, el link termina antes: la lista se actualiza y el dueño recibe "Te regalaron todos los artículos de la lista X". Cuenta lo tomado desde ese link y lo ya regalado; lo que un amigo solo reservó o se tomó desde otro link activo no lo cierra.
  - **Qué muestra**: los productos elegidos al crearlo, con o sin sección. Lo que se agrega a la lista después no se suma solo: se edita el link.
  - **Editar**: mientras está activo se cambian ocasión, fecha, productos y notas. El link (la dirección) no cambia y lo ya tomado no se pierde. Si el dueño saca un producto que alguien tomó, no se le dice; esa persona lo sigue viendo y puede liberarlo, y se liquida al terminar. Editar nunca cierra el link, aunque lo que quede esté todo tomado (lo delataría).
  - **Liberar**: mientras el link está activo, quien tomó un producto lo puede soltar. Hace falta haber entrado con la cuenta y que lo haya tomado esa misma cuenta desde ese link. No se avisa a nadie.
  - Si el dueño abre su propio link, no ve qué está tomado desde ahí. Hasta 20 links activos por persona.
- **Secciones**: el dueño crea secciones libres (Ropa, Hogar, Hobby…); nombre repetido (sin distinguir mayúsculas) reutiliza la existente. En un link se elige una sección entera o productos sueltos. Eliminar una sección no borra sus productos: pasan a "Sin sección" y pierden los valores de los campos de esa sección; lo tomado sigue tomado.
- **Perfil**: nada obligatorio; visible solo para amigos, nunca en links temporales. El cumpleaños exporta quien lo mira (para recordar el de su amigo).
- **Notas por producto**: texto corto pensado para talle/color/modelo.
- **Campos por sección**: el dueño puede sumar a cada sección campos propios de texto corto (ej.: "Talle" en Ropa; hasta 8, sin nombres repetidos). Aparecen como opcionales al agregar o editar un producto de esa sección, además de la nota. Los valores se ven donde se ve el producto: amigos y links temporales, siempre (no dependen de "mostrar notas"). Sacar un campo borra sus valores, con aviso de cuántos productos lo tenían. Si un producto cambia de sección, pierde los valores de los campos de la anterior.

## Modelo de datos (propuesta)
- `User(id, handle unique, display_name, birthday_day, birthday_month, created_at)`
- `ProfileField(id, user_id, label, value, position)`
- `Friendship(id, requester_id, addressee_id, status[pending|accepted|rejected], created_at)`
- `Section(id, user_id, name, position)`
- `SectionField(id, section_id, name, position)` + `ItemFieldValue(item_id, field_id, value)`
- `Item(id, user_id, section_id, url, title, store, price, note, image_url, created_at)`
- `ItemClaim(id, item_id, claimer_id, via[friend|link], status[reserved|gifted], link_id nullable, created_at)` — nunca se expone `claimer_id` al dueño.
- `ShareLink(id, user_id, occasion, token, expires_at, show_notes, status[active|expired|annulled|completed], created_at)` + `ShareLinkItem(link_id, item_id)`
- `Notification(id, user_id, type, payload, read_at, created_at)`
- `GiftExchange(id, creator_id, name, ends_on date, price_limit nullable, currency, status[active|cancelled], created_at)` + `ExchangeParticipant(exchange_id, user_id, recipient_id)` — `recipient_id` solo se le muestra a ese `user_id`.
Regla de vista: para el dueño, un `ItemClaim` `via=link` no se refleja hasta que el link pase a expired/annulled/completed; ahí se "liquida" a gifted.

## Pendiente / ideas
- Pill "en stock / sin stock" por producto (JSON-LD y API de Mercado Libre; estados En stock / Sin stock / No verificado + hora de revisión).
- Lectura de datos desde el link (JSON-LD/OpenGraph) y caché.
- Cumpleaños del perfil: usar el calendario propio (`DateField`, el del link temporal y el amigo invisible), adaptado a día y mes sin año.
- Monetización y riesgos: ver estudio de mercado.

## Orden de implementación sugerido
1. Proyecto base (Vite + React + TS, router, tokens CSS), auth y modelo de datos.
2. Mi lista: CRUD de ítems y secciones (agregar/editar/eliminar) con scraping básico de metadatos.
3. Amistades y búsqueda; vista de lista de amigo con reservar/regalar y avisos.
4. Links temporales (calendario, liquidación al vencer/anular/completar, vista pública).
5. Perfil, datos para regalar y export `.ics`.
6. Stock por link (opcional).
