import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../lib/api';

// Cantidad de avisos sin leer, para el badge de la pestaña Avisos. Se vuelve a pedir al cambiar
// de pantalla; Avisos la pone en cero al abrirse.
interface UnreadState {
  unread: number;
  refresh: () => void;
  clear: () => void;
}

const UnreadContext = createContext<UnreadState>({ unread: 0, refresh: () => {}, clear: () => {} });

export function UnreadProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    if (!user?.handle) return;
    api<{ count: number }>('/notices/unread')
      .then((res) => setUnread(res.count))
      .catch(() => {});
  }, [user?.handle]);

  useEffect(() => {
    refresh();
  }, [refresh, pathname]);

  const value = useMemo(() => ({ unread, refresh, clear: () => setUnread(0) }), [unread, refresh]);
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
}

export const useUnread = () => useContext(UnreadContext);
