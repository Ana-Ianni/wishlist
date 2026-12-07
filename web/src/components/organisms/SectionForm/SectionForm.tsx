import { useRef, useState, type FormEvent } from 'react';
import { Button, IconButton } from '../../atoms';
import { ConfirmDialog, Field } from '../../molecules';
import type { Section } from '../../../lib/list';
import type { AuthFailure } from '../AuthPanel/AuthPanel';

export const FIELD_LIMIT = 8;

export interface SectionValues {
  name: string;
  fields: { id?: string; name: string }[];
}

interface Props {
  section: Section;
  // Cuántos productos tienen cargado cada campo, para avisar antes de sacarlo.
  usage: Record<string, number>;
  onSubmit: (values: SectionValues) => Promise<AuthFailure | void>;
  // Cuántos productos tiene la sección, para avisar al eliminarla.
  itemCount: number;
  // Elimina la sección. Devuelve el mensaje de error si no se pudo.
  onDelete: () => Promise<string | undefined>;
}

interface Row {
  key: string;
  id?: string;
  name: string;
}

// Editar sección: nombre y campos propios (ej.: "Talle" en Ropa) que se completan en cada producto.
export function SectionForm({ section, usage, onSubmit, itemCount, onDelete }: Props) {
  const nextKey = useRef(0);
  const [name, setName] = useState(section.name);
  const [rows, setRows] = useState<Row[]>(section.fields.map((f) => ({ key: f.id, id: f.id, name: f.name })));
  const [confirming, setConfirming] = useState<string>();
  const [failure, setFailure] = useState<AuthFailure>();
  const [busy, setBusy] = useState(false);
  const [focusKey, setFocusKey] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const remove = (key: string) => {
    setRows((list) => list.filter((r) => r.key !== key));
    setConfirming(undefined);
    setFailure(undefined);
  };
  const add = () => {
    const key = `nuevo-${nextKey.current++}`;
    setRows((list) => [...list, { key, name: '' }]);
    setFocusKey(key);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFailure(undefined);
    const result = await onSubmit({ name, fields: rows.map((r) => ({ id: r.id, name: r.name })) });
    setBusy(false);
    if (result) setFailure(result);
  }

  return (
    <form className="ws-form ws-sectionform" onSubmit={submit} noValidate>
      {failure && !failure.field && (
        <div className="ws-alert" role="alert">
          {failure.message}
        </div>
      )}

      <Field
        label="Nombre de la sección"
        name="name"
        required
        maxLength={40}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={failure?.field === 'name' ? failure.message : undefined}
      />

      <fieldset className="ws-fieldset">
        <legend className="ws-fieldset__title">Datos de cada producto</legend>
        <p className="ws-helper">
          Datos que siempre vas a querer cargar en esta sección, como Talle o Color. Aparecen al agregar un producto y
          son opcionales. Tus amigos los ven junto al producto, y también quien abra un link que comparta esta sección.
        </p>

        {rows.map((row, index) => {
          const used = row.id ? usage[row.id] ?? 0 : 0;
          const label = row.name.trim() || `Campo ${index + 1}`;
          return (
            <div key={row.key} className="ws-fieldrow">
              <div className="ws-fieldrow__main">
                <Field
                  label={`Campo ${index + 1}`}
                  placeholder={index === 0 ? 'Ej.: Talle' : 'Ej.: Color'}
                  maxLength={30}
                  autoComplete="off"
                  autoFocus={row.key === focusKey}
                  value={row.name}
                  onChange={(e) => {
                    const value = e.target.value;
                    setRows((list) => list.map((r) => (r.key === row.key ? { ...r, name: value } : r)));
                  }}
                  error={failure?.field === `field-${index}` ? failure.message : undefined}
                />
                <IconButton
                  icon="trash"
                  label={`Sacar el campo ${label}`}
                  onClick={() => (used > 0 ? setConfirming(row.key) : remove(row.key))}
                />
              </div>
              {confirming === row.key && (
                <ConfirmDialog
                  title={`¿Sacar “${label}”?`}
                  text={`${used === 1 ? 'Un producto tiene' : `${used} productos tienen`} este dato cargado. Al guardar, se borra de ${used === 1 ? 'ese producto' : 'esos productos'}.`}
                  confirmLabel="Sacar"
                  onConfirm={() => remove(row.key)}
                  onCancel={() => setConfirming(undefined)}
                />
              )}
            </div>
          );
        })}

        {rows.length < FIELD_LIMIT ? (
          <Button variant="dashed" icon="plus" onClick={add}>
            Agregar campo
          </Button>
        ) : (
          <p className="ws-helper">Llegaste al máximo de {FIELD_LIMIT} campos por sección.</p>
        )}
      </fieldset>

      {confirmDelete && (
        <ConfirmDialog
          title={`¿Eliminar “${section.name}”?`}
          text={
            itemCount === 0
              ? 'La sección está vacía: se elimina con sus campos.'
              : `${itemCount === 1 ? 'Su producto sigue' : `Sus ${itemCount} productos siguen`} en tu lista, en “Sin sección”, sin los datos de los campos de esta sección.`
          }
          confirmLabel="Eliminar"
          busy={deleting}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            setDeleting(true);
            const error = await onDelete();
            setDeleting(false);
            if (error) {
              setConfirmDelete(false);
              setFailure({ message: error });
            }
          }}
        />
      )}

      {/* Las dos acciones van al pie de la pantalla, juntas. */}
      <div className="ws-formfooter ws-formfooter--stack">
        <Button variant="danger-ghost" icon="trash" full onClick={() => setConfirmDelete(true)}>
          Eliminar sección
        </Button>
        <Button type="submit" variant="primary" full disabled={busy || confirming !== undefined}>
          {busy ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </div>
    </form>
  );
}
