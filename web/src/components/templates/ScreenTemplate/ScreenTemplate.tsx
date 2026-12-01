import type { ReactNode } from 'react';
import { TabBar } from '../../organisms';

interface Props {
  appBar: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  tabs?: boolean;
  unread?: number;
}

// AppBar + cuerpo con scroll + footer fijo opcional + TabBar (solo pantallas de pestaña).
export function ScreenTemplate({ appBar, children, footer, tabs = true, unread }: Props) {
  return (
    <div className="ws-screen ws-screen--full">
      <a className="ws-btn ws-btn--ghost ws-skip" href="#contenido">
        Saltar al contenido
      </a>
      {appBar}
      <main id="contenido" className="ws-screen__body">
        {children}
      </main>
      {footer && <div className="ws-footer">{footer}</div>}
      {tabs && <TabBar unread={unread} />}
    </div>
  );
}
