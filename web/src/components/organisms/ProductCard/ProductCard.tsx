import { useState } from 'react';
import { Icon, IconButton, Sticker, Thumb } from '../../atoms';
import { ConfirmDialog } from '../../molecules';
import { fieldLabels, itemMeta, type Item, type Section } from '../../../lib/list';

interface Props {
  item: Item;
  // Sección del producto, para mostrar sus campos ("Talle: 38").
  section?: Section;
  onOpen: () => void;
  // Borrado rápido desde la lista. Devuelve el mensaje de error si no se pudo.
  onDelete?: () => Promise<string | undefined>;
  // Lista: imagen a la izquierda. Grilla: imagen arriba, en columnas.
  layout?: 'list' | 'grid';
}

// Card de producto del dueño: toda la card abre Editar; el cesto la elimina, con confirmación.
// Regalado = ticket (borde punteado lila, muescas y sticker). Lo que está solo tomado no se marca acá:
// el dueño se entera en Editar, sin saber quién.
export function ProductCard({ item, section, onOpen, onDelete, layout = 'list' }: Props) {
  const meta = itemMeta(item.store, item.price, item.currency);
  const fields = fieldLabels(section, item.fields);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();

  const classes = ['ws-card', 'ws-card--button'];
  if (item.gifted) classes.push('ws-card--gifted');
  if (onDelete) classes.push('ws-card--deletable');
  const grid = layout === 'grid';
  if (grid) classes.push('ws-card--tile');

  return (
    <div className={grid ? 'ws-cardrow ws-cardrow--tile' : 'ws-cardrow'}>
      <button type="button" className={classes.join(' ')} onClick={onOpen}>
        {/* Alt vacío: el nombre ya está al lado, en la card; si no, el lector lo lee dos veces. */}
        <Thumb src={item.imageUrl} alt="" />
        <span className="ws-card__body">
          <span className="ws-card__name">
            <span className="ws-sr-only">Editar </span>
            {item.title}
          </span>
          <span className="ws-card__meta">{meta || 'Sin precio'}</span>
          {/* En la grilla la línea va siempre, vacía si no hay datos, para que todas midan lo mismo. */}
          {(grid || fields.length > 0 || item.note) && (
            <span className="ws-card__extra">
              {fields.join(' · ')}
              {fields.length > 0 && item.note && ' · '}
              {item.note && (
                <>
                  <Icon name="note" size={14} />
                  <span className="ws-sr-only">Nota: </span>
                  {item.note}
                </>
              )}
            </span>
          )}
        </span>
        {item.gifted ? <Sticker /> : !onDelete && !grid && <Icon name="right" size={20} />}
      </button>

      {onDelete && (
        <IconButton
          icon="trash"
          label={`Eliminar “${item.title}”`}
          aria-expanded={confirming}
          onClick={() => {
            setFailure(undefined);
            setConfirming(true);
          }}
        />
      )}

      {onDelete && confirming && (
        <ConfirmDialog
          title={`¿Eliminar “${item.title}”?`}
          text="Se saca de tu lista y de los links que la comparten."
          confirmLabel="Eliminar"
          busy={busy}
          onCancel={() => setConfirming(false)}
          onConfirm={async () => {
            setBusy(true);
            const error = await onDelete();
            setBusy(false);
            if (error) {
              setConfirming(false);
              setFailure(error);
            }
          }}
        />
      )}

      {failure && (
        <div className="ws-alert" role="alert">
          {failure}
        </div>
      )}
    </div>
  );
}
