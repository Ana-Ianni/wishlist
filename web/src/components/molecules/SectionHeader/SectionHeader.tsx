// Título de grupo: 17/24 600 en ink, con la cantidad en muted ("Ropa 2").
export function SectionHeader({ title, count, id }: { title: string; count: number; id?: string }) {
  return (
    <h2 id={id} className="ws-eyebrow ws-grouptitle">
      {title}
      <span className="ws-count">
        {count}
        <span className="ws-sr-only"> {count === 1 ? 'producto' : 'productos'}</span>
      </span>
    </h2>
  );
}
