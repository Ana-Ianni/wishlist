import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Icon, IconButton } from '../components/atoms';
import { ConfirmDialog, SectionHeader, Toast } from '../components/molecules';
import { AppBar, AppLoader, BottomSheet, FriendItemCard, ListSkeleton, SectionPills } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import type { FriendItem, FriendItemState, FriendList } from '../lib/friends';
import type { Section } from '../lib/list';
import { isFirstLoad } from '../lib/loading';
import { limitLabel, shortDate, withinLimit } from '../lib/exchanges';

// Lista de un amigo (SPEC § Pantallas 6 y 7): pills de sección, "Lo voy a comprar" con la hoja
// "¿Ya lo compraste?" y "Ya lo compré" sobre lo que reservaste.
export function FriendListPage() {
  const { handle = '' } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selected = params.get('seccion');
  // Si llegás desde un amigo invisible, su id: para volver y para el filtro de precio.
  const evento = params.get('evento');
  const [filterOn, setFilterOn] = useState(true);
  const [data, setData] = useState<FriendList>();
  const [error, setError] = useState<string>();
  const [first] = useState(isFirstLoad);
  const [sheetItem, setSheetItem] = useState<FriendItem>();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string>();
  const [releasing, setReleasing] = useState<FriendItem>();
  const [unfriending, setUnfriending] = useState(false);
  const closeToast = useCallback(() => setToast(undefined), []);
  const closeSheet = useCallback(() => setSheetItem(undefined), []);

  useEffect(() => {
    setData(undefined);
    setError(undefined);
    api<FriendList>(`/friends/${encodeURIComponent(handle)}/list`)
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'No pudimos cargar la lista.'));
  }, [handle]);

  // Solo las secciones con productos: las vacías no le sirven a quien regala.
  // Límite de precio del amigo invisible en el que le regalás (el del link, o el primero que tenga).
  const limited = useMemo(() => {
    const withLimit = (data?.exchanges ?? []).filter((e) => e.priceLimit !== null);
    return withLimit.find((e) => e.id === evento) ?? withLimit[0];
  }, [data, evento]);
  const viaExchange = data?.access === 'exchange' ? (data.exchanges.find((e) => e.id === evento) ?? data.exchanges[0]) : undefined;

  const visible = useMemo(() => {
    if (!data) return [];
    if (!limited || !filterOn) return data.items;
    return data.items.filter((i) => withinLimit(i, limited.priceLimit!, limited.currency));
  }, [data, limited, filterOn]);

  const sections = useMemo(
    () => (data ? data.sections.filter((s) => visible.some((i) => i.sectionId === s.id)) : []),
    [data, visible],
  );

  const groups = useMemo(() => {
    if (!data) return [];
    const list: { id: string; title: string; section?: Section; items: FriendItem[] }[] = sections
      .filter((s) => selected === null || s.id === selected)
      .map((s) => ({ id: s.id, title: s.name, section: s, items: visible.filter((i) => i.sectionId === s.id) }));
    const loose = visible.filter((i) => i.sectionId === null);
    if (selected === null && loose.length > 0) list.push({ id: 'sin-seccion', title: 'Sin sección', items: loose });
    return list;
  }, [data, visible, sections, selected]);

  const setState = (id: string, state: FriendItemState) =>
    setData((d) => d && { ...d, items: d.items.map((i) => (i.id === id ? { ...i, state } : i)) });

  async function claim(item: FriendItem, status: 'reserved' | 'gifted') {
    setBusy(true);
    try {
      const res = await api<{ state: FriendItemState }>(`/friends/items/${item.id}/claim`, {
        method: 'POST',
        body: { status },
      });
      setState(item.id, res.state);
      setToast(
        status === 'gifted'
          ? `@${handle} va a ver “Alguien te regaló ${item.title}”. No dice quién.`
          : `Listo: queda como “Tomado” para los demás. A @${handle} no le avisamos nada.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setState(item.id, 'taken');
      setToast(err instanceof ApiError ? err.message : 'No pudimos marcarlo. Probá de nuevo.');
    } finally {
      setBusy(false);
      setSheetItem(undefined);
    }
  }

  async function release(item: FriendItem) {
    setBusy(true);
    try {
      const res = await api<{ state: FriendItemState }>(`/friends/items/${item.id}/claim`, { method: 'DELETE' });
      setState(item.id, res.state);
      setToast(`Liberado: “${item.title}” vuelve a estar libre para los demás.`);
    } catch (err) {
      setToast(err instanceof ApiError ? err.message : 'No pudimos liberarlo. Probá de nuevo.');
    } finally {
      setBusy(false);
      setReleasing(undefined);
    }
  }

  async function unfriend() {
    setBusy(true);
    try {
      await api(`/friends/${encodeURIComponent(handle)}`, { method: 'DELETE' });
      navigate('/amigos', { replace: true, state: { toast: `Listo: @${handle} ya no está en tus amigos. No le avisamos.` } });
    } catch (err) {
      setBusy(false);
      setUnfriending(false);
      setToast(err instanceof ApiError ? err.message : 'No pudimos hacerlo. Probá de nuevo.');
    }
  }

  const select = (id: string | null) =>
    setParams({ ...(id ? { seccion: id } : {}), ...(evento ? { evento } : {}) }, { replace: true });
  const back = () => navigate(evento ? `/amigo-invisible/${evento}` : '/amigos');
  const hidden = data ? data.items.length - visible.length : 0;

  return (
    <ScreenTemplate
      appBar={
        <AppBar
          title={`@${handle}`}
          start={<IconButton icon="back" label={evento ? 'Volver al amigo invisible' : 'Volver a Amigos'} onClick={back} />}
        />
      }
      overlay={toast ? <Toast onClose={closeToast}>{toast}</Toast> : undefined}
    >
      {error && (
        <div className="ws-screen__pad">
          <div className="ws-alert" role="alert">
            {error}
          </div>
          <Button onClick={() => navigate('/amigos')}>Volver a Amigos</Button>
        </div>
      )}

      {!data && !error && (first ? <AppLoader /> : <ListSkeleton view="list" label={`Cargando la lista de @${handle}`} />)}

      {data && data.items.length === 0 && (
        <div className="ws-empty">
          <strong>@{handle} todavía no sumó productos</strong>
          <span>Cuando agregue algo a su lista, lo vas a ver acá.</span>
        </div>
      )}

      {data && (viaExchange || limited) && (
        <div className="ws-screen__pad">
          {viaExchange && (
            <div className="ws-notice">
              <Icon name="dice" size={20} />
              <span>
                Ves esta lista por el amigo invisible <strong>“{viaExchange.name}”</strong>, hasta el {shortDate(viaExchange.endsOn)}. @{handle} no sabe que te tocó.
              </span>
            </div>
          )}
          {limited && data.items.length > 0 && (
            <div className="ws-limitbar">
              <button type="button" className="ws-limitchip" aria-pressed={filterOn} onClick={() => setFilterOn((on) => !on)}>
                {filterOn && <Icon name="check" size={16} />}
                {limitLabel(limited.priceLimit!, limited.currency)}
              </button>
              {filterOn && hidden > 0 && (
                <span className="ws-helper">
                  {hidden === 1
                    ? 'Ocultamos 1 producto más caro, sin precio o en otra moneda.'
                    : `Ocultamos ${hidden} productos más caros, sin precio o en otra moneda.`}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {data && data.items.length > 0 && visible.length === 0 && (
        <div className="ws-empty">
          <strong>Nada entra en el límite</strong>
          <span>Sacá el filtro para ver toda la lista.</span>
        </div>
      )}

      {data && visible.length > 0 && (
        <>
          {sections.length > 0 && <SectionPills sections={sections} selected={selected} onSelect={select} />}
          {groups.map((group) => (
            <section key={group.id} className="ws-screen__pad ws-group" aria-labelledby={`grupo-${group.id}`}>
              <SectionHeader id={`grupo-${group.id}`} title={group.title} count={group.items.length} />
              <div className="ws-items">
                {group.items.map((item) => (
                  <FriendItemCard
                    key={item.id}
                    item={item}
                    section={group.section}
                    onAction={() => setSheetItem(item)}
                    onRelease={() => setReleasing(item)}
                  />
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      {data?.access === 'friend' && (
        <div className="ws-screen__pad ws-unfriend">
          <Button variant="danger-ghost" size="sm" onClick={() => setUnfriending(true)}>
            Desamigarme de @{handle}
          </Button>
        </div>
      )}

      {releasing && (
        <ConfirmDialog
          title={`¿Liberar “${releasing.title}”?`}
          text="Vuelve a quedar libre y cualquier amigo lo puede tomar. No le avisamos nada a nadie."
          confirmLabel="Liberar"
          busy={busy}
          onConfirm={() => release(releasing)}
          onCancel={() => setReleasing(undefined)}
        />
      )}

      {unfriending && (
        <ConfirmDialog
          title={`¿Desamigarte de @${handle}?`}
          text={`Dejan de ver la lista del otro. Lo que tenías reservado acá se libera (lo que ya regalaste queda). A @${handle} no le avisamos; para volver a ser amigos, alguno manda otra solicitud.`}
          confirmLabel="Desamigarme"
          busy={busy}
          onConfirm={unfriend}
          onCancel={() => setUnfriending(false)}
        />
      )}

      {sheetItem && (
        <BottomSheet title="¿Ya lo compraste?" subtitle={sheetItem.title} onClose={closeSheet}>
          <div className="ws-sheet__option">
            <Button variant="primary" full onClick={() => claim(sheetItem, 'gifted')} disabled={busy}>
              Ya lo compré
            </Button>
            <p className="ws-helper">Le avisamos que alguien le regaló esto. No decimos quién.</p>
          </div>
          {sheetItem.state === 'free' && (
            <div className="ws-sheet__option">
              <Button full onClick={() => claim(sheetItem, 'reserved')} disabled={busy}>
                Solo lo reservo
              </Button>
              <p className="ws-helper">Queda como “Tomado” para los demás. No se avisa todavía.</p>
            </div>
          )}
          <Button variant="link" onClick={closeSheet}>
            Cancelar
          </Button>
        </BottomSheet>
      )}
    </ScreenTemplate>
  );
}
