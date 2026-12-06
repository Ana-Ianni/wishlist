import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/atoms';
import { AppBar, IntegrationPanel, type IntegrationStatus } from '../components/organisms';
import { api } from '../lib/api';
import { ScreenTemplate } from '../components/templates';
import { useAuth } from '../auth/AuthContext';

// Pantallas de pestaña. Su contenido llega en las etapas 2 a 5 (docs/SPEC.md § Orden de implementación).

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
  const [params] = useSearchParams();
  const result = params.get('ml');
  // Si la cuenta no administra la app, la API responde 403 y el panel no aparece.
  const [ml, setMl] = useState<IntegrationStatus>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<IntegrationStatus>('/ml/status').then(setMl, () => setMl(undefined));
  }, []);
  return (
    <ScreenTemplate appBar={<AppBar root title="Mi" accent="perfil" />}>
      <div className="ws-empty">
        <strong>@{user?.handle}</strong>
        <span>Tu cumpleaños y tus datos para regalar llegan en la etapa 5. Todo va a ser opcional.</span>
      </div>
      {ml && (
        <IntegrationPanel
          status={ml}
          result={result === 'conectado' || result === 'error' ? result : undefined}
          connectHref="/api/ml/connect"
          busy={busy}
          onDisconnect={async () => {
            setBusy(true);
            await api('/ml/disconnect', { method: 'POST' }).catch(() => undefined);
            setMl(await api<IntegrationStatus>('/ml/status').catch(() => undefined));
            setBusy(false);
          }}
        />
      )}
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
