import { useLiveQuery } from 'dexie-react-hooks';
import { Copy, Pencil, Play, Star, Trash } from 'lucide-react';
import { db } from '../db/database';
import { Button, IconButton } from '../components/ui/Button';
import { Badge, Card, SectionTitle } from '../components/ui/Card';
import { useFeedback, useSafeAction } from '../components/ui/Feedback';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { useExerciseMap } from '../hooks/useData';
import { useSettings } from '../hooks/useSettings';
import { formatRest } from '../lib/format';
import { MUSCLE_LABEL, ROUTINE_CATEGORY_LABEL } from '../lib/labels';
import { navigate } from '../router';
import { deleteRoutine, duplicateRoutine, toggleRoutineFavorite } from '../services/routines';
import { ActiveWorkoutExistsError, startWorkout } from '../services/workouts';
import { NotFoundScreen } from './NotFoundScreen';

export function RoutineDetailScreen({ id }: { id: string }) {
  const routine = useLiveQuery(async () => (await db.routines.get(id)) ?? null, [id]);
  const exMap = useExerciseMap();
  const settings = useSettings();
  const safe = useSafeAction();
  const { confirm, toast } = useFeedback();

  if (routine === undefined) return <Screen />;
  if (routine === null) return <NotFoundScreen message="Esta rutina ya no existe." back="/routines" />;

  const muscles = Array.from(new Set(routine.exercises.map((e) => exMap.get(e.exerciseId)?.primaryMuscle).filter(Boolean))) as (keyof typeof MUSCLE_LABEL)[];

  const start = async () => {
    try {
      await startWorkout({ routineId: routine.id });
      navigate('/train');
    } catch (err) {
      if (err instanceof ActiveWorkoutExistsError) {
        toast('Ya tienes un entrenamiento en curso. Finalízalo antes de empezar otro.', 'error', { label: 'Ver', onClick: () => navigate('/train') });
      } else toast(err instanceof Error ? err.message : 'No se pudo empezar.', 'error');
    }
  };

  return (
    <Screen>
      <ScreenHeader
        back="/routines"
        title={routine.name}
        subtitle={ROUTINE_CATEGORY_LABEL[routine.category]}
        actions={
          <IconButton label={routine.favorite ? 'Quitar de favoritas' : 'Marcar como favorita'} aria-pressed={routine.favorite === 1} onClick={() => void safe(() => toggleRoutineFavorite(routine.id))}>
            <Star size={22} className={routine.favorite ? 'fill-current text-accent-text' : ''} />
          </IconButton>
        }
      />
      {routine.description && <p className="-mt-1 mb-4 text-[15px] leading-relaxed text-ink-2">{routine.description}</p>}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {muscles.map((m) => (
          <Badge key={m}>{MUSCLE_LABEL[m]}</Badge>
        ))}
      </div>
      <Button variant="primary" size="xl" block icon={<Play size={20} fill="currentColor" />} onClick={() => void start()} disabled={!routine.exercises.length}>
        Empezar esta rutina
      </Button>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <Button variant="secondary" icon={<Pencil size={16} />} onClick={() => navigate(`/routines/${routine.id}/edit`)}>
          Editar
        </Button>
        <Button
          variant="secondary"
          icon={<Copy size={16} />}
          onClick={async () => {
            const copy = await safe(() => duplicateRoutine(routine.id), 'Rutina duplicada');
            if (copy) navigate(`/routines/${copy.id}`, { replace: true });
          }}
        >
          Duplicar
        </Button>
      </div>

      <SectionTitle>Ejercicios</SectionTitle>
      <Card className="divide-y divide-line">
        {routine.exercises.map((re, i) => {
          const ex = exMap.get(re.exerciseId);
          return (
            <div key={re.id} className="flex items-center gap-3 px-4 py-3.5">
              <span className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-[14px] font-bold text-ink-2">{i + 1}</span>
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => ex && navigate(`/library/${ex.id}`)} disabled={!ex}>
                <span className="block truncate text-[16px] font-medium">{ex?.name ?? 'Ejercicio no disponible'}</span>
                <span className="block truncate text-[13px] text-ink-3">
                  {re.targetSets} × {re.targetReps || '—'} · descanso {formatRest(re.restSec ?? settings.defaultRestSec)}
                  {re.notes ? ` · ${re.notes}` : ''}
                </span>
              </button>
            </div>
          );
        })}
      </Card>
      {routine.notes && (
        <>
          <SectionTitle>Notas</SectionTitle>
          <Card className="p-4 text-[15px] leading-relaxed whitespace-pre-wrap text-ink-2">{routine.notes}</Card>
        </>
      )}
      <Button
        variant="ghost"
        size="lg"
        block
        className="mt-8 text-danger"
        icon={<Trash size={18} />}
        onClick={async () => {
          const ok = await confirm({ title: `¿Eliminar «${routine.name}»?`, message: 'La rutina se eliminará. Los entrenamientos que ya hiciste con ella se conservan en el historial.', confirmLabel: 'Eliminar rutina', danger: true });
          if (!ok) return;
          const r = await safe(async () => {
            await deleteRoutine(routine.id);
            return true;
          }, 'Rutina eliminada');
          if (r) navigate('/routines', { replace: true });
        }}
      >
        Eliminar rutina
      </Button>
    </Screen>
  );
}
