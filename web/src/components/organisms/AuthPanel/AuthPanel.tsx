import { useState, type FormEvent } from 'react';
import { Button } from '../../atoms';
import { Field, GoogleButton, PasswordChecklist } from '../../molecules';
import { passwordIsStrong } from '../../../lib/password';

export type AuthMode = 'login' | 'register';
export type AuthValues = Record<string, string>;
export interface AuthFailure {
  message: string;
  field?: string;
}

interface Props {
  googleHref: string;
  initialError?: string;
  // La página llama a la API; devuelve el error para mostrarlo junto al campo, o nada si salió bien.
  onSubmit: (mode: AuthMode, values: AuthValues) => Promise<AuthFailure | void>;
}

// Google primero, después email y contraseña (WCAG 3.3.8: se puede pegar y usar gestores de contraseñas).
export function AuthPanel({ googleHref, initialError, onSubmit }: Props) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [failure, setFailure] = useState<AuthFailure | undefined>(initialError ? { message: initialError } : undefined);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const isRegister = mode === 'register';
  const errorFor = (field: string) => (failure?.field === field ? failure.message : undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(
      [...new FormData(event.currentTarget).entries()].map(([k, v]) => [k, String(v)]),
    );
    if (isRegister && !passwordIsStrong(values.password ?? '')) {
      setFailure({ field: 'password', message: 'A la contraseña todavía le falta algo de la lista.' });
      return;
    }
    setBusy(true);
    setFailure(undefined);
    const result = await onSubmit(mode, values);
    setBusy(false);
    if (result) setFailure(result);
  }

  return (
    <div className="ws-auth">
      <h1>{isRegister ? 'Creá tu cuenta' : 'Entrá para seguir'}</h1>
      <p>Tu lista de deseos, para que te regalen lo que querés sin arruinar la sorpresa.</p>

      <GoogleButton href={googleHref} />
      <div className="ws-divider">o</div>

      {failure && !failure.field && (
        <div className="ws-alert" role="alert">
          {failure.message}
        </div>
      )}

      <form onSubmit={submit} noValidate>
        <Field label="Email" name="email" type="email" autoComplete="email" required error={errorFor('email')} />
        <Field
          label="Contraseña"
          name="password"
          type="password"
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errorFor('password')}
          below={isRegister ? (id) => <PasswordChecklist id={id} value={password} /> : undefined}
        />
        {isRegister && (
          <>
            <Field
              label="Usuario"
              name="handle"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              helper="Así te encuentran tus amigos: @usuario. Letras, números, punto o guion bajo."
              error={errorFor('handle')}
            />
            <Field label="Nombre (opcional)" name="displayName" autoComplete="nickname" error={errorFor('displayName')} />
          </>
        )}
        <Button type="submit" variant="primary" full disabled={busy}>
          {isRegister ? 'Crear cuenta' : 'Entrar'}
        </Button>
      </form>

      <div className="ws-center">
        <Button
          variant="link"
          onClick={() => {
            setMode(isRegister ? 'login' : 'register');
            setFailure(undefined);
          }}
        >
          {isRegister ? 'Ya tengo cuenta: entrar' : 'No tengo cuenta: crear una'}
        </Button>
      </div>
    </div>
  );
}
