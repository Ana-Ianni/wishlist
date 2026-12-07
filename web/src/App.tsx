import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { ChooseHandlePage } from './pages/ChooseHandlePage';
import { FriendsPage, NoticesPage, ProfilePage } from './pages/TabPages';
import { MyListPage } from './pages/MyListPage';
import { ItemPage } from './pages/ItemPage';
import { SectionPage } from './pages/SectionPage';

function RequireAccount({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="ws-sr-only" role="status">Cargando</p>;
  if (!user) return <Navigate to={`/entrar?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (!user.handle) return <Navigate to="/elegir-usuario" replace />;
  return children;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="ws-app">
          <Routes>
            <Route path="/entrar" element={<LoginPage />} />
            <Route path="/elegir-usuario" element={<ChooseHandlePage />} />
            <Route path="/" element={<RequireAccount><MyListPage /></RequireAccount>} />
            <Route path="/agregar" element={<RequireAccount><ItemPage /></RequireAccount>} />
            <Route path="/producto/:id" element={<RequireAccount><ItemPage /></RequireAccount>} />
            <Route path="/seccion/:id" element={<RequireAccount><SectionPage /></RequireAccount>} />
            <Route path="/amigos" element={<RequireAccount><FriendsPage /></RequireAccount>} />
            <Route path="/avisos" element={<RequireAccount><NoticesPage /></RequireAccount>} />
            <Route path="/perfil" element={<RequireAccount><ProfilePage /></RequireAccount>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
