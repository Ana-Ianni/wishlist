import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, IconButton } from '../components/atoms';
import { ConfirmDialog, Toast } from '../components/molecules';
import { AppBar, AppLoader, FormSkeleton, LinkForm, type LinkFailure, type LinkValues } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import { longDate } from '../lib/exchanges';
import { copyWhenReady, linkUrl, type ShareLink } from '../lib/links';
import type { Item, Section } from '../lib/list';
import { isFirstLoad } from '../lib/loading';

const messageOf = (err: unknown) => (err instanceof ApiError ? err.message : 'Algo falló. Probá de nuevo.');

// /compartir (SPEC § Pantallas 3): links activos y el formulario para crear uno.
export function LinksPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [first] = useState(isFirstLoad);
  const [list, setList] = useState<{ sections: Section[]; items: Item[] }>();
  const [links, setLinks] = useState<ShareLink[]>();
  const [loadError, setLoadError] = useState<string>();

  const [busy, setBusy] = useState(false);

  const [createdId, setCreatedId] = useState<string>();
  const [annulling, setAnnulling] = useState<ShareLink>();
  // Aviso que deja la edición al volver.
  const [toast, setToast] = useState<string | undefined>((location.state as { toast?: string } | null)?.toast);
  const closeToast = useCallback(() => setToast(undefined), []);

  useEffect(() => {
    Promise.all([api<{ sections: Section[]; items: Item[] }>('/list'), api<{ links: ShareLink[] }>('/links')])
      .then(([listData, linkData]) => {
        // Lo que ya te regalaron no hace falta compartirlo.
        setList({ sections: listData.sections, items: listData.items.filter((i) => !i.gifted) });
        setLinks(linkData.links);
      })
      .catch((err) => setLoadError(messageOf(err)));
  }, []);

  // El link recién creado queda arriba de todo: se lleva la vista y el foco ahí.
  useEffect(() => {
    if (createdId) document.getElementById(`link-${createdId}`)?.focus();
  }, [createdId]);

  async function create(values: LinkValues): Promise<LinkFailure | undefined> {
    const request = api<{ link: ShareLink }>('/links', { method: 'POST', body: values });
    const copying = copyWhenReady(request.then((res) => linkUrl(res.link.token)));
    try {
      const { link } = await request;
      setLinks((current) => [link, ...(current ?? [])]);
      // Con otra key el formulario vuelve a empezar vacío.
      setCreatedId(link.id);
      // Si el navegador no contesta (por ejemplo, pide permiso), no se deja a la persona esperando.
      const copied = await Promise.race([copying, new Promise<boolean>((done) => setTimeout(() => done(false), 3000))]);
      setToast(
        copied
          ? `Creaste el link “${link.occasion}” y ya está copiado: pegalo donde quieras.`
          : `Creaste el link “${link.occasion}”. No pudimos copiarlo solo: tocá “Copiar”.`,
      );
    } catch (err) {
      return err instanceof ApiError ? { message: err.message, field: err.field } : { message: messageOf(err) };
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
      setToast(messageOf(err));
    } finally {
      setBusy(false);
      setAnnulling(undefined);
    }
  }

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
                  <div className="ws-linkcard__head">
                    <div>
                      <h3 className="ws-linkcard__name">{link.occasion}</h3>
                      <p className="ws-linkcard__meta">
                        Vence el {longDate(link.endsOn)} · {link.itemCount === 1 ? '1 producto' : `${link.itemCount} productos`}
                      </p>
                    </div>
                    <IconButton icon="edit" label={`Editar el link “${link.occasion}”`} onClick={() => navigate(`/compartir/${link.id}`)} />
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
          <>
            {links.length > 0 && <h2 className="ws-fieldset__title ws-links__new">Nuevo link</h2>}
            <LinkForm
              key={createdId}
              sections={list.sections}
              items={list.items}
              submitLabel="Crear y copiar link"
              busyLabel="Creando…"
              onSubmit={create}
            />
          </>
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
