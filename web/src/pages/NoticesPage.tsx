import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Icon, type IconName } from '../components/atoms';
import { AppBar, AppLoader, ListSkeleton } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import { timeAgo, timeAgoShort, type Notice } from '../lib/friends';
import { longDate } from '../lib/exchanges';
import { isFirstLoad } from '../lib/loading';
import { useUnread } from '../notices/UnreadContext';

// Texto, ícono y acción de cada aviso. Los de regalo nunca dicen quién (CLAUDE.md).
type Tone = 'gift' | 'friend' | 'neutral';

function describe(n: Notice): { icon: IconName; tone: Tone; text: string; action?: { to: string; label: string } } {
  switch (n.type) {
    case 'gift_received':
      return { icon: 'gift', tone: 'gift', text: `Alguien te regaló “${n.title ?? 'un producto'}”`, action: { to: '/', label: 'Ver en mi lista' } };
    case 'friend_accepted':
      return {
        icon: 'users',
        tone: 'friend',
        text: `@${n.handle} aceptó tu solicitud`,
        action: n.handle ? { to: `/amigos/${n.handle}`, label: 'Ver su lista' } : undefined,
      };
    case 'exchange_added':
      return {
        icon: 'dice',
        tone: 'friend',
        text: `@${n.handle} te sumó al amigo invisible “${n.name}”`,
        action: n.exchangeId ? { to: `/amigo-invisible/${n.exchangeId}`, label: 'Ver a quién le regalás' } : undefined,
      };
    case 'exchange_cancelled':
      return { icon: 'dice', tone: 'neutral', text: `@${n.handle} canceló el amigo invisible “${n.name}”` };
    case 'friend_request':
      return { icon: 'users', tone: 'friend', text: `@${n.handle} quiere ser tu amigo`, action: { to: '/amigos', label: 'Responder' } };
    case 'link_expiring':
      return {
        icon: 'clock',
        tone: 'neutral',
        text: `Tu link “${n.name}” vence el ${n.endsOn ? longDate(n.endsOn) : 'pronto'}`,
        action: { to: '/compartir', label: 'Ver mis links' },
      };
    case 'link_settled':
      return {
        icon: 'gift',
        tone: 'gift',
        text: `Terminó tu link “${n.name}”: te regalaron ${n.count === 1 ? '1 producto' : `${n.count} productos`}`,
        action: { to: '/', label: 'Ver en mi lista' },
      };
    case 'link_completed':
      return {
        icon: 'gift',
        tone: 'gift',
        text: `Te regalaron todos los artículos de la lista “${n.name}”`,
        action: { to: '/', label: 'Ver en mi lista' },
      };
    default:
      return { icon: 'bell', tone: 'neutral', text: 'Tenés un aviso nuevo' };
  }
}

// Avisos (SPEC § Pantallas 8). Al abrirse quedan leídos; los nuevos se marcan hasta salir.
export function NoticesPage() {
  const [notices, setNotices] = useState<Notice[]>();
  const [error, setError] = useState<string>();
  const [first] = useState(isFirstLoad);
  const { clear } = useUnread();

  async function load() {
    setError(undefined);
    try {
      const res = await api<{ notices: Notice[] }>('/notices');
      setNotices(res.notices);
      if (res.notices.some((n) => !n.read)) {
        await api('/notices/read', { method: 'POST' });
        clear();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos cargar tus avisos.');
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ScreenTemplate appBar={<AppBar root title="Avisos" />}>
      {error && (
        <div className="ws-screen__pad">
          <div className="ws-alert" role="alert">
            {error}
          </div>
          <Button onClick={load}>Probar de nuevo</Button>
        </div>
      )}

      {!notices && !error && (first ? <AppLoader /> : <ListSkeleton view="list" label="Cargando tus avisos" />)}

      {notices && notices.length === 0 && (
        <div className="ws-empty">
          <strong>No tenés avisos</strong>
          <span>Acá te avisamos cuando alguien te regale algo y cuando acepten tu solicitud.</span>
        </div>
      )}

      {notices && notices.length > 0 && (
        <ul className="ws-screen__pad ws-notices">
          {notices.map((n) => {
            const { icon, tone, text, action } = describe(n);
            return (
              <li key={n.id} className={`ws-notice-row ws-notice-row--${tone}${n.read ? '' : ' ws-notice-row--new'}`}>
                <span className="ws-notice-row__icon" aria-hidden="true">
                  <Icon name={icon} size={24} />
                </span>
                <div className="ws-notice-row__body">
                  <span className="ws-notice-row__text">
                    {!n.read && <span className="ws-sr-only">Nuevo: </span>}
                    {text}
                  </span>
                  <span className="ws-notice-row__time">
                    {timeAgo(n.createdAt)}
                    {!n.read && (
                      <span className="ws-notice-row__new" aria-hidden="true">
                        Nuevo
                      </span>
                    )}
                  </span>
                </div>
                {/* En el teléfono la hora va corta, arriba a la derecha. */}
                <span className="ws-notice-row__when">{timeAgoShort(n.createdAt)}</span>
                {action && (
                  <Link className="ws-notice-row__action" to={action.to}>
                    {action.label}
                    <Icon name="right" size={16} />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </ScreenTemplate>
  );
}
