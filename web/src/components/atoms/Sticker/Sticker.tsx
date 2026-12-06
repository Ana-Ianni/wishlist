import { Icon } from '../Icon/Icon';

// Firma del design system: solo en lo regalado. Único elemento rotado.
export function Sticker({ fresh }: { fresh?: boolean }) {
  return (
    <span className={fresh ? 'ws-sticker ws-sticker--new' : 'ws-sticker'}>
      <Icon name="gift" size={14} />
      regalado
    </span>
  );
}
