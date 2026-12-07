import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, Icon, Pill } from '../../atoms';
import { Field } from '../../molecules';
import type { Section } from '../../../lib/list';

interface Props {
  sections: Section[];
  // null = Todo
  selected: string | null;
  onSelect: (sectionId: string | null) => void;
  // La página crea la sección; devuelve el mensaje de error, o nada si salió bien.
  // Sin onCreate (la lista de un amigo) no aparece "+ Sección": solo filtra.
  onCreate?: (name: string) => Promise<string | void>;
  // A la derecha de las pills, fijo aunque las pills se desplacen (el selector de vista).
  end?: ReactNode;
}

// Filtro por sección + "Sección" para crear una al instante (SPEC § Mi lista).
export function SectionPills({ sections, selected, onSelect, onCreate, end }: Props) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onCreate) return;
    const name = String(new FormData(event.currentTarget).get('name') ?? '');
    setBusy(true);
    const failure = await onCreate(name);
    setBusy(false);
    if (failure) setError(failure);
    else {
      setCreating(false);
      setError(undefined);
    }
  }

  return (
    <div className="ws-screen__pad">
      <div className="ws-listbar">
        <div className="ws-pills" role="group" aria-label="Filtrar por sección">
          <Pill pressed={selected === null} onClick={() => onSelect(null)}>
            Todo
          </Pill>
          {sections.map((s) => (
            <Pill key={s.id} pressed={selected === s.id} onClick={() => onSelect(s.id)}>
              {s.name}
            </Pill>
          ))}
          {onCreate && (
            <Pill variant="add" aria-expanded={creating} onClick={() => setCreating((v) => !v)}>
              <Icon name="plus" size={16} />
              Sección
            </Pill>
          )}
        </div>
        {end}
      </div>
      {creating && (
        <form className="ws-confirm ws-form" onSubmit={submit} noValidate>
          <Field label="Nueva sección" name="name" placeholder="Ej.: Libros" autoFocus maxLength={40} error={error} />
          <div className="ws-confirm__actions">
            <Button type="submit" variant="primary" disabled={busy}>
              Crear sección
            </Button>
            <Button
              onClick={() => {
                setCreating(false);
                setError(undefined);
              }}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
