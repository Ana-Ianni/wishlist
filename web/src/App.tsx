import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { ChooseHandlePage } from './pages/ChooseHandlePage';
import { ProfilePage } from './pages/TabPages';
import { FriendsPage } from './pages/FriendsPage';
import { FriendListPage } from './pages/FriendListPage';
import { NoticesPage } from './pages/NoticesPage';
import { UnreadProvider } from './notices/UnreadContext';
import { MyListPage } from './pages/MyListPage';
import { ItemPage } from './pages/ItemPage';
import { SectionPage } from './pages/SectionPage';
import { ExchangePage } from './pages/ExchangePage';
import { ExchangeFormPage } from './pages/ExchangeFormPage';
import { LinksPage } from './pages/LinksPage';
import { LinkEditPage } from './pages/LinkEditPage';
import { SharedListPage } from './pages/SharedListPage';
import { AppLoader } from './components/organisms';
import { endFirstLoad } from './lib/loading';

function RequireAccount({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const ready = !loading && Boolean(user?.handle);
  // La pantalla ya leyó si es primera carga al montarse (useState); de acá en adelante no lo es.
  useEffect(() => {
    if (ready) endFirstLoad();
  }, [ready]);
  if (loading) return <AppLoader />;
  if (!user) return <Navigate to={`/entrar?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (!user.handle) return <Navigate to="/elegir-usuario" replace />;
  return children;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <UnreadProvider>
          <div className="ws-app">
            <Routes>
              <Route path="/entrar" element={<LoginPage />} />
              <Route path="/elegir-usuario" element={<ChooseHandlePage />} />
              <Route path="/" element={<RequireAccount><MyListPage /></RequireAccount>} />
              <Route path="/agregar" element={<RequireAccount><ItemPage /></RequireAccount>} />
              <Route path="/producto/:id" element={<RequireAccount><ItemPage /></RequireAccount>} />
              <Route path="/seccion/:id" element={<RequireAccount><SectionPage /></RequireAccount>} />
              <Route path="/amigos" element={<RequireAccount><FriendsPage /></RequireAccount>} />
              <Route path="/amigos/:handle" element={<RequireAccount><FriendListPage /></RequireAccount>} />
              <Route path="/amigo-invisible/nuevo" element={<RequireAccount><ExchangeFormPage /></RequireAccount>} />
              <Route path="/amigo-invisible/:id" element={<RequireAccount><ExchangePage /></RequireAccount>} />
              <Route path="/amigo-invisible/:id/editar" element={<RequireAccount><ExchangeFormPage /></RequireAccount>} />
              <Route path="/compartir" element={<RequireAccount><LinksPage /></RequireAccount>} />
              <Route path="/compartir/:id" element={<RequireAccount><LinkEditPage /></RequireAccount>} />
              {/* Link temporal: se ve sin cuenta. */}
              <Route path="/l/:token" element={<SharedListPage />} />
              <Route path="/avisos" element={<RequireAccount><NoticesPage /></RequireAccount>} />
              <Route path="/perfil" element={<RequireAccount><ProfilePage /></RequireAccount>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </UnreadProvider>
      </BrowserRouter>
    </AuthProvider>
  );
}
