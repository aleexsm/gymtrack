import { useState } from 'react';
import type { DayActivity } from '../lib/stats';
import { cn } from '../lib/cn';
import { LOCALE } from '../lib/format';

/** Barras ligeras (HTML) de actividad de 7 días: series de trabajo por día. Toque/hover muestra el detalle. */
export function WeekActivity({ days }: { days: DayActivity[] }) {
  const max = Math.max(1, ...days.map((d) => d.sets));
  const todayKey = days[days.length - 1]?.key;
  const [sel, setSel] = useState<string | null>(null);
  const selected = days.find((d) => d.key === sel);
  return (
    <div>
      <div className="flex h-[132px] items-end gap-2" role="list" aria-label="Series de trabajo de los últimos 7 días">
        {days.map((d) => {
          const h = d.sets > 0 ? Math.max(8, (d.sets / max) * 112) : 4;
          const label = new Date(d.ts).toLocaleDateString(LOCALE, { weekday: 'short' }).replace('.', '');
          const desc = `${new Date(d.ts).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}: ${d.workouts} entrenamiento(s), ${d.sets} series, ${d.minutes} min`;
          return (
            <button
              key={d.key}
              type="button"
              role="listitem"
              aria-label={desc}
              onClick={() => setSel(sel === d.key ? null : d.key)}
              onMouseEnter={() => setSel(d.key)}
              onMouseLeave={() => setSel(null)}
              className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
            >
              <span
                className={cn('w-full max-w-[34px] rounded-t-[4px] rounded-b-[2px] transition-all duration-500', d.sets > 0 ? 'bg-[var(--chart)]' : 'bg-[var(--chart-muted)]', sel && sel !== d.key && 'opacity-40')}
                style={{ height: h }}
              />
              <span className={cn('text-[12px] capitalize', d.key === todayKey ? 'font-bold text-ink' : 'text-ink-3')}>{label}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 h-5 text-center text-[13px] text-ink-2" aria-live="polite">
        {selected
          ? selected.workouts
            ? `${new Date(selected.ts).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric' })} · ${selected.sets} series · ${selected.minutes} min`
            : `${new Date(selected.ts).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric' })} · descanso`
          : 'Series de trabajo por día'}
      </p>
    </div>
  );
}
