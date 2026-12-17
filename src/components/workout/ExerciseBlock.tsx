import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, CheckCheck, ChevronDown, ClockArrowLeft, Ellipsis, Plus, StickyNote, Timer, Trash } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '../../lib/cn';
import { formatDateShort, formatRest } from '../../lib/format';
import { MUSCLE_LABEL } from '../../lib/labels';
import { findLastPerformance } from '../../services/workouts';
import type { Exercise, Settings, WorkoutExercise, WorkoutSet } from '../../types/models';
import { Button, IconButton } from '../ui/Button';
import { useFeedback } from '../ui/Feedback';
import { Sheet } from '../ui/Sheet';
import { SetRow, setSummary, usesWeight, weightHeader } from './SetRow';
import { SetSheet } from './SetSheet';

export interface ExerciseBlockActions {
  addSet: () => void;
  updateSet: (setId: string, patch: Partial<WorkoutSet>) => void;
  toggleSet: (setId: string) => void;
  duplicateSet: (setId: string) => void;
  removeSet: (setId: string) => void;
  moveSet: (setId: string, delta: number) => void;
  completeAll: () => void;
  setNotes: (notes: string) => void;
  setRest: (sec: number | null) => void;
  move: (delta: number) => void;
  remove: () => void;
  openHistory: () => void;
  openTimer: () => void;
}

export function ExerciseBlock({ we, exercise, workoutId, settings, index, total, actions, showTimer }: { we: WorkoutExercise; exercise: Exercise | undefined; workoutId: string; settings: Settings; index: number; total: number; actions: ExerciseBlockActions; showTimer: boolean }) {
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [setSheet, setSetSheet] = useState<string | null>(null);
  const { confirm } = useFeedback();
  const last = useLiveQuery(() => findLastPerformance(we.exerciseId, workoutId), [we.exerciseId, workoutId]);
  const done = we.sets.filter((s) => s.completed).length;
  const allDone = we.sets.length > 0 && done === we.sets.length;
  const unit = settings.unit;
  const hasWeight = usesWeight(exercise);
  const sheetSetIdx = we.sets.findIndex((s) => s.id === setSheet);
  const lastWorking = last?.sets ?? [];

  return (
    <section className={cn('rounded-[22px] border bg-surface transition-colors', allDone ? 'border-accent/30' : 'border-line')} aria-label={we.name}>
      <div className="flex items-center gap-1 py-2 pr-2 pl-4">
        <button type="button" onClick={() => setCollapsed((c) => !c)} aria-expanded={!collapsed} className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[17px] font-semibold">{we.name}</span>
            <span className="block truncate text-[13px] text-ink-3">
              {exercise ? MUSCLE_LABEL[exercise.primaryMuscle] : 'Ejercicio archivado'} · {done}/{we.sets.length} series
              {we.restSec ? ` · descanso ${formatRest(we.restSec)}` : ''}
            </span>
          </span>
          <ChevronDown size={20} className={cn('shrink-0 text-ink-3 transition-transform', collapsed && '-rotate-90')} aria-hidden />
        </button>
        <IconButton label={`Historial de ${we.name}`} onClick={actions.openHistory}>
          <ClockArrowLeft size={20} />
        </IconButton>
        <IconButton label={`Opciones de ${we.name}`} onClick={() => setMenuOpen(true)}>
          <Ellipsis size={22} />
        </IconButton>
      </div>

      {!collapsed && (
        <div className="px-2.5 pb-3">
          {we.notes && (
            <button type="button" onClick={() => setMenuOpen(true)} className="mx-1.5 mb-2 flex w-[calc(100%-12px)] items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-left text-[13px] text-ink-2">
              <StickyNote size={14} className="mt-0.5 shrink-0" aria-hidden /> {we.notes}
            </button>
          )}
          {!settings.simpleMode && last && (
            <div className="mx-1.5 mb-2 rounded-xl border border-line px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Último registro · {formatDateShort(last.workout.startedAt, settings.dateFormat)}</p>
              <p className="tabular mt-0.5 truncate text-[14px] text-ink-2">{lastWorking.map((s) => setSummary(s, exercise, unit)).join('  ·  ')}</p>
            </div>
          )}
          <div className={cn('grid gap-2 px-1.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3', hasWeight ? 'grid-cols-[34px_1fr_1fr_1fr_48px]' : 'grid-cols-[34px_1fr_1fr_48px]')} aria-hidden>
            <span className="text-center">Serie</span>
            <span className="text-center">Anterior</span>
            {hasWeight && <span className="text-center normal-case">{weightHeader(exercise, unit)}</span>}
            <span className="text-center">{exercise?.trackType === 'time' ? 'Seg' : 'Reps'}</span>
            <span className="text-center">✓</span>
          </div>
          <div className="space-y-1">
            {we.sets.map((s, i) => (
              <SetRow
                key={s.id}
                index={i}
                set={s}
                exercise={exercise}
                unit={unit}
                previous={lastWorking[i]}
                simple={settings.simpleMode}
                onChange={(p) => actions.updateSet(s.id, p)}
                onToggle={() => actions.toggleSet(s.id)}
                onMore={() => setSetSheet(s.id)}
              />
            ))}
          </div>
          {we.sets.length === 0 && <p className="py-3 text-center text-[14px] text-ink-3">Sin series. Añade la primera.</p>}
          <div className="mt-2 flex gap-2 px-1">
            <Button variant="secondary" size={settings.simpleMode ? 'lg' : 'md'} className="flex-1" icon={<Plus size={18} />} onClick={actions.addSet}>
              Añadir serie
            </Button>
            {we.sets.some((s) => !s.completed) && we.sets.length > 1 && (
              <IconButton label="Marcar todas como completadas" variant="secondary" size={settings.simpleMode ? 'lg' : 'md'} onClick={actions.completeAll}>
                <CheckCheck size={20} />
              </IconButton>
            )}
            {showTimer && (
              <IconButton label="Abrir temporizador" variant="secondary" size={settings.simpleMode ? 'lg' : 'md'} onClick={actions.openTimer}>
                <Timer size={20} />
              </IconButton>
            )}
          </div>
        </div>
      )}

      <SetSheet
        open={!!setSheet && sheetSetIdx >= 0}
        set={sheetSetIdx >= 0 ? we.sets[sheetSetIdx] : null}
        index={sheetSetIdx}
        onClose={() => setSetSheet(null)}
        onChange={(p) => setSheet && actions.updateSet(setSheet, p)}
        onDuplicate={() => setSheet && actions.duplicateSet(setSheet)}
        onDelete={() => setSheet && actions.removeSet(setSheet)}
        onMove={(d) => setSheet && actions.moveSet(setSheet, d)}
        canUp={sheetSetIdx > 0}
        canDown={sheetSetIdx >= 0 && sheetSetIdx < we.sets.length - 1}
      />

      <ExerciseMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        we={we}
        settings={settings}
        canUp={index > 0}
        canDown={index < total - 1}
        actions={actions}
        onRemove={async () => {
          setMenuOpen(false);
          const ok = await confirm({ title: `¿Quitar «${we.name}»?`, message: `Se eliminarán sus ${we.sets.length} series de este entrenamiento.`, confirmLabel: 'Quitar ejercicio', danger: true });
          if (ok) actions.remove();
        }}
      />
    </section>
  );
}

function ExerciseMenu({ open, onClose, we, settings, canUp, canDown, actions, onRemove }: { open: boolean; onClose: () => void; we: WorkoutExercise; settings: Settings; canUp: boolean; canDown: boolean; actions: ExerciseBlockActions; onRemove: () => void }) {
  const [notes, setNotes] = useState(we.notes);
  useEffect(() => {
    if (open) setNotes(we.notes);
  }, [open, we.notes]);
  return (
    <Sheet
      open={open}
      onClose={() => {
        if (notes !== we.notes) actions.setNotes(notes);
        onClose();
      }}
      title={we.name}
    >
      <label htmlFor={`notes-${we.id}`} className="mb-1.5 block px-1 text-[13px] font-medium text-ink-2">
        Notas del ejercicio
      </label>
      <textarea
        id={`notes-${we.id}`}
        value={notes}
        maxLength={500}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => notes !== we.notes && actions.setNotes(notes)}
        placeholder="Ajustes de la máquina, agarre, sensaciones…"
        className="min-h-[84px] w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 text-ink outline-none placeholder:text-ink-3 focus:border-accent/70"
      />
      <h3 className="mt-5 mb-2 px-1 text-[13px] font-medium text-ink-2">Descanso para este ejercicio</h3>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
        <button type="button" onClick={() => actions.setRest(null)} aria-pressed={we.restSec === null} className={cn('press h-10 shrink-0 rounded-full border px-3.5 text-[14px] font-medium', we.restSec === null ? 'border-accent bg-accent-soft text-accent-text' : 'border-line bg-surface-2')}>
          Predeterminado ({formatRest(settings.defaultRestSec)})
        </button>
        {settings.restPresets.map((p) => (
          <button key={p} type="button" onClick={() => actions.setRest(p)} aria-pressed={we.restSec === p} className={cn('press h-10 shrink-0 rounded-full border px-3.5 text-[14px] font-medium tabular', we.restSec === p ? 'border-accent bg-accent-soft text-accent-text' : 'border-line bg-surface-2')}>
            {formatRest(p)}
          </button>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button variant="secondary" icon={<ArrowUp size={16} />} disabled={!canUp} onClick={() => actions.move(-1)}>
          Subir
        </Button>
        <Button variant="secondary" icon={<ArrowDown size={16} />} disabled={!canDown} onClick={() => actions.move(1)}>
          Bajar
        </Button>
      </div>
      <Button variant="danger" block className="mt-2" icon={<Trash size={16} />} onClick={onRemove}>
        Quitar del entrenamiento
      </Button>
    </Sheet>
  );
}
