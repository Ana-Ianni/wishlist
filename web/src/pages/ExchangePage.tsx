import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Icon, IconButton } from '../components/atoms';
import { ConfirmDialog } from '../components/molecules';
import { AppBar, AppLoader, FormSkeleton } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import { limitLabel, longDate, type Exchange } from '../lib/exchanges';
import { isFirstLoad } from '../lib/loading';

// /amigo-invisible/:id. Datos del evento, a quién le regalás (con acceso rápido a su lista) y los
// participantes. Quien lo creó puede editarlo o cancelarlo.
export function ExchangePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [first] = useState(isFirstLoad);
  const [exchange, setExchange] = useState<Exchange>();
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ exchange: Exchange }>(`/exchanges/${id}`)
      .then((res) => setExchange(res.exchange))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'No pudimos cargar el amigo invisible.'));
  }, [id]);

  async function cancel() {
    setBusy(true);
    try {
      await api(`/exchanges/${id}`, { method: 'DELETE' });
      navigate('/amigos', {
        replace: true,
        state: { toast: `Cancelaste “${exchange?.name}”. Les avisamos a los demás participantes.` },
      });
    } catch (err) {
      setBusy(false);
      setConfirming(false);
      setError(err instanceof ApiError ? err.message : 'No pudimos cancelarlo. Probá de nuevo.');
    }
  }

  return (
    <ScreenTemplate
      tabs={false}
      appBar={
        <AppBar
          title="Amigo invisible"
          start={<IconButton icon="back" label="Volver a Amigos" onClick={() => navigate('/amigos')} />}
          end={
            exchange?.isCreator && (
              <IconButton icon="edit" label="Editar el amigo invisible" onClick={() => navigate(`/amigo-invisible/${id}/editar`)} />
            )
          }
        />
      }
    >
      <div className="ws-screen__pad ws-screen__pad--fill ws-exchange">
        {error && (
          <>
            <div className="ws-alert" role="alert">
              {error}
            </div>
            {!exchange && <Button onClick={() => navigate('/amigos', { replace: true })}>Volver a Amigos</Button>}
          </>
        )}
        {!error && !exchange && (first ? <AppLoader /> : <FormSkeleton fields={3} label="Cargando el amigo invisible" />)}

        {exchange && (
          <>
            <div className="ws-exchange__head">
              <h2 className="ws-exchange__name">{exchange.name}</h2>
              <p className="ws-exchange__meta">
                <Icon name="calendar" size={14} />
                Termina el {longDate(exchange.endsOn)} · creado por {exchange.isCreator ? 'vos' : `@${exchange.creator.handle}`}
              </p>
              {exchange.priceLimit !== null && (
                <p className="ws-exchange__meta">{limitLabel(exchange.priceLimit, exchange.currency)} por regalo</p>
              )}
            </div>

            {exchange.recipient && (
              <section className="ws-exchange__giftee" aria-labelledby="te-toca">
                <p id="te-toca" className="ws-exchange__label">
                  Te toca regalarle a
                </p>
                <span className="ws-avatar ws-exchange__avatar" aria-hidden="true">
                  {exchange.recipient.handle.charAt(0).toUpperCase()}
                </span>
                <strong className="ws-exchange__handle">@{exchange.recipient.handle}</strong>
                <Link className="ws-exchange__cta" to={`/amigos/${exchange.recipient.handle}?evento=${exchange.id}`}>
                  Ver su lista
                  <Icon name="right" size={16} />
                </Link>
                {!exchange.recipient.isFriend && (
                  <p className="ws-exchange__note">No son amigos: ves su lista solo hasta que termine.</p>
                )}
              </section>
            )}

            <section className="ws-exchange__people" aria-labelledby="participantes">
              <h2 id="participantes" className="ws-eyebrow ws-grouptitle">
                Participantes<span className="ws-count">{exchange.participants.length}</span>
              </h2>
              <ul className="ws-chips">
                {exchange.participants.map((p) => (
                  <li key={p.handle} className="ws-chip">
                    {p.isYou ? 'Vos' : `@${p.handle}`}
                  </li>
                ))}
              </ul>
            </section>

            {exchange.isCreator && (
              <div className="ws-formfooter ws-formfooter--stack">
                <p className="ws-helper ws-exchange__only">Solo lo ve quien lo creó</p>
                <Button variant="danger-ghost" full onClick={() => setConfirming(true)}>
                  Cancelar el amigo invisible
                </Button>
              </div>
            )}

            {confirming && (
              <ConfirmDialog
                title={`¿Cancelar “${exchange.name}”?`}
                text="Se borra el sorteo y nadie va a ver más a quién le regalaba. Les avisamos a los demás participantes. No se puede deshacer."
                confirmLabel="Sí, cancelar"
                cancelLabel="Volver"
                busy={busy}
                onConfirm={cancel}
                onCancel={() => setConfirming(false)}
              />
            )}
          </>
        )}
      </div>
    </ScreenTemplate>
  );
}
