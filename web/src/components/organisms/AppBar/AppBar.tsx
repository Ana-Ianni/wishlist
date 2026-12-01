import type { ReactNode } from 'react';

interface Props {
  // Pantallas principales: título en serif con una palabra en cursiva ("Mi" + "lista").
  title: string;
  accent?: string;
  root?: boolean;
  start?: ReactNode;
  end?: ReactNode;
}

export function AppBar({ title, accent, root, start, end }: Props) {
  return (
    <header className={root ? 'ws-appbar ws-appbar--root' : 'ws-appbar'}>
      {start}
      <h1>
        {title}
        {accent && (
          <>
            {' '}
            <i>{accent}</i>
          </>
        )}
      </h1>
      {end}
    </header>
  );
}
