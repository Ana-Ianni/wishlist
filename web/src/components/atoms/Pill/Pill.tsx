import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  // Pill de filtro: aria-pressed marca la elegida. Sin pressed, es una acción ("+ Sección").
  pressed?: boolean;
  variant?: 'default' | 'add';
  children: ReactNode;
}

export function Pill({ pressed, variant = 'default', children, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={variant === 'add' ? 'ws-pill ws-pill--add' : 'ws-pill'}
      aria-pressed={pressed}
      {...rest}
    >
      {children}
    </button>
  );
}
