import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/atoms';
import { Field } from '../components/molecules';
import { useAuth, type SessionUser } from '../auth/AuthContext';
import { api, ApiError } from '../lib/api';
import { safeNext } from '../lib/next';
import { startFirstLoad } from '../lib/loading';

// Después de entrar con Google por primera vez: falta el @usuario.
export function ChooseHandlePage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [error, setError] = useState<{ message: string; field?: string }>();
  const [busy, setBusy] = useState(false);

  if (!user) return <Navigate to="/entrar" replace />;
  if (user.handle) return <Navigate to={next} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    setBusy(true);
    setError(undefined);
    try {
      const res = await api<{ user: SessionUser }>('/auth/handle', { method: 'POST', body: values });
      startFirstLoad();
      setUser(res.user);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? { message: err.message, field: err.field } : { message: 'Algo falló. Probá de nuevo.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ws-screen ws-screen--full ws-screen--auth">
      <main className="ws-auth">
        <h1>Elegí tu usuario</h1>
        <p>Así te encuentran tus amigos. Es lo único que ven hasta que aceptás su solicitud.</p>
        {error && !error.field && (
          <div className="ws-alert" role="alert">
            {error.message}
          </div>
        )}
        <form onSubmit={submit} noValidate>
          <Field
            label="Usuario"
            name="handle"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            helper="Letras, números, punto o guion bajo. Entre 3 y 20 caracteres."
            error={error?.field === 'handle' ? error.message : undefined}
          />
          <Field
            label="Nombre (opcional)"
            name="displayName"
            autoComplete="nickname"
            defaultValue={user.displayName ?? ''}
            error={error?.field === 'displayName' ? error.message : undefined}
          />
          <Button type="submit" variant="primary" full disabled={busy}>
            Guardar y seguir
          </Button>
        </form>
      </main>
    </div>
  );
}
