import { cn } from '../../lib/cn';

export interface SegOption<T extends string | number> {
  value: T;
  label: string;
}

export function Segmented<T extends string | number>({ value, options, onChange, label, size = 'md' }: { value: T; options: SegOption<T>[]; onChange: (v: T) => void; label: string; size?: 'sm' | 'md' }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-2xl bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'press flex-1 rounded-xl font-medium',
            size === 'sm' ? 'h-9 text-[13px]' : 'h-10 text-[15px]',
            o.value === value ? 'bg-surface-3 text-ink shadow-sm' : 'text-ink-3 hover:text-ink-2',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
