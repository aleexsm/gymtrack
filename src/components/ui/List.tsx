import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';

export function ListGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface', className)}>{children}</div>;
}

export function ListRow({ icon, label, detail, onClick, trailing, danger, iconTone = 'neutral' }: { icon?: ReactNode; label: ReactNode; detail?: ReactNode; onClick?: () => void; trailing?: ReactNode; danger?: boolean; iconTone?: 'neutral' | 'accent' | 'warning' }) {
  const tone = iconTone === 'accent' ? 'bg-accent-soft text-accent-text' : iconTone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-surface-3 text-ink-2';
  const content = (
    <>
      {icon && <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', danger ? 'bg-danger-soft text-danger' : tone)}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-[16px]', danger ? 'text-danger' : 'text-ink')}>{label}</span>
        {detail && <span className="mt-0.5 block truncate text-[13px] text-ink-3">{detail}</span>}
      </span>
      {trailing ?? (onClick && <ChevronRight size={18} className="text-ink-3" aria-hidden />)}
    </>
  );
  if (!onClick) return <div className="flex min-h-[56px] items-center gap-3 px-4 py-2.5">{content}</div>;
  return (
    <button type="button" onClick={onClick} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-2 active:bg-surface-2">
      {content}
    </button>
  );
}
