import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { shortDate, type Exchange } from '../lib/exchanges';
import { Button, Icon, IconButton } from '../components/atoms';
import { PersonRow, Toast } from '../components/molecules';
import { AppBar, AppLoader, ListSkeleton } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import type { FriendsData, Relation } from '../lib/friends';
import { isFirstLoad } from '../lib/loading';

interface SearchResult {
  handle: string;
  relation: Relation;
}

const message = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

// Amigos (SPEC § Pantallas 5): buscar por @usuario y solicitar, solicitudes recibidas, amigos.
export function FriendsPage() {
  const [data, setData] = useState<FriendsData>();
  const [error, setError] = useState<string>();
  const [first] = useState(isFirstLoad);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<SearchResult | null>();
  const [searchError, setSearchError] = useState<string>();
  const [busy, setBusy] = useState<string>();
  // Mensaje que deja otra pantalla al volver acá (por ejemplo, después de desamigarse).
  const location = useLocation();
  const navigate = useNavigate();
  const [toast, setToast] = useState<string | undefined>((location.state as { toast?: string } | null)?.toast);
  const closeToast = useCallback(() => setToast(undefined), []);
  useEffect(() => {
    // Se limpia del historial para que no reaparezca al recargar.
    if (location.state) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  const [exchanges, setExchanges] = useState<Exchange[]>([]);

  async function load() {
    setError(undefined);
    // Los amigos invisibles no frenan la pantalla: si fallan, la card no aparece.
    api<{ exchanges: Exchange[] }>('/exchanges')
      .then((res) => setExchanges(res.exchanges))
      .catch(() => undefined);
    try {
      setData(await api<FriendsData>('/friends'));
    } catch (err) {
      setError(message(err, 'No pudimos cargar tus amigos.'));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function search(event: FormEvent) {
    event.preventDefault();
    const handle = query.trim().replace(/^@/, '');
    setSearchError(undefined);
    if (!handle) {
      setSearchError('Escribí el @usuario de tu amigo.');
      return;
    }
    setBusy('search');
    try {
      const res = await api<{ user: SearchResult | null }>(`/friends/search?handle=${encodeURIComponent(handle)}`);
      setResult(res.user);
    } catch (err) {
      setSearchError(message(err, 'No pudimos buscar. Probá de nuevo.'));
    } finally {
      setBusy(undefined);
    }
  }

  async function request(handle: string) {
    setBusy(`req-${handle}`);
    try {
      const res = await api<{ relation: Relation }>('/friends/requests', { method: 'POST', body: { handle } });
      setResult({ handle, relation: res.relation });
      await load();
    } catch (err) {
      setSearchError(message(err, 'No pudimos mandar la solicitud.'));
    } finally {
      setBusy(undefined);
    }
  }

  async function answer(id: string, action: 'accept' | 'reject') {
    setBusy(id);
    try {
      await api(`/friends/requests/${id}/${action}`, { method: 'POST' });
      await load();
    } catch (err) {
      setError(message(err, 'No pudimos responder la solicitud.'));
    } finally {
      setBusy(undefined);
    }
  }

  const resultAction = (r: SearchResult) => {
    switch (r.relation) {
      case 'none':
        return (
          <Button size="sm" onClick={() => request(r.handle)} disabled={busy === `req-${r.handle}`}>
            Solicitar
          </Button>
        );
      case 'incoming':
        return (
          <Button variant="primary" size="sm" onClick={() => request(r.handle)} disabled={busy === `req-${r.handle}`}>
            Aceptar
          </Button>
        );
      case 'requested':
        return (
          <span className="ws-person__state">
            <Icon name="check" size={16} />
            Enviada
          </span>
        );
      default:
        return null;
    }
  };

  const resultDetail: Record<Relation, string> = {
    none: 'Solo ves el usuario hasta que acepte',
    requested: 'Te avisamos cuando acepte',
    incoming: 'Te mandó una solicitud',
    friends: 'Ya son amigos',
    self: 'Ese sos vos',
  };

  return (
    <ScreenTemplate
      appBar={
        <AppBar
          root
          title="Amigos"
          end={<IconButton icon="dice" label="Nuevo amigo invisible" onClick={() => navigate('/amigo-invisible/nuevo')} />}
        />
      }
      overlay={toast ? <Toast onClose={closeToast}>{toast}</Toast> : undefined}
    >
      <div className="ws-screen__pad ws-friends">
        <form className="ws-friends__search" onSubmit={search} role="search" noValidate>
          <label className="ws-search">
            <Icon name="search" size={20} />
            <span className="ws-sr-only">Buscar por usuario</span>
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setResult(undefined);
                setSearchError(undefined);
              }}
              placeholder="@usuario"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={21}
              aria-invalid={searchError ? true : undefined}
              aria-describedby={searchError ? 'buscar-error' : undefined}
            />
          </label>
          <Button type="submit" variant="primary" disabled={busy === 'search'}>
            Buscar
          </Button>
        </form>
        {searchError && (
          <p id="buscar-error" className="ws-error" role="alert">
            {searchError}
          </p>
        )}
        <div role="status" className="ws-friends__result">
          {result === null && <p className="ws-helper">No encontramos a nadie con ese usuario. Revisá cómo se escribe.</p>}
          {result &&
            (result.relation === 'friends' ? (
              <PersonRow handle={result.handle} detail={resultDetail.friends} to={`/amigos/${result.handle}`} />
            ) : (
              <PersonRow handle={result.handle} detail={resultDetail[result.relation]}>
                {resultAction(result)}
              </PersonRow>
            ))}
        </div>

        {exchanges.length > 0 && (
          <ul className="ws-exchanges" aria-label="Amigos invisibles">
            {exchanges.map((ex) => (
              <li key={ex.id}>
                <Link className="ws-exchangecard" to={`/amigo-invisible/${ex.id}`}>
                  <span className="ws-exchangecard__icon" aria-hidden="true">
                    <Icon name="dice" size={24} />
                  </span>
                  <span className="ws-exchangecard__body">
                    <span className="ws-exchangecard__name">{ex.name}</span>
                    <span className="ws-exchangecard__meta">Amigo invisible · hasta el {shortDate(ex.endsOn)}</span>
                    <span className="ws-exchangecard__cta">
                      Ver a quién le regalás
                      <Icon name="right" size={14} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && (
        <div className="ws-screen__pad">
          <div className="ws-alert" role="alert">
            {error}
          </div>
          <Button onClick={load}>Probar de nuevo</Button>
        </div>
      )}

      {!data && !error && (first ? <AppLoader /> : <ListSkeleton view="list" label="Cargando tus amigos" />)}

      {data && data.incoming.length > 0 && (
        <section className="ws-screen__pad ws-group" aria-labelledby="solicitudes">
          <h2 id="solicitudes" className="ws-eyebrow ws-grouptitle">
            Solicitudes<span className="ws-count">{data.incoming.length}</span>
          </h2>
          {data.incoming.map((r) => (
            <PersonRow key={r.id} handle={r.handle} detail="Quiere ser tu amigo">
              <Button variant="primary" size="sm" onClick={() => answer(r.id, 'accept')} disabled={busy === r.id}>
                Aceptar
              </Button>
              <IconButton
                icon="close"
                label={`Rechazar la solicitud de @${r.handle}`}
                onClick={() => answer(r.id, 'reject')}
                disabled={busy === r.id}
              />
            </PersonRow>
          ))}
        </section>
      )}

      {data && (
        <section className="ws-screen__pad ws-group" aria-labelledby="amigos">
          <h2 id="amigos" className="ws-eyebrow ws-grouptitle">
            Amigos<span className="ws-count">{data.friends.length}</span>
          </h2>
          {data.friends.length === 0 ? (
            <p className="ws-helper">
              Todavía no tenés amigos acá. Buscalos por su @usuario y mandales una solicitud: cuando acepten, ves su lista.
            </p>
          ) : (
            data.friends.map((f) => (
              <PersonRow
                key={f.handle}
                handle={f.handle}
                detail={f.itemCount === 1 ? '1 producto' : `${f.itemCount} productos`}
                to={`/amigos/${f.handle}`}
              />
            ))
          )}
          {data.outgoing.length > 0 && (
            <p className="ws-helper">
              Esperando respuesta: {data.outgoing.map((o) => `@${o.handle}`).join(', ')}.
            </p>
          )}
        </section>
      )}
    </ScreenTemplate>
  );
}
