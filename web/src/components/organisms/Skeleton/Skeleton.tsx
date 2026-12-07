import type { ReactNode } from 'react';
import { useDelayed } from '../../../lib/loading';

// Esqueletos de pantalla (loader "que respira"): la forma del contenido real, latiendo suave.
// Son decorativos; el lector anuncia el texto de `label`.

function Bones({ label, children }: { label: string; children: ReactNode }) {
  const shown = useDelayed();
  return (
    <div className="ws-skeleton" role="status">
      <span className="ws-sr-only">{label}</span>
      {shown && <div aria-hidden="true">{children}</div>}
    </div>
  );
}

function CardBone({ grid }: { grid: boolean }) {
  return (
    <div className={grid ? 'ws-card ws-card--bone ws-card--tile' : 'ws-card ws-card--bone'}>
      <span className="ws-bone ws-bone--thumb" />
      <span className="ws-card__body">
        <span className="ws-bone ws-bone--line" />
        <span className="ws-bone ws-bone--line ws-bone--short" />
      </span>
    </div>
  );
}

// Lista de productos (Mi lista y, más adelante, la de un amigo), en la vista elegida.
export function ListSkeleton({ view, label = 'Cargando la lista' }: { view: 'list' | 'grid'; label?: string }) {
  const grid = view === 'grid';
  return (
    <Bones label={label}>
      <div className="ws-screen__pad ws-group">
        <span className="ws-bone ws-bone--title" />
        <div className={grid ? 'ws-items ws-items--grid' : 'ws-items'}>
          {Array.from({ length: grid ? 6 : 4 }, (_, i) => (
            <CardBone key={i} grid={grid} />
          ))}
        </div>
      </div>
    </Bones>
  );
}

// Formulario (Editar producto, Editar sección): vista previa opcional y campos.
export function FormSkeleton({ preview = false, fields = 3, label = 'Cargando' }: { preview?: boolean; fields?: number; label?: string }) {
  return (
    <Bones label={label}>
      <div className="ws-form ws-skeleton__form">
        {preview && <CardBone grid={false} />}
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="ws-skeleton__field">
            <span className="ws-bone ws-bone--label" />
            <span className="ws-bone ws-bone--input" />
          </div>
        ))}
      </div>
    </Bones>
  );
}
