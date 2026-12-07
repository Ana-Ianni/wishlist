import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

// Hoja inferior modal: fondo oscuro que cierra, Escape cierra, el foco entra al abrir y vuelve
// al botón que la abrió al cerrar.
export function BottomSheet({ title, subtitle, onClose, children }: Props) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [onClose]);

  return (
    <div className="ws-sheetlayer">
      <div className="ws-scrim" onClick={onClose} aria-hidden="true" />
      <div ref={ref} className="ws-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <span className="ws-sheet__handle" aria-hidden="true" />
        <div>
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p className="ws-sheet__subtitle">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
