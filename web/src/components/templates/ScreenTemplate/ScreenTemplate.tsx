import { useState, type ReactNode, type UIEvent } from 'react';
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
  // En el teléfono el título grande se achica al bajar (base.css). Con margen entre los dos
  // umbrales, para que no tiemble cuando el encabezado cambia de alto.
  const [scrolled, setScrolled] = useState(false);
  const onScroll = (event: UIEvent<HTMLElement>) => {
    const top = event.currentTarget.scrollTop;
    if (!scrolled && top > 24) setScrolled(true);
    else if (scrolled && top < 4) setScrolled(false);
  };
  const classes = ['ws-screen', 'ws-screen--full'];
  if (tabs) classes.push('ws-screen--tabs');
  if (scrolled) classes.push('ws-screen--scrolled');
  return (
    <div className={classes.join(' ')}>
      <a className="ws-btn ws-btn--ghost ws-skip" href="#contenido">
        Saltar al contenido
      </a>
      {appBar}
      <main id="contenido" className="ws-screen__body" onScroll={onScroll}>
        {children}
      </main>
      {overlay && <div className="ws-overlay">{overlay}</div>}
      {footer && <div className="ws-footer">{footer}</div>}
      {tabs && <TabBar unread={unread} />}
    </div>
  );
}
