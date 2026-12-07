import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, IconButton } from '../components/atoms';
import { SectionHeader, Toast } from '../components/molecules';
import { AppBar, AppLoader, BottomSheet, FriendItemCard, ListSkeleton, SectionPills } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import type { FriendItem, FriendItemState, FriendList } from '../lib/friends';
import type { Section } from '../lib/list';
import { isFirstLoad } from '../lib/loading';

// Lista de un amigo (SPEC § Pantallas 6 y 7): pills de sección, "Lo voy a comprar" con la hoja
// "¿Ya lo compraste?" y "Ya lo compré" sobre lo que reservaste.
export function FriendListPage() {
  const { handle = '' } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selected = params.get('seccion');
  const [data, setData] = useState<FriendList>();
  const [error, setError] = useState<string>();
  const [first] = useState(isFirstLoad);
  const [sheetItem, setSheetItem] = useState<FriendItem>();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string>();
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
  const sections = useMemo(
    () => (data ? data.sections.filter((s) => data.items.some((i) => i.sectionId === s.id)) : []),
    [data],
  );

  const groups = useMemo(() => {
    if (!data) return [];
    const list: { id: string; title: string; section?: Section; items: FriendItem[] }[] = sections
      .filter((s) => selected === null || s.id === selected)
      .map((s) => ({ id: s.id, title: s.name, section: s, items: data.items.filter((i) => i.sectionId === s.id) }));
    const loose = data.items.filter((i) => i.sectionId === null);
    if (selected === null && loose.length > 0) list.push({ id: 'sin-seccion', title: 'Sin sección', items: loose });
    return list;
  }, [data, sections, selected]);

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

  const select = (id: string | null) => setParams(id ? { seccion: id } : {}, { replace: true });

  return (
    <ScreenTemplate
      appBar={
        <AppBar
          title={`@${handle}`}
          start={<IconButton icon="back" label="Volver a Amigos" onClick={() => navigate('/amigos')} />}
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

      {data && data.items.length > 0 && (
        <>
          {sections.length > 0 && <SectionPills sections={sections} selected={selected} onSelect={select} />}
          {groups.map((group) => (
            <section key={group.id} className="ws-screen__pad ws-group" aria-labelledby={`grupo-${group.id}`}>
              <SectionHeader id={`grupo-${group.id}`} title={group.title} count={group.items.length} />
              <div className="ws-items">
                {group.items.map((item) => (
                  <FriendItemCard key={item.id} item={item} section={group.section} onAction={() => setSheetItem(item)} />
                ))}
              </div>
            </section>
          ))}
        </>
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
