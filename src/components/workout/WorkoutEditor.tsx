import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useExerciseMap } from '../../hooks/useData';
import { useSettings } from '../../hooks/useSettings';
import * as W from '../../services/workouts';
import type { Workout } from '../../types/models';
import { ExercisePicker } from '../ExercisePicker';
import { useRestTimer } from '../timer/TimerProvider';
import { Button } from '../ui/Button';
import { useSafeAction } from '../ui/Feedback';
import { ExerciseBlock } from './ExerciseBlock';
import { ExerciseHistorySheet } from './ExerciseHistorySheet';

/** Lista editable de ejercicios y series. Cada cambio se guarda al instante en IndexedDB. */
export function WorkoutEditor({ workout, mode }: { workout: Workout; mode: 'active' | 'edit' }) {
  const settings = useSettings();
  const exMap = useExerciseMap();
  const timer = useRestTimer();
  const safe = useSafeAction();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const id = workout.id;

  return (
    <>
      <div className="space-y-3">
        {workout.exercises.map((we, i) => (
          <ExerciseBlock
            key={we.id}
            we={we}
            exercise={exMap.get(we.exerciseId)}
            workoutId={id}
            settings={settings}
            index={i}
            total={workout.exercises.length}
            showTimer={mode === 'active'}
            actions={{
              addSet: () => void safe(() => W.addSet(id, we.id)),
              updateSet: (setId, patch) => void safe(() => W.updateSet(id, we.id, setId, patch)),
              toggleSet: (setId) =>
                void safe(async () => {
                  const r = await W.toggleSetCompleted(id, we.id, setId);
                  if (r.completed && mode === 'active' && settings.autoStartRest) {
                    timer.start(we.restSec ?? settings.defaultRestSec, { workoutId: id, setId });
                  }
                }),
              duplicateSet: (setId) => void safe(() => W.duplicateSet(id, we.id, setId)),
              removeSet: (setId) => void safe(() => W.removeSet(id, we.id, setId)),
              moveSet: (setId, d) => void safe(() => W.moveSet(id, we.id, setId, d)),
              completeAll: () => void safe(() => W.completeAllSets(id, we.id)),
              setNotes: (n) => void safe(() => W.setExerciseNotes(id, we.id, n)),
              setRest: (s) => void safe(() => W.setExerciseRest(id, we.id, s)),
              move: (d) => void safe(() => W.moveExercise(id, we.id, d)),
              remove: () => void safe(() => W.removeExercise(id, we.id)),
              openHistory: () => setHistoryFor(we.exerciseId),
              openTimer: () => {
                if (!timer.active) timer.start(we.restSec ?? settings.defaultRestSec, { workoutId: id });
                timer.openSheet();
              },
            }}
          />
        ))}
      </div>

      <Button variant="outline" size="xl" block className="mt-4 border-dashed" icon={<Plus size={20} />} onClick={() => setPickerOpen(true)}>
        Añadir ejercicio
      </Button>

      <ExercisePicker open={pickerOpen} onClose={() => setPickerOpen(false)} excludeIds={workout.exerciseIds} onPick={(ids) => void safe(() => W.addExercisesToWorkout(id, ids))} />
      <ExerciseHistorySheet exercise={historyFor ? exMap.get(historyFor) : undefined} open={!!historyFor} onClose={() => setHistoryFor(null)} excludeWorkoutId={id} />
    </>
  );
}
