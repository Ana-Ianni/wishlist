import { useEffect, type ReactNode } from 'react';

// Aviso flotante breve sobre la barra de pestañas. Se anuncia (role="status") y se cierra solo.
export function Toast({ children, onClose, ms = 5000 }: { children: ReactNode; onClose: () => void; ms?: number }) {
  useEffect(() => {
    const timer = setTimeout(onClose, ms);
    return () => clearTimeout(timer);
  }, [onClose, ms, children]);
  return (
    <div className="ws-toast ws-toast--float" role="status">
      {children}
    </div>
  );
}
