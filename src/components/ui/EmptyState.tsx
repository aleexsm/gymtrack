import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function EmptyState({ icon, title, children, action, className }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('anim-in flex flex-col items-center rounded-[20px] border border-dashed border-line-strong px-6 py-10 text-center', className)}>
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-2 text-ink-2">{icon}</div>
      <h3 className="text-[17px] font-semibold text-ink">{title}</h3>
      {children && <div className="mt-1.5 max-w-[300px] text-[15px] leading-relaxed text-ink-2">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
