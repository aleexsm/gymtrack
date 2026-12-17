import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg' | 'xl';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink font-semibold hover:brightness-105 disabled:opacity-40',
  secondary: 'bg-surface-2 text-ink border border-line hover:bg-surface-3 disabled:opacity-40',
  ghost: 'bg-transparent text-ink-2 hover:bg-surface-2 disabled:opacity-40',
  danger: 'bg-danger-soft text-danger font-semibold hover:brightness-110 disabled:opacity-40',
  outline: 'bg-transparent text-ink border border-line-strong hover:bg-surface-2 disabled:opacity-40',
};

const SIZE: Record<Size, string> = {
  sm: 'h-9 min-w-9 px-3 text-[14px] rounded-xl gap-1.5',
  md: 'h-11 min-w-11 px-4 text-[15px] rounded-2xl gap-2',
  lg: 'h-13 min-w-13 px-5 text-[16px] rounded-2xl gap-2',
  xl: 'h-15 min-w-15 px-6 text-[17px] rounded-[20px] gap-2.5',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  block?: boolean;
}

export function Button({ variant = 'secondary', size = 'md', icon, block, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn('press inline-flex items-center justify-center select-none whitespace-nowrap font-medium', VARIANT[variant], SIZE[size], block && 'w-full', className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
}

/** Botón de solo icono: siempre con etiqueta accesible y ≥ 44 px de área táctil en md/lg. */
export function IconButton({ label, variant = 'ghost', size = 'md', className, children, type = 'button', ...rest }: IconButtonProps) {
  const s = size === 'sm' ? 'h-9 w-9 rounded-xl' : size === 'lg' ? 'h-13 w-13 rounded-2xl' : 'h-11 w-11 rounded-2xl';
  return (
    <button type={type} aria-label={label} title={label} className={cn('press inline-flex shrink-0 items-center justify-center', VARIANT[variant], s, className)} {...rest}>
      {children}
    </button>
  );
}
