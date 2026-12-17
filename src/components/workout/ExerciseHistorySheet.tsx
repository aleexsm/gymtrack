import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { useSettings } from '../../hooks/useSettings';
import { formatDate, formatWeight } from '../../lib/format';
import { exerciseRecords, exerciseSessions } from '../../lib/stats';
import type { Exercise } from '../../types/models';
import { Sheet } from '../ui/Sheet';
import { setSummary } from './SetRow';

/** Registros anteriores de un ejercicio sin salir de la sesión activa. */
export function ExerciseHistorySheet({ exercise, open, onClose, excludeWorkoutId }: { exercise: Exercise | undefined; open: boolean; onClose: () => void; excludeWorkoutId?: string }) {
  const settings = useSettings();
  const workouts = useLiveQuery(async () => (exercise && open ? db.workouts.where('exerciseIds').equals(exercise.id).toArray() : []), [exercise?.id, open]);
  if (!exercise) return null;
  const list = (workouts ?? []).filter((w) => w.id !== excludeWorkoutId);
  const sessions = exerciseSessions(list, exercise).reverse();
  const rec = exerciseRecords(list, exercise);
  return (
    <Sheet open={open} onClose={onClose} title={exercise.name}>
      {rec.bestWeight && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-surface-2 p-3">
            <p className="text-[12px] text-ink-3">{exercise.loadType === 'assisted' ? 'Menor asistencia' : 'Mejor carga'}</p>
            <p className="tabular mt-0.5 text-[18px] font-bold">
              {formatWeight(rec.bestWeight.weight, settings.unit)}
              {rec.bestWeight.reps ? ` × ${rec.bestWeight.reps}` : ''}
            </p>
          </div>
          <div className="rounded-2xl bg-surface-2 p-3">
            <p className="text-[12px] text-ink-3">Sesiones</p>
            <p className="tabular mt-0.5 text-[18px] font-bold">{rec.sessions}</p>
          </div>
        </div>
      )}
      {sessions.length === 0 && <p className="py-8 text-center text-[15px] text-ink-3">Todavía no hay registros anteriores de este ejercicio.</p>}
      <ul className="space-y-3">
        {sessions.slice(0, 20).map((s) => (
          <li key={s.workoutId} className="rounded-2xl border border-line p-3.5">
            <p className="text-[13px] text-ink-3">
              {formatDate(s.date, settings.dateFormat)} · {s.workoutName}
            </p>
            <ol className="mt-2 flex flex-wrap gap-1.5">
              {s.sets
                .filter((x) => x.completed)
                .map((x, i) => (
                  <li key={x.id} className={`tabular rounded-lg px-2 py-1 text-[14px] ${x.type === 'warmup' ? 'bg-warning-soft text-warning' : 'bg-surface-2'}`}>
                    <span className="sr-only">Serie {i + 1}: </span>
                    {setSummary(x, exercise, settings.unit)}
                  </li>
                ))}
            </ol>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
