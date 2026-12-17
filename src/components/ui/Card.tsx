import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-[20px] border border-line bg-surface shadow-card', className)} {...rest} />;
}

interface PressableCardProps extends HTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  disabled?: boolean;
}

export function PressableCard({ className, children, ...rest }: PressableCardProps) {
  return (
    <button type="button" className={cn('press block w-full rounded-[20px] border border-line bg-surface text-left shadow-card hover:bg-surface-2', className)} {...rest}>
      {children}
    </button>
  );
}

export function SectionTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-2.5 mt-7 flex items-end justify-between px-1', className)}>
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">{children}</h2>
      {action}
    </div>
  );
}

export function Chip({ children, active, className, ...rest }: HTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-medium',
        active ? 'border-transparent bg-ink text-bg' : 'border-line bg-surface-2 text-ink-2 hover:text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'warning' | 'danger'; className?: string }) {
  const t = {
    neutral: 'bg-surface-3 text-ink-2',
    accent: 'bg-accent-soft text-accent-text',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-danger-soft text-danger',
  }[tone];
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold', t, className)}>{children}</span>;
}
