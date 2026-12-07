import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from '../Icon/Icon';

type Variant = 'primary' | 'soft' | 'ghost' | 'ink' | 'danger' | 'danger-ghost' | 'link' | 'dashed';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'md' | 'sm';
  full?: boolean;
  icon?: IconName;
  children: ReactNode;
}

export function Button({ variant = 'ghost', size = 'md', full, icon, className, children, type = 'button', ...rest }: Props) {
  const classes = ['ws-btn', `ws-btn--${variant}`, size === 'sm' && 'ws-btn--sm', full && 'ws-btn--full', className]
    .filter(Boolean)
    .join(' ');
  return (
    <button type={type} className={classes} {...rest}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}
