import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Icon, IconButton } from '../components/atoms';
import { ConfirmDialog, DateField, Field, Toast } from '../components/molecules';
import { AppBar, AppLoader, FormSkeleton, SharePicker } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import { isoFromToday, longDate, MAX_DAYS } from '../lib/exchanges';
import { linkUrl, type ShareLink } from '../lib/links';
import type { Item, Section } from '../lib/list';
import { isFirstLoad } from '../lib/loading';

interface Failure {
  message: string;
  field?: string;
}

const failureOf = (err: unknown): Failure =>
  err instanceof ApiError ? { message: err.message, field: err.field } : { message: 'Algo falló. Probá de nuevo.' };

// /compartir (SPEC § Pantallas 3): links activos y el formulario para crear uno.
export function LinksPage() {
  const navigate = useNavigate();
  const [first] = useState(isFirstLoad);
  const [list, setList] = useState<{ sections: Section[]; items: Item[] }>();
  const [links, setLinks] = useState<ShareLink[]>();
  const [loadError, setLoadError] = useState<string>();

  const [occasion, setOccasion] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [showNotes, setShowNotes] = useState(true);
  const [failure, setFailure] = useState<Failure>();
  const [busy, setBusy] = useState(false);

  const [createdId, setCreatedId] = useState<string>();
  const [annulling, setAnnulling] = useState<ShareLink>();
  const [toast, setToast] = useState<string>();
  const closeToast = useCallback(() => setToast(undefined), []);

  useEffect(() => {
    Promise.all([api<{ sections: Section[]; items: Item[] }>('/list'), api<{ links: ShareLink[] }>('/links')])
      .then(([listData, linkData]) => {
        // Lo que ya te regalaron no hace falta compartirlo.
        setList({ sections: listData.sections, items: listData.items.filter((i) => !i.gifted) });
        setLinks(linkData.links);
      })
      .catch((err) => setLoadError(failureOf(err).message));
  }, []);

  // El link recién creado queda arriba de todo: se lleva la vista y el foco ahí.
  useEffect(() => {
    if (createdId) document.getElementById(`link-${createdId}`)?.focus();
  }, [createdId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(undefined);
    setBusy(true);
    try {
      const { link } = await api<{ link: ShareLink }>('/links', {
        method: 'POST',
        body: { occasion, endsOn, showNotes, itemIds: [...picked] },
      });
      setLinks((current) => [link, ...(current ?? [])]);
      setCreatedId(link.id);
      setOccasion('');
      setEndsOn('');
      setPicked(new Set());
      setToast(`Listo: creaste el link “${link.occasion}”. Copialo y mandáselo a quien quieras.`);
    } catch (err) {
      setFailure(failureOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function copy(link: ShareLink) {
    try {
      await navigator.clipboard.writeText(linkUrl(link.token));
      setToast('Link copiado.');
    } catch {
      setToast('No pudimos copiarlo. Mantené apretado el link y copialo a mano.');
    }
  }

  async function annul(link: ShareLink) {
    setBusy(true);
    try {
      await api(`/links/${link.id}`, { method: 'DELETE' });
      setLinks((current) => current?.filter((l) => l.id !== link.id));
      setToast(`Anulaste el link “${link.occasion}”. Tu lista ya está actualizada.`);
    } catch (err) {
      setToast(failureOf(err).message);
    } finally {
      setBusy(false);
      setAnnulling(undefined);
    }
  }

  const errorFor = (field: string) => (failure?.field === field ? failure.message : undefined);
  const ready = list && links;

  return (
    <ScreenTemplate
      tabs={false}
      appBar={
        <AppBar
          title="Compartir con un link"
          start={<IconButton icon="back" label="Volver a Mi lista" onClick={() => navigate('/')} />}
        />
      }
      overlay={toast ? <Toast onClose={closeToast}>{toast}</Toast> : undefined}
    >
      <div className="ws-screen__pad ws-screen__pad--fill">
        {loadError && (
          <>
            <div className="ws-alert" role="alert">
              {loadError}
            </div>
            <Button onClick={() => navigate('/', { replace: true })}>Volver a Mi lista</Button>
          </>
        )}
        {!loadError && !ready && (first ? <AppLoader /> : <FormSkeleton fields={4} label="Cargando tus links" />)}

        {ready && links.length > 0 && (
          <section className="ws-fieldset" aria-labelledby="links-activos">
            <h2 id="links-activos" className="ws-fieldset__title">
              Links activos<span className="ws-count">{links.length}</span>
            </h2>
            <ul className="ws-links">
              {links.map((link) => (
                <li
                  key={link.id}
                  id={`link-${link.id}`}
                  tabIndex={-1}
                  className={link.id === createdId ? 'ws-linkcard ws-linkcard--new' : 'ws-linkcard'}
                >
                  <div>
                    <h3 className="ws-linkcard__name">{link.occasion}</h3>
                    <p className="ws-linkcard__meta">
                      Vence el {longDate(link.endsOn)} · {link.itemCount === 1 ? '1 producto' : `${link.itemCount} productos`}
                    </p>
                  </div>
                  <span className="ws-linkcard__url">{linkUrl(link.token)}</span>
                  <div className="ws-linkcard__actions">
                    <Button variant="soft" size="sm" icon="copy" onClick={() => copy(link)} aria-label={`Copiar el link “${link.occasion}”`}>
                      Copiar
                    </Button>
                    <Button size="sm" onClick={() => navigate(`/l/${link.token}`)} aria-label={`Ver el link “${link.occasion}”`}>
                      Ver
                    </Button>
                    <Button
                      variant="link"
                      size="sm"
                      className="ws-linkcard__annul"
                      onClick={() => setAnnulling(link)}
                      aria-label={`Anular el link “${link.occasion}”`}
                    >
                      Anular
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {ready && list.items.length === 0 && (
          <div className="ws-empty">
            <strong>No tenés productos para compartir</strong>
            <span>Sumá algo a tu lista y después armá el link.</span>
            <div>
              <Button variant="primary" icon="plus" onClick={() => navigate('/agregar')}>
                Agregar un producto
              </Button>
            </div>
          </div>
        )}

        {ready && list.items.length > 0 && (
          <form className="ws-form ws-fillform" onSubmit={submit} noValidate>
            {links.length > 0 && <h2 className="ws-fieldset__title ws-links__new">Nuevo link</h2>}
            {failure && !['occasion', 'endsOn', 'itemIds'].includes(failure.field ?? '') && (
              <div className="ws-alert" role="alert">
                {failure.message}
              </div>
            )}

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
              <p className="ws-helper">Marcá una sección entera o abrila para elegir productos sueltos. Lo que agregues después no se suma al link.</p>
              <SharePicker sections={list.sections} items={list.items} picked={picked} onChange={setPicked} />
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
                Quien tenga el link ve lo que elegiste, sin cuenta; para marcar un regalo necesita una. Lo que se tome figura “Tomado” para
                los demás. A vos no te avisamos: tu lista se actualiza cuando el link vence, lo anulás o se toma todo.
              </span>
            </div>

            <div className="ws-formfooter ws-formfooter--stack">
              <Button type="submit" variant="primary" full disabled={busy}>
                {busy && !annulling ? 'Creando…' : 'Crear link'}
              </Button>
            </div>
          </form>
        )}

        {annulling && (
          <ConfirmDialog
            title={`¿Anular el link “${annulling.occasion}”?`}
            text="Deja de funcionar para todos. Si alguien tomó algo, pasa a figurar “Regalado” en tu lista. No se puede deshacer."
            confirmLabel="Sí, anular"
            cancelLabel="Volver"
            busy={busy}
            onConfirm={() => annul(annulling)}
            onCancel={() => setAnnulling(undefined)}
          />
        )}
      </div>
    </ScreenTemplate>
  );
}
