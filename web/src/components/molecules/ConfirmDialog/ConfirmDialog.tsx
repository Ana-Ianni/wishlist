import { useEffect, useId, useRef } from 'react';
import { Button } from '../../atoms';

interface Props {
  title: string;
  text?: string;
  confirmLabel: string;
  // Texto del botón que cierra sin hacer nada (por defecto, "Cancelar").
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Confirmación modal, centrada sobre toda la app con el fondo difuminado. Usa <dialog> nativo:
// queda por encima de todo, encierra el foco y Escape cancela. El foco arranca en Cancelar (lo
// seguro) y al cerrar vuelve al botón que la abrió. Tocar el fondo también cancela.
export function ConfirmDialog({ title, text, confirmLabel, cancelLabel = 'Cancelar', busy, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const textId = useId();
  // El último onCancel, sin volver a abrir el diálogo cada vez que cambia.
  const cancel = useRef(onCancel);
  cancel.current = onCancel;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>("[data-cancel]")?.focus();
    const onNativeCancel = (event: Event) => {
      event.preventDefault();
      cancel.current();
    };
    dialog.addEventListener('cancel', onNativeCancel);
    return () => {
      dialog.removeEventListener('cancel', onNativeCancel);
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="ws-dialog"
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={text ? textId : undefined}
      onClick={(event) => {
        // Un clic fuera de la caja cae sobre el propio <dialog> (su fondo).
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div className="ws-dialog__box">
        <h2 id={titleId} className="ws-dialog__title">
          {title}
        </h2>
        {text && (
          <p id={textId} className="ws-dialog__text">
            {text}
          </p>
        )}
        <div className="ws-dialog__actions">
          <Button data-cancel onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Un momento…' : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
