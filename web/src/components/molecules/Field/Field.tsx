import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { IconButton, Input } from '../../atoms';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'children'> {
  label: string;
  helper?: string;
  error?: string;
  // Contenido extra debajo del campo (por ejemplo, los requisitos de la contraseña).
  // Recibe un id para que el input lo anuncie con aria-describedby.
  below?: (id: string) => ReactNode;
}

// Label visible + input + helper o error, conectados para lectores de pantalla.
export function Field({ label, helper, error, type, below, ...rest }: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const belowId = `${id}-below`;
  const [reveal, setReveal] = useState(false);
  const isPassword = type === 'password';
  const hint = error ?? helper;
  const describedBy = [hint && hintId, below && belowId].filter(Boolean).join(' ') || undefined;

  const input = (
    <Input
      id={id}
      type={isPassword && reveal ? 'text' : type}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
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
            icon={reveal ? 'eyeOff' : 'eye'}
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
      {below?.(belowId)}
    </div>
  );
}
