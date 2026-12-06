import { Button, Icon } from '../../atoms';

export interface IntegrationStatus {
  configured: boolean;
  connected: boolean;
  expiresAt: string | null;
  redirectUri: string | null;
}

interface Props {
  status: IntegrationStatus;
  result?: 'conectado' | 'error';
  connectHref: string;
  busy?: boolean;
  onDisconnect: () => void;
}

// Solo para quien administra la app: conectar Mercado Libre para leer nombre, precio e imagen de sus links.
export function IntegrationPanel({ status, result, connectHref, busy, onDisconnect }: Props) {
  return (
    <section className="ws-screen__pad ws-integration" aria-labelledby="integraciones">
      <h2 id="integraciones" className="ws-eyebrow ws-grouptitle">
        Administración
      </h2>
      <div className="ws-confirm">
        <div className="ws-confirm__title">Mercado Libre</div>

        {result === 'conectado' && (
          <div className="ws-status ws-status--accent" role="status">
            <Icon name="check" size={14} />
            Conectado
          </div>
        )}
        {result === 'error' && (
          <div className="ws-alert" role="alert">
            No se pudo conectar. Revisá que la URI de redirección del DevCenter sea exactamente la de abajo y probá de
            nuevo.
          </div>
        )}

        {!status.configured ? (
          <div className="ws-confirm__text">
            Falta configurar ML_CLIENT_ID y ML_CLIENT_SECRET (App ID y Secret Key del DevCenter). Mientras tanto, los
            links de Mercado Libre se cargan a mano.
          </div>
        ) : (
          <>
            <div className="ws-confirm__text">
              {status.connected
                ? 'Conectada: los links de Mercado Libre traen nombre, precio e imagen. El token se renueva solo.'
                : 'Configurada pero sin conectar. Conectala con tu cuenta de Mercado Libre: lo hacés una sola vez.'}
            </div>
            <div className="ws-confirm__text">
              URI de redirección para el DevCenter: <code>{status.redirectUri}</code>
            </div>
            <div className="ws-confirm__actions">
              {status.connected ? (
                <Button variant="danger-ghost" onClick={onDisconnect} disabled={busy}>
                  Desconectar
                </Button>
              ) : (
                <a className="ws-btn ws-btn--primary" href={connectHref}>
                  Conectar Mercado Libre
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
