import { useState, type FormEvent } from 'react';
import { Button, Icon } from '../../atoms';
import { DateField, Field } from '../../molecules';
import { isoFromToday, MAX_DAYS } from '../../../lib/exchanges';
import type { Item, Section } from '../../../lib/list';
import { SharePicker } from '../SharePicker/SharePicker';

export interface LinkValues {
  occasion: string;
  endsOn: string;
  showNotes: boolean;
  itemIds: string[];
}

export interface LinkFailure {
  message: string;
  field?: string;
}

interface Props {
  sections: Section[];
  items: Item[];
  // Al editar, los datos actuales del link.
  initial?: LinkValues;
  submitLabel: string;
  busyLabel: string;
  // Devuelve el error, si hubo.
  onSubmit: (values: LinkValues) => Promise<LinkFailure | undefined>;
}

const FIELDS = ['occasion', 'endsOn', 'itemIds'];

// Datos de un link temporal, para crearlo o editarlo. El botón va al final, no fijo en la pantalla.
export function LinkForm({ sections, items, initial, submitLabel, busyLabel, onSubmit }: Props) {
  const [occasion, setOccasion] = useState(initial?.occasion ?? '');
  const [endsOn, setEndsOn] = useState(initial?.endsOn ?? '');
  const [picked, setPicked] = useState<Set<string>>(new Set(initial?.itemIds));
  const [showNotes, setShowNotes] = useState(initial?.showNotes ?? true);
  const [failure, setFailure] = useState<LinkFailure>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(undefined);
    setBusy(true);
    setFailure(await onSubmit({ occasion, endsOn, showNotes, itemIds: [...picked] }));
    setBusy(false);
  }

  const errorFor = (field: string) => (failure?.field === field ? failure.message : undefined);

  return (
    <form className="ws-form ws-fillform" onSubmit={submit} noValidate>
      <Field
        label="Ocasión"
        name="occasion"
        required
        maxLength={40}
        placeholder="Ej.: Cumpleaños"
        value={occasion}
        onChange={(e) => setOccasion(e.target.value)}
        error={errorFor('occasion')}
      />

      <DateField
        label="Vence el"
        min={isoFromToday(1)}
        max={isoFromToday(MAX_DAYS)}
        value={endsOn}
        onChange={setEndsOn}
        helper="Vale hasta el final de ese día. Podés elegir hasta 90 días desde hoy."
        error={errorFor('endsOn')}
      />

      <fieldset className="ws-fieldset">
        <legend className="ws-fieldset__title">
          Qué se comparte
          {picked.size > 0 && <span className="ws-count">{picked.size}</span>}
        </legend>
        <p className="ws-helper">
          Marcá una sección entera o abrila para elegir productos sueltos. Lo que sumes a tu lista después lo agregás editando el link.
        </p>
        <SharePicker sections={sections} items={items} picked={picked} onChange={setPicked} />
        {errorFor('itemIds') && (
          <p className="ws-error" role="alert">
            {errorFor('itemIds')}
          </p>
        )}
        <label className="ws-check">
          <input type="checkbox" checked={showNotes} onChange={() => setShowNotes((v) => !v)} />
          <span>
            Mostrar mis notas <span className="ws-muted">· talle, color</span>
          </span>
        </label>
      </fieldset>

      <div className="ws-notice">
        <Icon name="lock" size={20} />
        <span>
          {initial
            ? 'El link sigue siendo el mismo: quien ya lo tiene ve los cambios. Si sacás un producto que alguien ya tomó, esa persona lo conserva y te enterás cuando el link termine.'
            : 'Quien tenga el link ve lo que elegiste, sin cuenta; para marcar un regalo necesita una. Lo que se tome figura “Tomado” para los demás. A vos no te avisamos: tu lista se actualiza cuando el link vence, lo anulás o se toma todo.'}
        </span>
      </div>

      {/* Junto al botón, que es lo que se está mirando al guardar. */}
      {failure && !FIELDS.includes(failure.field ?? '') && (
        <div className="ws-alert" role="alert">
          {failure.message}
        </div>
      )}

      <div className="ws-formend">
        <Button type="submit" variant="primary" full disabled={busy}>
          {busy ? busyLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
