import type { ReactNode } from 'react';

interface Props {
  // Pantallas principales: título en serif con una palabra en cursiva ("Mi" + "lista").
  // Sin título cuando la pantalla lo lleva en el contenido (la lista de un link).
  title?: string;
  accent?: string;
  root?: boolean;
  start?: ReactNode;
  end?: ReactNode;
}

export function AppBar({ title, accent, root, start, end }: Props) {
  return (
    <header className={root ? 'ws-appbar ws-appbar--root' : 'ws-appbar'}>
      {start}
      {title && (
        <h1>
          {title}
          {accent && (
            <>
              {' '}
              <i>{accent}</i>
            </>
          )}
        </h1>
      )}
      {end}
    </header>
  );
}
