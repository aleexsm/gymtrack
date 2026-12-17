import { Check, Ellipsis } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../lib/cn';
import { formatNumber, formatWeightValue, kgToUnit, round, unitToKg } from '../../lib/format';
import { SET_TYPE_SHORT } from '../../lib/labels';
import type { Exercise, WeightUnit, WorkoutSet } from '../../types/models';
import { DecimalInput } from '../ui/Field';

export function usesWeight(ex: Pick<Exercise, 'loadType'> | undefined): boolean {
  return !!ex && ex.loadType !== 'bodyweight' && ex.loadType !== 'none';
}

export function weightHeader(ex: Pick<Exercise, 'loadType'> | undefined, unit: WeightUnit): string {
  switch (ex?.loadType) {
    case 'per_implement':
      return `${unit} c/u`;
    case 'added':
      return `+${unit}`;
    case 'assisted':
      return `−${unit}`;
    default:
      return unit;
  }
}

/** Texto compacto de una serie: "27,5 × 8", "× 12", "45 s". */
export function setSummary(s: Pick<WorkoutSet, 'weight' | 'reps' | 'durationSec'>, ex: Pick<Exercise, 'loadType' | 'trackType'> | undefined, unit: WeightUnit): string {
  const w = usesWeight(ex) && s.weight !== null && s.weight > 0 ? formatWeightValue(s.weight, unit) : null;
  if (ex?.trackType === 'time') {
    const t = s.durationSec !== null ? `${formatNumber(s.durationSec)} s` : '—';
    return w ? `${w} ${unit} · ${t}` : t;
  }
  const r = s.reps !== null ? String(s.reps) : '—';
  return w ? `${w} × ${r}` : `× ${r}`;
}

export interface SetRowProps {
  index: number;
  set: WorkoutSet;
  exercise: Exercise | undefined;
  unit: WeightUnit;
  previous?: WorkoutSet;
  simple: boolean;
  onChange: (patch: Partial<WorkoutSet>) => void;
  onToggle: () => void;
  onMore: () => void;
}

export function SetRow({ index, set, exercise, unit, previous, simple, onChange, onToggle, onMore }: SetRowProps) {
  const [pop, setPop] = useState(false);
  const hasWeight = usesWeight(exercise);
  const isTime = exercise?.trackType === 'time';
  const typeMark = SET_TYPE_SHORT[set.type];
  const workingNumber = index + 1;
  const h = simple ? 'h-14' : 'h-12';

  const prevText = previous ? setSummary(previous, exercise, unit) : '—';
  const usePrev = () => {
    if (!previous) return;
    onChange({ weight: previous.weight, reps: previous.reps, durationSec: previous.durationSec });
  };

  return (
    <div className={cn('grid items-center gap-2 rounded-2xl px-1.5 py-1 transition-colors', set.completed ? 'bg-accent-soft' : '', hasWeight ? 'grid-cols-[34px_1fr_1fr_1fr_48px]' : 'grid-cols-[34px_1fr_1fr_48px]')}>
      <button
        type="button"
        onClick={onMore}
        aria-label={`Opciones de la serie ${workingNumber}`}
        className={cn('press flex h-10 w-[34px] items-center justify-center rounded-xl text-[15px] font-bold', set.type === 'warmup' ? 'text-warning' : set.type === 'drop' ? 'text-info' : 'text-ink-2')}
      >
        {typeMark || workingNumber}
      </button>
      <button type="button" onClick={usePrev} disabled={!previous} className="truncate text-center text-[13px] text-ink-3 tabular disabled:cursor-default" aria-label={previous ? `Anterior: ${prevText}. Toca para copiar` : 'Sin registro anterior'}>
        {prevText}
      </button>
      {hasWeight && (
        <DecimalInput
          ariaLabel={`Peso de la serie ${workingNumber} en ${unit}`}
          value={set.weight === null ? null : round(kgToUnit(set.weight, unit), 2)}
          onCommit={(v) => onChange({ weight: v === null ? null : unitToKg(v, unit) })}
          placeholder={unit}
          className={h}
          max={2000}
        />
      )}
      {isTime ? (
        <DecimalInput ariaLabel={`Segundos de la serie ${workingNumber}`} value={set.durationSec} allowDecimal={false} onCommit={(v) => onChange({ durationSec: v })} placeholder="seg" className={h} max={36000} />
      ) : (
        <DecimalInput ariaLabel={`Repeticiones de la serie ${workingNumber}`} value={set.reps} allowDecimal={false} onCommit={(v) => onChange({ reps: v })} placeholder={set.target || 'reps'} className={h} max={1000} />
      )}
      <button
        type="button"
        onClick={() => {
          setPop(true);
          window.setTimeout(() => setPop(false), 300);
          onToggle();
        }}
        aria-pressed={set.completed}
        aria-label={set.completed ? `Serie ${workingNumber} completada. Toca para desmarcar` : `Marcar serie ${workingNumber} como completada`}
        className={cn('press flex items-center justify-center rounded-2xl', simple ? 'h-14 w-12' : 'h-12 w-12', set.completed ? 'bg-accent text-accent-ink' : 'border-2 border-line-strong bg-surface-2 text-ink-3', pop && 'anim-pop')}
      >
        <Check size={simple ? 26 : 22} strokeWidth={3} />
      </button>
      {(set.rpe !== null || set.rir !== null || set.notes) && (
        <button type="button" onClick={onMore} className={cn('-mt-1 flex items-center gap-2 truncate pb-1 text-left text-[12px] text-ink-3', hasWeight ? 'col-span-5 pl-[42px]' : 'col-span-4 pl-[42px]')}>
          {set.rpe !== null && <span>RPE {formatNumber(set.rpe)}</span>}
          {set.rir !== null && <span>RIR {set.rir}</span>}
          {set.notes && <span className="truncate italic">«{set.notes}»</span>}
          <Ellipsis size={12} className="shrink-0" aria-hidden />
        </button>
      )}
    </div>
  );
}
