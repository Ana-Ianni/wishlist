import { useState, type FormEvent } from 'react';
import { Button, Icon, Thumb } from '../../atoms';
import { Field, InlineConfirm, SelectField } from '../../molecules';
import { itemMeta, type Item, type Metadata, type Section } from '../../../lib/list';
import type { AuthFailure } from '../AuthPanel/AuthPanel';

export interface ItemValues {
  url: string;
  title: string;
  store?: string | null;
  price?: string | number | null;
  currency?: string;
  imageUrl?: string | null;
  note: string;
  sectionId: string | null;
  // Valores de los campos de la sección elegida, por id de campo.
  fields: Record<string, string>;
}

interface Props {
  mode: 'add' | 'edit';
  sections: Section[];
  item?: Item;
  defaultSectionId?: string | null;
  // La página llama a la API: el formulario solo recibe resultados.
  onLookup: (url: string) => Promise<Metadata | AuthFailure>;
  onCreateSection: (name: string) => Promise<Section | AuthFailure>;
  onSubmit: (values: ItemValues) => Promise<AuthFailure | void>;
  onDelete?: () => Promise<AuthFailure | void>;
  // Editar: volver a leer precio, tienda e imagen desde el link guardado.
  // Devuelve el producto actualizado y el nombre que figura en la tienda, para proponerlo.
  onRefresh?: () => Promise<{ item: Item; title?: string } | AuthFailure>;
}

const NEW_SECTION = '__nueva';

// Monedas para cargar el precio a mano. Si la tienda trae otra, se suma a la lista.
const CURRENCIES = [
  { value: 'ARS', label: '$ Pesos' },
  { value: 'USD', label: 'US$ Dólares' },
  { value: 'EUR', label: '€ Euros' },
];
const NO_SECTION = '';

function isFailure(value: unknown): value is AuthFailure {
  return typeof value === 'object' && value !== null && 'message' in value;
}

// Agregar: pegar link → se traen los datos → sección → nota. Si la tienda no deja leer, se cargan a mano.
// Editar: link, nombre, sección, nota y Eliminar con confirmación en el lugar.
export function ItemForm({ mode, sections: initialSections, item, defaultSectionId, onLookup, onCreateSection, onSubmit, onDelete, onRefresh }: Props) {
  const isAdd = mode === 'add';
  const [sections, setSections] = useState(initialSections);
  const [url, setUrl] = useState(item?.url ?? '');
  const [found, setFound] = useState<Metadata>();
  const [lookedUpUrl, setLookedUpUrl] = useState<string>();
  const [manual, setManual] = useState(!isAdd);
  const [title, setTitle] = useState(item?.title ?? '');
  const [price, setPrice] = useState(item?.price == null ? '' : String(item.price));
  const [currency, setCurrency] = useState(item?.currency ?? 'ARS');
  const [sectionId, setSectionId] = useState<string>(item ? item.sectionId ?? NO_SECTION : defaultSectionId ?? initialSections[0]?.id ?? NO_SECTION);
  const [newSection, setNewSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [note, setNote] = useState(item?.note ?? '');
  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() =>
    Object.fromEntries((item?.fields ?? []).map((f) => [f.fieldId, f.value])),
  );
  const sectionFields = newSection ? [] : sections.find((s) => s.id === sectionId)?.fields ?? [];
  const [failure, setFailure] = useState<AuthFailure>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState<'lookup' | 'save' | 'section' | 'delete' | 'refresh'>();
  const [saved, setSaved] = useState(item);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [storeTitle, setStoreTitle] = useState<string>();
  const errorFor = (field: string) => (failure?.field === field ? failure.message : undefined);

  async function lookup(value = url) {
    const trimmed = value.trim();
    if (!isAdd || !trimmed || trimmed === lookedUpUrl) return;
    setBusy('lookup');
    setFailure(undefined);
    setNotice(undefined);
    const result = await onLookup(trimmed);
    setBusy(undefined);
    setLookedUpUrl(trimmed);
    if (isFailure(result)) {
      setFound(undefined);
      setFailure({ ...result, field: result.field ?? 'url' });
      return;
    }
    setFound(result);
    if (result.title) {
      setTitle(result.title);
      setPrice(result.price === undefined ? '' : String(result.price));
      setCurrency(result.currency ?? 'ARS');
      setManual(false);
    } else {
      setTitle(result.suggestedTitle ?? '');
      setPrice('');
      setCurrency(result.currency ?? 'ARS');
      setManual(true);
      setNotice(
        result.suggestedTitle
          ? 'La tienda no nos dejó leer la página. Tomamos el nombre del link: revisalo y sumá el precio si querés.'
          : 'La tienda no nos dejó leer la página. Completá los datos a mano.',
      );
    }
  }

  async function createSection(event?: FormEvent) {
    event?.preventDefault();
    setBusy('section');
    const result = await onCreateSection(newSectionName);
    setBusy(undefined);
    if (isFailure(result)) {
      setFailure({ message: result.message, field: 'newSection' });
      return;
    }
    setSections((list) => (list.some((s) => s.id === result.id) ? list : [...list, result]));
    setSectionId(result.id);
    setNewSection(false);
    setNewSectionName('');
    setFailure(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newSection) return createSection();
    if (isAdd && !found && !manual) {
      // Enter en el link antes de que se lean los datos: primero leerlos.
      return lookup();
    }
    setBusy('save');
    setFailure(undefined);
    const values: ItemValues = {
      url: url.trim(),
      title: title.trim(),
      note,
      sectionId: sectionId || null,
      fields: Object.fromEntries(sectionFields.map((f) => [f.id, fieldValues[f.id] ?? ''])),
      price: price.trim() === '' ? null : price.trim(),
      currency,
    };
    if (isAdd) {
      Object.assign(values, {
        store: found?.store ?? null,
        imageUrl: found?.imageUrl ?? null,
      });
    }
    const result = await onSubmit(values);
    setBusy(undefined);
    if (result) setFailure(result);
  }

  const showPreview = isAdd && found?.title && !manual;

  return (
    <form className="ws-itemform ws-form" onSubmit={submit} noValidate>
      {item?.taken && (
        <div className="ws-notice">
          <Icon name="gift" size={20} />
          <span>Alguien ya tomó este producto. Si cambiás el link o el producto, quien lo tomó no se entera.</span>
        </div>
      )}

      {failure && !failure.field && (
        <div className="ws-alert" role="alert">
          {failure.message}
        </div>
      )}

      <Field
        label="Link del producto"
        name="url"
        type="url"
        inputMode="url"
        autoComplete="off"
        placeholder="https://"
        value={url}
        autoFocus={isAdd}
        onChange={(e) => setUrl(e.target.value)}
        onBlur={() => lookup()}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData('text');
          if (pasted) {
            e.preventDefault();
            setUrl(pasted.trim());
            void lookup(pasted);
          }
        }}
        helper={isAdd ? 'Copialo de la tienda y pegalo acá. Traemos el nombre y el precio.' : 'Si la tienda publica el precio, se actualiza desde el link.'}
        error={errorFor('url')}
      />

      <div role="status" className="ws-status-line">
        {busy === 'lookup' ? 'Buscando los datos del producto…' : ''}
      </div>

      {!isAdd && saved && (
        <div className="ws-card ws-card--preview">
          <Thumb src={saved.imageUrl} alt={title.trim() || saved.title} />
          <span className="ws-card__body">
            <span className="ws-card__name">{title.trim() || saved.title}</span>
            <span className="ws-card__meta">{itemMeta(saved.store, saved.price, saved.currency) || 'Sin precio'}</span>
          </span>
        </div>
      )}

      {!isAdd && onRefresh && (
        <Button
          variant="link"
          disabled={busy === 'refresh'}
          onClick={async () => {
            setBusy('refresh');
            setFailure(undefined);
            setNotice(undefined);
            const result = await onRefresh();
            setBusy(undefined);
            if (isFailure(result)) setFailure(result);
            else {
              setSaved(result.item);
              setPrice(result.item.price == null ? '' : String(result.item.price));
              setCurrency(result.item.currency ?? 'ARS');
              const differs = result.title && result.title.trim() !== title.trim();
              setStoreTitle(differs ? result.title : undefined);
              setNotice('Listo: actualizamos lo que publica la tienda.');
            }
          }}
        >
          {busy === 'refresh' ? 'Trayendo los datos…' : 'Volver a traer los datos del link'}
        </Button>
      )}

      {showPreview && (
        <div className="ws-card ws-card--preview">
          <Thumb src={found.imageUrl} alt={title.trim() || found.title || ''} />
          <span className="ws-card__body">
            <span className="ws-card__name">{title}</span>
            <span className="ws-card__meta">{itemMeta(found.store, found.price, found.currency)}</span>
            <span className="ws-status ws-status--accent">
              <Icon name="check" size={14} />
              Datos encontrados
            </span>
          </span>
        </div>
      )}

      {isAdd && found && !manual && (
        <Button variant="link" onClick={() => setManual(true)}>
          ¿No trajo bien los datos? Cargalos a mano
        </Button>
      )}

      {notice && <div className="ws-notice">{notice}</div>}

      {storeTitle && (
        <div className="ws-confirm" role="status">
          <div className="ws-confirm__text">
            En la tienda figura como <strong>“{storeTitle}”</strong>. ¿Querés usar ese nombre?
          </div>
          <div className="ws-confirm__actions">
            <Button
              variant="primary"
              onClick={() => {
                setTitle(storeTitle);
                setStoreTitle(undefined);
                setNotice('Cambiamos el nombre. Tocá “Guardar cambios” para que quede.');
              }}
            >
              Usar este nombre
            </Button>
            <Button onClick={() => setStoreTitle(undefined)}>Dejar el mío</Button>
          </div>
        </div>
      )}

      {manual && (
        <>
          <Field
            label="Nombre"
            name="title"
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            error={errorFor('title')}
          />
        </>
      )}

      {showPreview && found?.price === undefined && (
        <div className="ws-notice">La tienda no publica el precio en la página. Si querés, cargalo a mano.</div>
      )}

      {(manual || (showPreview && found?.price === undefined)) && (
        <div className="ws-pricerow">
          <Field
            label="Precio (opcional)"
            name="price"
            inputMode="decimal"
            placeholder={currency === 'ARS' ? 'Ej.: 24900' : 'Ej.: 129,99'}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            helper="Solo números."
            error={errorFor('price')}
          />
          <SelectField
            label="Moneda"
            name="currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            options={
              CURRENCIES.some((c) => c.value === currency) ? CURRENCIES : [...CURRENCIES, { value: currency, label: currency }]
            }
          />
        </div>
      )}

      <SelectField
        label="Sección"
        name="sectionId"
        value={newSection ? NEW_SECTION : sectionId}
        onChange={(e) => {
          if (e.target.value === NEW_SECTION) setNewSection(true);
          else {
            setNewSection(false);
            setSectionId(e.target.value);
          }
        }}
        options={[
          { value: NO_SECTION, label: 'Sin sección' },
          ...sections.map((s) => ({ value: s.id, label: s.name })),
          { value: NEW_SECTION, label: '+ Nueva sección…' },
        ]}
        error={errorFor('sectionId')}
      />

      {newSection && (
        <div className="ws-confirm">
          <Field
            label="Nombre de la nueva sección"
            placeholder="Ej.: Libros"
            maxLength={40}
            autoFocus
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            error={errorFor('newSection')}
          />
          <div className="ws-confirm__actions">
            <Button variant="primary" onClick={() => createSection()} disabled={busy === 'section'}>
              Crear y elegir
            </Button>
            <Button onClick={() => setNewSection(false)}>Cancelar</Button>
          </div>
        </div>
      )}

      {sectionFields.map((f) => (
        <Field
          key={f.id}
          label={`${f.name} (opcional)`}
          name={`campo-${f.id}`}
          maxLength={60}
          autoComplete="off"
          value={fieldValues[f.id] ?? ''}
          onChange={(e) => setFieldValues((v) => ({ ...v, [f.id]: e.target.value }))}
        />
      ))}

      <Field
        label="Nota (opcional)"
        name="note"
        maxLength={140}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        helper={
          sectionFields.length > 0
            ? 'Para lo puntual de este producto. Evitá datos personales.'
            : 'Pensada para talle, color o modelo. Evitá datos personales.'
        }
        error={errorFor('note')}
      />

      {!isAdd && onDelete && !confirmDelete && (
        <Button variant="danger-ghost" icon="trash" onClick={() => setConfirmDelete(true)}>
          Eliminar producto
        </Button>
      )}
      {!isAdd && onDelete && confirmDelete && (
        <InlineConfirm
          title={`¿Eliminar “${item?.title}”?`}
          text="Se saca de tu lista y de los links que la comparten."
          confirmLabel="Eliminar"
          busy={busy === 'delete'}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            setBusy('delete');
            const result = await onDelete();
            setBusy(undefined);
            if (result) {
              setConfirmDelete(false);
              setFailure(result);
            }
          }}
        />
      )}

      <div className="ws-formfooter">
        <Button type="submit" variant="primary" full disabled={busy !== undefined || (isAdd && !found && !manual && !url)}>
          {isAdd ? 'Guardar en mi lista' : 'Guardar cambios'}
        </Button>
      </div>
    </form>
  );
}
