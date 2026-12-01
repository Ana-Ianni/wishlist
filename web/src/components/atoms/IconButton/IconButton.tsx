import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from '../Icon/Icon';

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName;
  // Obligatorio: dice la acción completa ("Compartir con un link").
  label: string;
}

export function IconButton({ icon, label, type = 'button', ...rest }: Props) {
  return (
    <button type={type} className="ws-iconbtn" aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
