import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from '../Icon/Icon';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  children: string;
}

// Acción principal de la pantalla, flotante. Siempre con texto visible ("Agregar").
export function Fab({ icon = 'plus', children, type = 'button', className, ...rest }: Props) {
  return (
    <button type={type} className={['ws-fab', className].filter(Boolean).join(' ')} {...rest}>
      <Icon name={icon} size={20} />
      {children}
    </button>
  );
}
