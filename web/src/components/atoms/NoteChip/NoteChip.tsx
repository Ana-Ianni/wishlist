import { Icon } from '../Icon/Icon';

export function NoteChip({ children }: { children: string }) {
  return (
    <span className="ws-note">
      <Icon name="note" size={14} />
      <span className="ws-sr-only">Nota: </span>
      {children}
    </span>
  );
}
