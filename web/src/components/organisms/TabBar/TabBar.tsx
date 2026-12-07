import { NavLink } from 'react-router-dom';
import { Badge, Icon, type IconName } from '../../atoms';
import { useUnread } from '../../../notices/UnreadContext';

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Mi lista', icon: 'list' },
  { to: '/amigos', label: 'Amigos', icon: 'users' },
  { to: '/avisos', label: 'Avisos', icon: 'bell' },
  { to: '/perfil', label: 'Perfil', icon: 'user' },
];

// El badge de Avisos sale del contexto de avisos sin leer (lo pide UnreadProvider, no la barra).
export function TabBar() {
  const { unread } = useUnread();
  return (
    <nav className="ws-tabbar" aria-label="Principal">
      {TABS.map((tab) => (
        // NavLink pone aria-current="page" en la pestaña activa.
        <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} className="ws-tab">
          <Icon name={tab.icon} />
          {tab.label}
          {tab.to === '/avisos' && <Badge count={unread} label={unread === 1 ? '1 aviso sin leer' : `${unread} avisos sin leer`} />}
        </NavLink>
      ))}
    </nav>
  );
}
