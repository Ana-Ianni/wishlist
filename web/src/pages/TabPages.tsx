import { useNavigate } from 'react-router-dom';
import { Button, IconButton } from '../components/atoms';
import { AppBar } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { useAuth } from '../auth/AuthContext';

// Pantallas de pestaña. Su contenido llega en las etapas 2 a 5 (docs/SPEC.md § Orden de implementación).

export function MyListPage() {
  return (
    <ScreenTemplate
      appBar={<AppBar root title="Mi" accent="lista" end={<IconButton icon="share" label="Compartir con un link" />} />}
    >
      <div className="ws-empty">
        <strong>Tu lista está vacía</strong>
        <span>Pegá el link de algo que te guste, de cualquier tienda, y tus amigos lo van a ver acá.</span>
      </div>
    </ScreenTemplate>
  );
}

export function FriendsPage() {
  return (
    <ScreenTemplate appBar={<AppBar root title="Amigos" />}>
      <div className="ws-empty">
        <strong>Todavía no tenés amigos acá</strong>
        <span>Buscalos por su @usuario y mandales una solicitud.</span>
      </div>
    </ScreenTemplate>
  );
}

export function NoticesPage() {
  return (
    <ScreenTemplate appBar={<AppBar root title="Avisos" />}>
      <div className="ws-empty">
        <strong>No tenés avisos</strong>
        <span>Acá te avisamos cuando alguien te regale algo, cuando un link esté por vencer y cuando acepten tu solicitud.</span>
      </div>
    </ScreenTemplate>
  );
}

export function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <ScreenTemplate appBar={<AppBar root title="Mi" accent="perfil" />}>
      <div className="ws-empty">
        <strong>@{user?.handle}</strong>
        <span>Tu cumpleaños y tus datos para regalar llegan en la etapa 5. Todo va a ser opcional.</span>
      </div>
      <div className="ws-screen__pad">
        <Button
          onClick={async () => {
            await logout();
            navigate('/entrar', { replace: true });
          }}
        >
          Salir
        </Button>
      </div>
    </ScreenTemplate>
  );
}
