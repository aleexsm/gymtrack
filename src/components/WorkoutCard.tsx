import { ChevronRight, Clock, Layers, ListChecks } from 'lucide-react';
import type { Exercise, Workout } from '../types/models';
import { formatDateShort, formatDuration, formatRelativeDay, formatTime } from '../lib/format';
import { MUSCLE_LABEL } from '../lib/labels';
import { summarizeWorkout } from '../lib/stats';
import { useSettings } from '../hooks/useSettings';
import { PressableCard, Badge } from './ui/Card';

export function WorkoutCard({ workout, exMap, onClick, highlight }: { workout: Workout; exMap: Map<string, Exercise>; onClick: () => void; highlight?: boolean }) {
  const s = summarizeWorkout(workout, exMap);
  const settings = useSettings();
  return (
    <PressableCard onClick={onClick} className="p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[13px] text-ink-3">
            <span className={highlight ? 'font-semibold text-accent-text' : ''}>{formatRelativeDay(workout.startedAt, Date.now(), settings.dateFormat)}</span>
            <span aria-hidden>·</span>
            <span>{formatTime(workout.startedAt)}</span>
            {formatRelativeDay(workout.startedAt).startsWith('Hace') && (
              <>
                <span aria-hidden>·</span>
                <span>{formatDateShort(workout.startedAt, settings.dateFormat)}</span>
              </>
            )}
          </div>
          <h3 className="mt-1 truncate text-[17px] font-semibold">{workout.name}</h3>
        </div>
        <ChevronRight size={20} className="mt-1 shrink-0 text-ink-3" aria-hidden />
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <Clock size={15} aria-hidden /> {formatDuration(s.durationMs)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ListChecks size={15} aria-hidden /> {s.exerciseCount} {s.exerciseCount === 1 ? 'ejercicio' : 'ejercicios'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Layers size={15} aria-hidden /> {s.completedSets} {s.completedSets === 1 ? 'serie' : 'series'}
        </span>
      </div>
      {s.muscles.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {s.muscles.slice(0, 4).map((m) => (
            <Badge key={m}>{MUSCLE_LABEL[m]}</Badge>
          ))}
          {s.muscles.length > 4 && <Badge>+{s.muscles.length - 4}</Badge>}
        </div>
      )}
    </PressableCard>
  );
}
