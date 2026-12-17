import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export function StatTile({ label, value, unit, icon, className, sub }: { label: string; value: ReactNode; unit?: string; icon?: ReactNode; className?: string; sub?: ReactNode }) {
  return (
    <div className={cn('rounded-[20px] border border-line bg-surface p-4', className)}>
      <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink-3">
        {icon && <span className="text-ink-3" aria-hidden>{icon}</span>}
        {label}
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="tabular font-display text-[28px] leading-none font-bold tracking-tight">{value}</span>
        {unit && <span className="text-[14px] font-medium text-ink-2">{unit}</span>}
      </div>
      {sub && <div className="mt-1.5 text-[12px] text-ink-3">{sub}</div>}
    </div>
  );
}
