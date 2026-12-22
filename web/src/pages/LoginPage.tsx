import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthPanel, type AuthMode, type AuthValues } from '../components/organisms';
import { useAuth, type SessionUser } from '../auth/AuthContext';
import { api, ApiError } from '../lib/api';
import { safeNext } from '../lib/next';
import { startFirstLoad } from '../lib/loading';

export function LoginPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  if (user) return <Navigate to={user.handle ? next : `/elegir-usuario?next=${encodeURIComponent(next)}`} replace />;

  async function submit(mode: AuthMode, values: AuthValues) {
    try {
      const res = await api<{ user: SessionUser }>(mode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: values,
      });
      startFirstLoad();
      setUser(res.user);
      navigate(next, { replace: true });
    } catch (err) {
      return err instanceof ApiError ? { message: err.message, field: err.field } : { message: 'Algo falló. Probá de nuevo.' };
    }
  }

  return (
    <div className="ws-screen ws-screen--full ws-screen--auth">
      <main>
        <AuthPanel
          googleHref={`/api/auth/google/start?next=${encodeURIComponent(next)}`}
          initialError={
            params.get('error') === 'google' ? 'No pudimos entrar con Google. Probá de nuevo o usá tu email.' : undefined
          }
          onSubmit={submit}
        />
      </main>
    </div>
  );
}
