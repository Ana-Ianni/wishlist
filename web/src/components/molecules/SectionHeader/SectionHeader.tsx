import type { ReactNode } from 'react';

// Título de grupo: 17/24 600 en ink, con la cantidad en muted ("Ropa 2"). Opcional: una acción a la derecha.
export function SectionHeader({ title, count, id, action }: { title: string; count: number; id?: string; action?: ReactNode }) {
  const heading = (
    <h2 id={id} className="ws-eyebrow ws-grouptitle">
      {title}
      <span className="ws-count">
        {count}
        <span className="ws-sr-only"> {count === 1 ? 'producto' : 'productos'}</span>
      </span>
    </h2>
  );
  if (!action) return heading;
  return (
    <div className="ws-grouphead">
      {heading}
      {action}
    </div>
  );
}
