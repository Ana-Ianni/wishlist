import { useEffect, useRef } from 'react';
import { Button } from '../../atoms';

interface Props {
  title: string;
  text?: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Confirmación en el lugar, sin modal. Toma el foco al abrirse para que el lector la anuncie.
export function InlineConfirm({ title, text, confirmLabel, busy, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} className="ws-confirm" role="alertdialog" aria-label={title} tabIndex={-1}>
      <div className="ws-confirm__title">{title}</div>
      {text && <div className="ws-confirm__text">{text}</div>}
      <div className="ws-confirm__actions">
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </Button>
        <Button onClick={onCancel}>Cancelar</Button>
      </div>
    </div>
  );
}
