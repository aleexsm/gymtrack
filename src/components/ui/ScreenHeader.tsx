import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { goBack } from '../../router';
import { cn } from '../../lib/cn';

/** Cabecera de pantalla con título grande, botón atrás opcional y acciones. */
export function ScreenHeader({ title, subtitle, back, actions, className, compact }: { title: ReactNode; subtitle?: ReactNode; back?: string; actions?: ReactNode; className?: string; compact?: boolean }) {
  return (
    <header className={cn('pt-safe -mx-4 px-4', compact ? 'sticky top-0 z-30 bg-bg/85 backdrop-blur-xl' : 'relative', className)}>
      <div className="flex min-h-[52px] items-center gap-1 pt-1.5">
        {back && (
          <button type="button" onClick={() => goBack(back)} className="press -ml-2 flex h-11 items-center gap-0.5 rounded-xl pr-2 pl-1 text-[16px] font-medium text-accent-text" aria-label="Atrás">
            <ChevronLeft size={26} strokeWidth={2.2} aria-hidden />
            <span className="sr-only">Atrás</span>
          </button>
        )}
        {compact && <h1 className="min-w-0 flex-1 truncate text-[17px] font-semibold">{title}</h1>}
        {!compact && <div className="flex-1" />}
        <div className="flex items-center gap-1">{actions}</div>
      </div>
      {!compact && (
        <div className="pb-3">
          <h1 className="font-display text-[32px] leading-[1.1] font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-[15px] text-ink-2">{subtitle}</p>}
        </div>
      )}
    </header>
  );
}

export function Screen({ children, className }: { children?: ReactNode; className?: string }) {
  return <main className={cn('anim-fade mx-auto w-full max-w-[640px] px-4 pb-[calc(env(safe-area-inset-bottom)+104px+var(--active-bar,0px))]', className)}>{children}</main>;
}
