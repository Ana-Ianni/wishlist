# Diseño

## Tokens (extraídos del prototipo)
| Token | Valor | Uso |
|---|---|---|
| bg | #F6F5F2 | fondo de pantalla |
| surface | #FFFFFF | cards, inputs |
| ink | #1F1F1D | texto principal |
| muted | #5E5C57 | texto secundario |
| line | #D8D6D0 | bordes de card |
| edge | #8A8780 | bordes de inputs y botones secundarios |
| accent | #1F6F8B | botón primario, pestaña activa |
| accent-bg | #DDEBF0 | pills "Regalado", "Tomado por vos", banners |
| accent-ink | #14485C | texto sobre accent-bg |
| gray | #E7E5DF | pill "Tomado", placeholders de imagen |
| danger | #9B2C2C | eliminar, errores |

Tipografía: Inter 400/500/600/700. Pantalla móvil de referencia 390×844. Radios: cards 12, inputs 10, botones 12, pills 999.
Objetivos táctiles mínimo 44px. Íconos: trazo 1.8, 24×24 (estilo outline). Todo control es `<button>`/`<input>`/`<label>` real; los íconos solos llevan `aria-label`.

## Componentes
Card de producto (altura fija; miniatura cuadrada de 80px con la imagen entera sobre fondo blanco; nombre hasta 2 líneas, nombre, tienda · precio, pill de nota, pill de estado, acción; en Mi lista, cesto a la derecha que elimina con confirmación en modal; en vista grilla, imagen cuadrada arriba a todo el ancho, cesto sobre la esquina de la imagen, 2 columnas en el teléfono y las que entren desde 900px) · Selector de vista lista/grilla (dos botones con ícono; en el teléfono va arriba a la derecha, junto al botón de compartir; desde 900px, a la derecha de las pills; se recuerda en el dispositivo) · Imágenes de producto: texto alternativo = nombre del producto, salvo en la card (alt vacío, porque el nombre está al lado) · Pills de sección (+ Sección) · Dropdown de sección con "+ Nueva sección" · Campo (label + input + helper) · Pill de estado: Tomado (gris), Tomado por vos / Regalado (accent) · Bottom sheet de confirmación · Toast · Tab bar de 4 pestañas (Mi lista, Amigos, Avisos, Perfil) · Calendario de fecha (`DateField`: flota debajo del campo sin mover el resto ni sumar scroll, lunes primero, hoy con borde y elegido en accent, siempre en un círculo, fuera de rango en gris; se maneja con el teclado) · Selector de qué se comparte (casilla por sección con estado parcial y flecha que abre sus productos) · Avisos con ícono: el ícono va centrado en el alto del texto, tenga las líneas que tenga · Card de link activo (ocasión, vencimiento, lápiz para editar, link, Copiar suave, Ver, Anular en rojo) · Botones de formularios y detalles (producto, sección, link, amigo invisible): al final del contenido, nunca fijos sobre la pantalla · Vista de un link: título serif "@usuario compartió su lista *ocasión* con vos", con la ocasión en cursiva y accent-text; sin título en el encabezado · Pie de pantalla: la línea que lo separa respeta el margen del contenido, no toca los bordes · Amigo invisible: ícono propio de dos dados (botón del encabezado de Amigos, card del evento, avisos); card del evento con borde y círculo en verde secundario; detalle con la card "Te toca regalarle a" centrada (avatar, @usuario y "Ver su lista" con borde verde secundario); participantes como fichas; en la lista de quien te tocó, aviso de acceso y ficha de filtro "Hasta $X" que se prende y apaga · Botón suave (fondo verde tenue, texto verde): acciones repetidas en filas, como Aceptar una solicitud, para no competir con el botón principal de la pantalla · Modal de confirmación (para toda acción que borra o suelta algo: centrado sobre toda la app, fondo oscurecido y difuminado; título serif, texto en gris, Cancelar a la izquierda y la acción en rojo a la derecha; el foco arranca en Cancelar; Escape o tocar el fondo cancelan; el foco vuelve al botón que lo abrió) · Encabezado en el teléfono: título de 60px al abrir que pasa a 40px al bajar; selector de vista sin borde, opción elegida en gris; pills más chicas (32px), sin seleccionar en gris claro y la elegida con fondo gris (no blanco). Desde 900px no cambia · Carga: en la primera carga (al abrir la app o entrar a la cuenta) pantalla entera con tres puntos accent y frases que rotan ("Contando regalos…"); en el resto, esqueleto de la pantalla (cards o campos en gris) que late suave. Ambos aparecen recién a los 300 ms y quedan quietos con "reducir movimiento".
