import { useId, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function Toggle({ checked, onChange, label, description, icon }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: ReactNode; icon?: ReactNode }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex min-h-[56px] cursor-pointer items-center gap-3 px-4 py-2.5">
      {icon && <span className="text-ink-2">{icon}</span>}
      <span className="flex-1">
        <span className="block text-[16px] text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-[13px] leading-snug text-ink-3">{description}</span>}
      </span>
      <span className="relative inline-flex">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span
          aria-hidden="true"
          className={cn(
            'h-[31px] w-[51px] rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
            checked ? 'bg-accent' : 'bg-surface-3',
          )}
        />
        <span aria-hidden="true" className={cn('absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform', checked && 'translate-x-[20px]')} />
      </span>
    </label>
  );
}
