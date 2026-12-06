import { Icon, NoteChip, Sticker, Thumb } from '../../atoms';
import { itemMeta, type Item } from '../../../lib/list';

interface Props {
  item: Item;
  onOpen: () => void;
}

// Card de producto del dueño: toda la card abre Editar.
// Regalado = ticket (borde punteado lila, muescas y sticker). Lo que está solo tomado no se marca acá:
// el dueño se entera en Editar, sin saber quién.
export function ProductCard({ item, onOpen }: Props) {
  const meta = itemMeta(item.store, item.price, item.currency);
  return (
    <button
      type="button"
      className={item.gifted ? 'ws-card ws-card--gifted ws-card--button' : 'ws-card ws-card--button'}
      onClick={onOpen}
    >
      <Thumb src={item.imageUrl} />
      <span className="ws-card__body">
        <span className="ws-card__name">
          <span className="ws-sr-only">Editar </span>
          {item.title}
        </span>
        {meta && <span className="ws-card__meta">{meta}</span>}
        {item.note && <NoteChip>{item.note}</NoteChip>}
      </span>
      {item.gifted ? <Sticker /> : <Icon name="right" size={20} />}
    </button>
  );
}
