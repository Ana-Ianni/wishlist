import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../atoms';

interface Props {
  handle: string;
  detail: string;
  // Si tiene `to`, toda la fila lleva a esa pantalla; si no, muestra las acciones.
  to?: string;
  children?: ReactNode;
}

// Fila de una persona: inicial, @usuario y una línea de detalle. Nunca muestra el email.
export function PersonRow({ handle, detail, to, children }: Props) {
  const body = (
    <>
      <span className="ws-avatar" aria-hidden="true">
        {handle.charAt(0).toUpperCase()}
      </span>
      <span className="ws-person__body">
        <span className="ws-person__handle">@{handle}</span>
        <span className="ws-person__detail">{detail}</span>
      </span>
    </>
  );
  if (to) {
    return (
      <Link to={to} className="ws-person ws-person--link">
        {body}
        <Icon name="right" size={20} />
      </Link>
    );
  }
  return (
    <div className="ws-person">
      {body}
      {children}
    </div>
  );
}
