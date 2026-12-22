import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button, Icon, IconButton } from '../components/atoms';
import { ConfirmDialog, SectionHeader, Toast } from '../components/molecules';
import { AppBar, FriendItemCard, ListSkeleton } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import { longDate } from '../lib/exchanges';
import type { FriendItem, FriendItemState } from '../lib/friends';
import type { SharedList } from '../lib/links';

// /l/:token (SPEC § Pantallas 4): la lista vista desde un link temporal. Se mira sin cuenta; para
// tomar o liberar un producto hay que entrar, y solo libera quien lo tomó.
export function SharedListPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [data, setData] = useState<SharedList>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [releasing, setReleasing] = useState<FriendItem>();
  const [toast, setToast] = useState<string>();
  const closeToast = useCallback(() => setToast(undefined), []);
  const path = `/shared/${encodeURIComponent(token)}`;

  const load = useCallback(async () => {
    setError(undefined);
    try {
      setData(await api<SharedList>(path));
    } catch (err) {
      setData(undefined);
      setError(err instanceof ApiError ? err.message : 'No pudimos cargar la lista.');
    }
  }, [path]);

  useEffect(() => {
    void load();
  }, [load]);

  const here = encodeURIComponent(`/l/${token}`);
  const signIn = () => navigate(user ? `/elegir-usuario?next=${here}` : `/entrar?next=${here}`);

  const setState = (id: string, state: FriendItemState) =>
    setData((d) => d && { ...d, items: d.items.map((i) => (i.id === id ? { ...i, state } : i)) });

  // Si el estado cambió mientras mirabas (lo tomó otra persona, terminó el link), se vuelve a leer.
  async function failed(err: unknown) {
    if (err instanceof ApiError && err.status === 401) {
      signIn();
      return;
    }
    if (err instanceof ApiError && err.status > 0) await load();
    setToast(err instanceof ApiError ? err.message : 'Algo falló. Probá de nuevo.');
  }

  async function take(item: FriendItem) {
    if (!user?.handle) {
      signIn();
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ state: FriendItemState; ended: boolean }>(`${path}/items/${item.id}/claim`, { method: 'POST' });
      if (res.ended) {
        await load();
        setToast('Listo: era lo último que quedaba, así que el link terminó.');
      } else {
        setState(item.id, res.state);
        setToast('Listo: figura “Tomado” para los demás. Si cambiás de idea, liberalo.');
      }
    } catch (err) {
      await failed(err);
    } finally {
      setBusy(false);
    }
  }

  async function release(item: FriendItem) {
    setBusy(true);
    try {
      const res = await api<{ state: FriendItemState }>(`${path}/items/${item.id}/claim`, { method: 'DELETE' });
      setState(item.id, res.state);
      setToast(`Liberado: “${item.title}” vuelve a estar libre para los demás.`);
    } catch (err) {
      await failed(err);
    } finally {
      setBusy(false);
      setReleasing(undefined);
    }
  }

  const groups = data
    ? [
        ...data.sections.map((s) => ({ id: s.id, title: s.name, section: s, items: data.items.filter((i) => i.sectionId === s.id) })),
        { id: 'sin-seccion', title: 'Sin sección', section: undefined, items: data.items.filter((i) => i.sectionId === null) },
      ].filter((g) => g.items.length > 0)
    : [];
  const canAct = data && !data.ended && !data.isOwner && !loading;
  const back = data?.isOwner ? '/compartir' : '/';

  return (
    <ScreenTemplate
      tabs={false}
      appBar={
        user?.handle && (
          <AppBar
            start={<IconButton icon="back" label={data?.isOwner ? 'Volver a mis links' : 'Ir a Mi lista'} onClick={() => navigate(back)} />}
          />
        )
      }
      footer={
        canAct && !user ? (
          <div className="ws-shared__signin">
            <span className="ws-helper">Para marcar un regalo, entrá o creá tu cuenta.</span>
            <Button variant="primary" full onClick={signIn}>
              Entrar o crear cuenta
            </Button>
          </div>
        ) : undefined
      }
      overlay={toast ? <Toast onClose={closeToast}>{toast}</Toast> : undefined}
    >
      {error && (
        <div className="ws-screen__pad">
          <div className="ws-alert" role="alert">
            {error}
          </div>
          <Button onClick={load}>Probar de nuevo</Button>
        </div>
      )}

      {!data && !error && <ListSkeleton view="list" label="Cargando la lista" />}

      {data && (
        <div className="ws-screen__pad">
          <div>
            <h1 className="ws-shared__name">
              @{data.owner.handle} compartió su lista <i>{data.occasion}</i> con vos
            </h1>
            <p className="ws-exchange__meta">
              <Icon name="clock" size={14} />
              {data.ended ? 'Terminó' : `Vence el ${longDate(data.endsOn)}`}
            </p>
          </div>
          {data.isOwner && !data.ended && (
            <div className="ws-notice">
              <Icon name="eye" size={20} />
              <span>
                Así ven tu lista. Quien tenga cuenta puede tocar “Lo voy a comprar”. Si alguien ya tomó algo, acá no te lo mostramos.
              </span>
            </div>
          )}
        </div>
      )}

      {data?.ended && (
        <div className="ws-empty">
          <strong>Este link ya terminó</strong>
          <span>{data.items.length > 0 ? 'Esto es lo que tomaste vos.' : 'Si te hace falta, pedile uno nuevo a quien te lo mandó.'}</span>
        </div>
      )}

      {data && !data.ended && data.items.length === 0 && (
        <div className="ws-empty">
          <span>No quedan productos en esta lista.</span>
        </div>
      )}

      {groups.map((group) => (
        <section key={group.id} className="ws-screen__pad ws-group" aria-labelledby={`grupo-${group.id}`}>
          <SectionHeader id={`grupo-${group.id}`} title={group.title} count={group.items.length} />
          <div className="ws-items">
            {group.items.map((item) => (
              <FriendItemCard
                key={item.id}
                item={item}
                section={group.section}
                canConfirm={false}
                busy={busy}
                onAction={canAct ? () => take(item) : undefined}
                onRelease={canAct ? () => setReleasing(item) : undefined}
              />
            ))}
          </div>
        </section>
      ))}

      {releasing && (
        <ConfirmDialog
          title={`¿Liberar “${releasing.title}”?`}
          text="Vuelve a quedar libre y cualquiera que tenga el link lo puede tomar. No le avisamos nada a nadie."
          confirmLabel="Liberar"
          busy={busy}
          onConfirm={() => release(releasing)}
          onCancel={() => setReleasing(undefined)}
        />
      )}
    </ScreenTemplate>
  );
}
