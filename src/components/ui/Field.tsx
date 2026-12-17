import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';
import { formatNumber, parseDecimal } from '../../lib/format';

const base = 'w-full rounded-2xl border border-line bg-surface-2 px-4 text-[16px] text-ink placeholder:text-ink-3 outline-none transition-colors focus:border-accent/70 focus:bg-surface-3';

function scrollIntoViewOnFocus(e: React.FocusEvent<HTMLElement>) {
  // Evita que el teclado de iOS tape el campo.
  const el = e.currentTarget;
  window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
}

export function Label({ htmlFor, children, hint }: { htmlFor: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between px-1 text-[13px] font-medium text-ink-2">
      <span>{children}</span>
      {hint && <span className="text-[12px] text-ink-3">{hint}</span>}
    </label>
  );
}

export function TextField({ label, hint, error, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string | null }) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id} hint={hint}>
        {label}
      </Label>
      <input id={id} className={cn(base, 'h-12', error && 'border-danger')} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} onFocus={scrollIntoViewOnFocus} {...rest} />
      {error && (
        <p id={`${id}-e`} className="mt-1.5 px-1 text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextArea({ label, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <textarea id={id} className={cn(base, 'min-h-[96px] py-3 leading-snug')} onFocus={scrollIntoViewOnFocus} {...rest} />
    </div>
  );
}

export function SelectField({ label, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className={cn(base, 'h-12 appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10')} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...rest}>
        {children}
      </select>
    </div>
  );
}

/**
 * Campo numérico decimal: acepta coma o punto, muestra coma (es-ES).
 * Usa inputMode="decimal" para el teclado numérico de iOS con coma.
 */
export function DecimalInput({ value, onCommit, allowDecimal = true, placeholder, ariaLabel, className, min = 0, max = 100000, id }: { value: number | null; onCommit: (v: number | null) => void; allowDecimal?: boolean; placeholder?: string; ariaLabel: string; className?: string; min?: number; max?: number; id?: string }) {
  const fmt = (v: number | null) => (v === null ? '' : formatNumber(v, 2).replace(/\./g, ''));
  const [text, setText] = useState(fmt(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(fmt(value));
  }, [value, focused]);

  const commit = () => {
    const n = parseDecimal(text);
    if (text.trim() === '') {
      if (value !== null) onCommit(null);
      return;
    }
    if (n === null || n < min || n > max) {
      setText(fmt(value));
      return;
    }
    const v = allowDecimal ? n : Math.round(n);
    if (v !== value) onCommit(v);
    setText(fmt(v));
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      pattern={allowDecimal ? '[0-9]*[.,]?[0-9]*' : '[0-9]*'}
      enterKeyHint="done"
      autoComplete="off"
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        const v = e.target.value;
        if (allowDecimal ? /^[0-9]*[.,]?[0-9]*$/.test(v) : /^[0-9]*$/.test(v)) setText(v);
      }}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
        scrollIntoViewOnFocus(e);
      }}
      onBlur={() => {
        setFocused(false);
        commit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
      }}
      className={cn('tabular w-full rounded-xl border border-transparent bg-surface-2 text-center text-[17px] font-semibold text-ink outline-none placeholder:font-normal placeholder:text-ink-3 focus:border-accent/70 focus:bg-surface-3', className)}
    />
  );
}
