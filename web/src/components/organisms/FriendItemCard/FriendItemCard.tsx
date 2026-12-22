import { Button, Icon, Thumb } from '../../atoms';
import type { FriendItem } from '../../../lib/friends';
import { fieldLabels, itemMeta, type Section } from '../../../lib/list';

interface Props {
  item: FriendItem;
  section?: Section;
  // "Lo voy a comprar" (libre) o "Ya lo compré" (reservado por vos). Sin esto, solo se mira.
  onAction?: () => void;
  // "Liberar" una reserva propia (pide confirmación afuera).
  onRelease?: () => void;
  // En un link temporal no hay "Ya lo compré": el dueño se entera recién cuando termina.
  canConfirm?: boolean;
  busy?: boolean;
}

// Producto en la lista de un amigo. El nombre abre la tienda; el estado nunca dice quién lo tomó.
export function FriendItemCard({ item, section, onAction, onRelease, canConfirm = true, busy }: Props) {
  const meta = itemMeta(item.store, item.price, item.currency);
  const fields = fieldLabels(section, item.fields);
  return (
    <article className="ws-card ws-friendcard">
      <Thumb src={item.imageUrl} alt="" />
      <div className="ws-card__body">
        <a className="ws-card__name ws-friendcard__link" href={item.url} target="_blank" rel="noopener noreferrer">
          {item.title}
          <span className="ws-sr-only"> (abre la tienda)</span>
        </a>
        <span className="ws-card__meta">{meta || 'Sin precio'}</span>
        {(fields.length > 0 || item.note) && (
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
        <div className="ws-friendcard__state">
          {item.state === 'free' && onAction && (
            <Button size="sm" onClick={onAction} disabled={busy}>
              Lo voy a comprar
            </Button>
          )}
          {item.state === 'taken' && <span className="ws-status ws-status--taken">Tomado</span>}
          {item.state === 'mine' && (
            <>
              <span className="ws-status ws-status--accent">
                <Icon name="check" size={14} />
                Tomado por vos
              </span>
              {canConfirm && onAction && (
                <Button size="sm" onClick={onAction}>
                  Ya lo compré
                </Button>
              )}
              {onRelease && (
                <Button variant="link" size="sm" onClick={onRelease} aria-label={`Liberar “${item.title}”`}>
                  Liberar
                </Button>
              )}
            </>
          )}
          {item.state === 'given' && (
            <span className="ws-status ws-status--accent">
              <Icon name="gift" size={14} />
              Lo regalaste
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
