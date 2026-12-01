import { useId, useState, type InputHTMLAttributes } from 'react';
import { IconButton, Input } from '../../atoms';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  helper?: string;
  error?: string;
}

// Label visible + input + helper o error, conectados para lectores de pantalla.
export function Field({ label, helper, error, type, ...rest }: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const [reveal, setReveal] = useState(false);
  const isPassword = type === 'password';
  const hint = error ?? helper;

  const input = (
    <Input
      id={id}
      type={isPassword && reveal ? 'text' : type}
      aria-invalid={error ? true : undefined}
      aria-describedby={hint ? hintId : undefined}
      {...rest}
    />
  );

  return (
    <div className="ws-field">
      <label htmlFor={id}>{label}</label>
      {isPassword ? (
        <div className="ws-password">
          {input}
          <IconButton
            icon="eye"
            label={reveal ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={reveal}
            onClick={() => setReveal((v) => !v)}
          />
        </div>
      ) : (
        input
      )}
      {hint && (
        <span id={hintId} className={error ? 'ws-error' : 'ws-helper'}>
          {hint}
        </span>
      )}
    </div>
  );
}
