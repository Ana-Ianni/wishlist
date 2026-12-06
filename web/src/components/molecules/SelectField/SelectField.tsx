import { useId, type SelectHTMLAttributes } from 'react';
import { Icon } from '../../atoms';

interface Props extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  options: { value: string; label: string }[];
  error?: string;
}

// Select nativo con el estilo del design system: teclado y lectores de pantalla funcionan solos.
export function SelectField({ label, options, error, ...rest }: Props) {
  const id = useId();
  return (
    <div className="ws-field">
      <label htmlFor={id}>{label}</label>
      <div className="ws-selectwrap">
        <select
          id={id}
          className="ws-input ws-nativeselect"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...rest}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon name="down" size={20} />
      </div>
      {error && (
        <span id={`${id}-error`} className="ws-error">
          {error}
        </span>
      )}
    </div>
  );
}
