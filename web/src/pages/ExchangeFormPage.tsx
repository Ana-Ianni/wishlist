import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Icon, IconButton } from '../components/atoms';
import { Field, SelectField } from '../components/molecules';
import { AppBar, AppLoader, FormSkeleton } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import { isoFromToday, MAX_DAYS, MIN_PARTICIPANTS, type Exchange } from '../lib/exchanges';
import type { FriendsData } from '../lib/friends';
import { isFirstLoad } from '../lib/loading';

// Desde cuántos amigos aparece el buscador de participantes.
const SEARCH_FROM = 6;

const CURRENCIES = [
  { value: 'ARS', label: '$ Pesos' },
  { value: 'USD', label: 'US$ Dólares' },
  { value: 'EUR', label: '€ Euros' },
];

interface Failure {
  message: string;
  field?: string;
}

const failureOf = (err: unknown): Failure =>
  err instanceof ApiError ? { message: err.message, field: err.field } : { message: 'Algo falló. Probá de nuevo.' };

// /amigo-invisible/nuevo y /amigo-invisible/:id/editar. Crear sortea en el momento; editar solo
// cambia nombre, fecha y límite de precio (los participantes y el sorteo quedan como están).
export function ExchangeFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [first] = useState(isFirstLoad);
  const [friends, setFriends] = useState<string[]>();
  const [current, setCurrent] = useState<Exchange>();
  const [loadError, setLoadError] = useState<string>();

  const [name, setName] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [limit, setLimit] = useState('');
  const [currency, setCurrency] = useState('ARS');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [failure, setFailure] = useState<Failure>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (editing) {
      api<{ exchange: Exchange }>(`/exchanges/${id}`)
        .then(({ exchange }) => {
          if (!exchange.isCreator) {
            navigate(`/amigo-invisible/${id}`, { replace: true });
            return;
          }
          setCurrent(exchange);
          setName(exchange.name);
          setEndsOn(exchange.endsOn);
          setLimit(exchange.priceLimit === null ? '' : String(exchange.priceLimit));
          setCurrency(exchange.currency);
        })
        .catch((err) => setLoadError(failureOf(err).message));
    } else {
      api<FriendsData>('/friends')
        .then((data) => setFriends(data.friends.map((f) => f.handle)))
        .catch((err) => setLoadError(failureOf(err).message));
    }
  }, [editing, id, navigate]);

  const toggle = (handle: string) =>
    setPicked((set) => {
      const next = new Set(set);
      if (next.has(handle)) next.delete(handle);
      else next.add(handle);
      return next;
    });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(undefined);
    if (!editing && picked.size + 1 < MIN_PARTICIPANTS) {
      setFailure({ message: `Elegí al menos ${MIN_PARTICIPANTS - 1} amigos: con menos se sabe quién te tocó.`, field: 'participants' });
      return;
    }
    setBusy(true);
    const body = { name, endsOn, priceLimit: limit.trim() === '' ? null : limit.trim(), currency };
    try {
      if (editing) {
        await api(`/exchanges/${id}`, { method: 'PATCH', body });
        navigate(`/amigo-invisible/${id}`, { replace: true });
      } else {
        const res = await api<{ id: string }>('/exchanges', { method: 'POST', body: { ...body, participants: [...picked] } });
        navigate(`/amigo-invisible/${res.id}`, { replace: true });
      }
    } catch (err) {
      setFailure(failureOf(err));
      setBusy(false);
    }
  }

  const needle = query.trim().replace(/^@/, '').toLowerCase();
  const shown = friends?.filter((h) => h.includes(needle));

  const errorFor = (field: string) => (failure?.field === field ? failure.message : undefined);
  const ready = editing ? current : friends;

  return (
    <ScreenTemplate
      tabs={false}
      appBar={
        <AppBar
          title={editing ? 'Editar amigo invisible' : 'Nuevo amigo invisible'}
          start={<IconButton icon="close" label="Cerrar sin guardar" onClick={() => navigate(-1)} />}
        />
      }
    >
      <div className="ws-screen__pad ws-screen__pad--fill">
        {loadError && (
          <>
            <div className="ws-alert" role="alert">
              {loadError}
            </div>
            <Button onClick={() => navigate('/amigos', { replace: true })}>Volver a Amigos</Button>
          </>
        )}
        {!loadError && !ready && (first ? <AppLoader /> : <FormSkeleton fields={4} label="Cargando" />)}

        {!loadError && ready && (
          <form className="ws-form ws-fillform" onSubmit={submit} noValidate>
            {failure && !failure.field && (
              <div className="ws-alert" role="alert">
                {failure.message}
              </div>
            )}

            <Field
              label="Nombre"
              name="name"
              required
              maxLength={40}
              placeholder="Ej.: Navidad con amigas"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errorFor('name')}
            />

            {/* TODO: usar el calendario propio de la app (el mismo del link temporal y del cumpleaños
                del perfil) cuando exista. Mientras tanto, el selector de fecha del navegador. */}
            <Field
              label="Termina el"
              name="endsOn"
              type="date"
              required
              min={isoFromToday(0)}
              max={isoFromToday(MAX_DAYS)}
              value={endsOn}
              onChange={(e) => setEndsOn(e.target.value)}
              helper="Hasta ese día cada uno ve a quién le regala."
              error={errorFor('endsOn')}
            />

            <div className="ws-pricerow">
              <Field
                label="Límite de precio (opcional)"
                name="priceLimit"
                inputMode="decimal"
                placeholder={currency === 'ARS' ? 'Ej.: 20000' : 'Ej.: 50'}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                helper="En la lista de quien te toca, se filtra lo que entra."
                error={errorFor('priceLimit')}
              />
              <SelectField
                label="Moneda"
                name="currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                options={CURRENCIES}
              />
            </div>

            {editing && current ? (
              <div className="ws-fieldset">
                <h2 className="ws-fieldset__title">Participantes ({current.participants.length})</h2>
                <ul className="ws-chips" aria-label="Participantes">
                  {current.participants.map((p) => (
                    <li key={p.handle} className="ws-chip">
                      {p.isYou ? 'Vos' : `@${p.handle}`}
                    </li>
                  ))}
                </ul>
                <p className="ws-helper">Los participantes y el sorteo no cambian.</p>
              </div>
            ) : (
              <fieldset className="ws-fieldset" aria-describedby="participantes-ayuda">
                <legend className="ws-fieldset__title">
                  Participantes <span className="ws-muted">· {picked.size + 1} (mínimo {MIN_PARTICIPANTS})</span>
                </legend>
                {friends && friends.length === 0 ? (
                  <p className="ws-helper">Para armar un amigo invisible necesitás amigos. Buscalos en Amigos por su @usuario.</p>
                ) : (
                  <>
                    {friends && friends.length >= SEARCH_FROM && (
                      <label className="ws-search">
                        <Icon name="search" size={20} />
                        <span className="ws-sr-only">Buscar entre tus amigos</span>
                        <input
                          type="search"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Buscar amigo"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                        />
                      </label>
                    )}
                    <ul className="ws-picklist">
                      <li className="ws-check ws-check--fixed">
                        <span className="ws-avatar" aria-hidden="true">
                          V
                        </span>
                        <span className="ws-picklist__name">Vos</span>
                        <span className="ws-muted">siempre</span>
                      </li>
                      {shown?.map((handle) => (
                        <li key={handle}>
                          <label className="ws-check">
                            <span className="ws-avatar" aria-hidden="true">
                              {handle.charAt(0).toUpperCase()}
                            </span>
                            <span className="ws-picklist__name">@{handle}</span>
                            <input
                              type="checkbox"
                              aria-label={`Sumar a @${handle}`}
                              checked={picked.has(handle)}
                              onChange={() => toggle(handle)}
                            />
                          </label>
                        </li>
                      ))}
                      {shown && shown.length === 0 && (
                        <li className="ws-picklist__empty">No tenés amigos con “{query.trim()}”.</li>
                      )}
                    </ul>
                  </>
                )}
                {errorFor('participants') && (
                  <p className="ws-error" role="alert">
                    {errorFor('participants')}
                  </p>
                )}
                <p id="participantes-ayuda" className="ws-helper">
                  Cada uno ve solo a quién le regala. Nadie sabe quién le regala a quién, ni vos.
                </p>
              </fieldset>
            )}

            <div className="ws-formfooter ws-formfooter--stack">
              <Button type="submit" variant="primary" full disabled={busy}>
                {busy ? (editing ? 'Guardando…' : 'Sorteando…') : editing ? 'Guardar cambios' : 'Sortear'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </ScreenTemplate>
  );
}
