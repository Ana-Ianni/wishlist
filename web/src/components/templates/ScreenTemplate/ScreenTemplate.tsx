import type { ReactNode } from 'react';
import { TabBar } from '../../organisms';

interface Props {
  appBar: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  tabs?: boolean;
  unread?: number;
  // Acción flotante (FAB), sobre el contenido.
  overlay?: ReactNode;
}

// AppBar + cuerpo con scroll + footer fijo opcional + TabBar (solo pantallas de pestaña).
// En pantallas anchas la TabBar pasa a ser un menú lateral (base.css).
export function ScreenTemplate({ appBar, children, footer, tabs = true, unread, overlay }: Props) {
  return (
    <div className={tabs ? 'ws-screen ws-screen--full ws-screen--tabs' : 'ws-screen ws-screen--full'}>
      <a className="ws-btn ws-btn--ghost ws-skip" href="#contenido">
        Saltar al contenido
      </a>
      {appBar}
      <main id="contenido" className="ws-screen__body">
        {children}
      </main>
      {overlay && <div className="ws-overlay">{overlay}</div>}
      {footer && <div className="ws-footer">{footer}</div>}
      {tabs && <TabBar unread={unread} />}
    </div>
  );
}
