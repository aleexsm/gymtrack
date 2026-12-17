import { useLiveQuery } from 'dexie-react-hooks';
import { CircleCheck, Pencil, Repeat, Save, Trash } from 'lucide-react';
import { useState } from 'react';
import { db } from '../db/database';
import { setSummary } from '../components/workout/SetRow';
import { Button } from '../components/ui/Button';
import { Badge, Card, SectionTitle } from '../components/ui/Card';
import { useFeedback, useSafeAction } from '../components/ui/Feedback';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { useExerciseMap } from '../hooks/useData';
import { useSettings } from '../hooks/useSettings';
import { capitalize, formatCompact, formatDate, formatDuration, formatNumber, formatRest, formatTime, kgToUnit } from '../lib/format';
import { MUSCLE_LABEL, SET_TYPE_LABEL } from '../lib/labels';
import { summarizeWorkout } from '../lib/stats';
import { navigate, queryParam, usePath } from '../router';
import { ActiveWorkoutExistsError, deleteWorkout, saveWorkoutAsRoutine, startWorkout } from '../services/workouts';
import { NotFoundScreen } from './NotFoundScreen';
import { RenameSheet } from './TrainScreen';

export function WorkoutDetailScreen({ id }: { id: string }) {
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id]);
  const exMap = useExerciseMap();
  const settings = useSettings();
  const path = usePath();
  const justDone = queryParam(path, 'done') === '1';
  const safe = useSafeAction();
  const { confirm, toast } = useFeedback();
  const [saveOpen, setSaveOpen] = useState(false);

  if (w === undefined) return <Screen />;
  if (w === null) return <NotFoundScreen message="Este entrenamiento ya no existe." back="/history" />;
  if (w.status === 'active') {
    navigate('/train', { replace: true });
    return null;
  }
  const s = summarizeWorkout(w, exMap);

  const repeat = async () => {
    try {
      await startWorkout({ fromWorkoutId: w.id });
      navigate('/train');
    } catch (err) {
      if (err instanceof ActiveWorkoutExistsError) toast('Ya tienes un entrenamiento en curso.', 'error', { label: 'Ver', onClick: () => navigate('/train') });
      else toast(err instanceof Error ? err.message : 'No se pudo empezar.', 'error');
    }
  };

  return (
    <Screen>
      <ScreenHeader back="/history" title={w.name} subtitle={`${capitalize(formatDate(w.startedAt, settings.dateFormat))} · ${formatTime(w.startedAt)}${w.endedAt ? `–${formatTime(w.endedAt)}` : ''}`} />
      {justDone && (
        <Card className="anim-in mb-4 flex items-center gap-3 border-accent/30 bg-accent-soft p-4">
          <CircleCheck size={28} className="shrink-0 text-accent-text" aria-hidden />
          <div>
            <p className="text-[17px] font-semibold">¡Entrenamiento guardado!</p>
            <p className="text-[14px] text-ink-2">Buen trabajo. Ya forma parte de tu historial y tus estadísticas.</p>
          </div>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <Metric label="Duración" value={formatDuration(s.durationMs)} />
        <Metric label="Series completadas" value={formatNumber(s.completedSets)} sub={s.warmupSets ? `${s.workingSets} de trabajo · ${s.warmupSets} calent.` : undefined} />
        <Metric label="Repeticiones" value={formatNumber(s.reps)} />
        <Metric label="Volumen anotado" value={s.volumeKg ? `${formatCompact(kgToUnit(s.volumeKg, settings.unit))} ${settings.unit}` : '—'} />
      </div>
      {w.routineName && <p className="mt-3 px-1 text-[14px] text-ink-3">Rutina: {w.routineName}</p>}
      {s.muscles.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {s.muscles.map((m) => (
            <Badge key={m}>{MUSCLE_LABEL[m]}</Badge>
          ))}
        </div>
      )}
      {w.notes && (
        <>
          <SectionTitle>Notas</SectionTitle>
          <Card className="p-4 text-[15px] leading-relaxed whitespace-pre-wrap text-ink-2">{w.notes}</Card>
        </>
      )}

      <SectionTitle>Ejercicios</SectionTitle>
      <div className="space-y-3">
        {w.exercises.map((we) => {
          const ex = exMap.get(we.exerciseId);
          return (
            <Card key={we.id} className="p-4">
              <button type="button" className="block w-full text-left" onClick={() => ex && navigate(`/progress/exercise/${ex.id}`)}>
                <h3 className="text-[17px] font-semibold">{ex?.name ?? we.name}</h3>
                <p className="text-[13px] text-ink-3">{ex ? MUSCLE_LABEL[ex.primaryMuscle] : ''}</p>
              </button>
              {we.notes && <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-[13px] text-ink-2">{we.notes}</p>}
              <table className="mt-3 w-full text-[15px]">
                <thead>
                  <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
                    <th className="w-12 pb-1.5 font-semibold">Serie</th>
                    <th className="pb-1.5 font-semibold">Registro{ex && ex.loadType !== 'bodyweight' && ex.loadType !== 'none' ? <span className="normal-case"> ({settings.unit})</span> : null}</th>
                    <th className="pb-1.5 text-right font-semibold">Descanso</th>
                  </tr>
                </thead>
                <tbody>
                  {we.sets.map((st, i) => (
                    <tr key={st.id} className={st.completed ? '' : 'text-ink-3'}>
                      <td className="tabular py-1.5 font-semibold text-ink-2">{st.type === 'normal' ? i + 1 : <span className={st.type === 'warmup' ? 'text-warning' : 'text-info'} title={SET_TYPE_LABEL[st.type]}>{i + 1}{st.type === 'warmup' ? 'C' : 'D'}</span>}</td>
                      <td className="tabular py-1.5">
                        {setSummary(st, ex, settings.unit)}
                        {(st.rpe !== null || st.rir !== null) && <span className="ml-2 text-[12px] text-ink-3">{st.rpe !== null ? `RPE ${formatNumber(st.rpe)}` : ''}{st.rir !== null ? ` RIR ${st.rir}` : ''}</span>}
                        {!st.completed && <span className="ml-2 text-[12px]">(sin completar)</span>}
                        {st.notes && <span className="block text-[12px] text-ink-3 italic">«{st.notes}»</span>}
                      </td>
                      <td className="tabular py-1.5 text-right text-ink-3">{st.restSec ? formatRest(st.restSec) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2">
        <Button variant="primary" size="lg" icon={<Repeat size={18} />} onClick={() => void repeat()}>
          Repetir
        </Button>
        <Button variant="secondary" size="lg" icon={<Pencil size={18} />} onClick={() => navigate(`/history/${w.id}/edit`)}>
          Editar
        </Button>
        <Button variant="secondary" size="lg" className="col-span-2" icon={<Save size={18} />} onClick={() => setSaveOpen(true)} disabled={!w.exercises.length}>
          Guardar como rutina
        </Button>
      </div>
      <Button
        variant="ghost"
        size="lg"
        block
        className="mt-6 text-danger"
        icon={<Trash size={18} />}
        onClick={async () => {
          const ok = await confirm({ title: '¿Eliminar este entrenamiento?', message: `Se borrará «${w.name}» con todas sus series. Las estadísticas se recalcularán. No se puede deshacer.`, confirmLabel: 'Eliminar entrenamiento', danger: true });
          if (!ok) return;
          const r = await safe(async () => {
            await deleteWorkout(w.id);
            return true;
          }, 'Entrenamiento eliminado');
          if (r) navigate('/history', { replace: true });
        }}
      >
        Eliminar entrenamiento
      </Button>
      <RenameSheet
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        initial={w.name}
        title="Guardar como rutina"
        cta="Guardar rutina"
        onSave={async (n) => {
          const r = await safe(() => saveWorkoutAsRoutine(w.id, n), 'Rutina guardada');
          if (r) navigate(`/routines/${r.id}`);
        }}
      />
    </Screen>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[18px] border border-line bg-surface p-3.5">
      <p className="text-[12px] font-medium text-ink-3">{label}</p>
      <p className="tabular mt-1 text-[22px] leading-tight font-bold tracking-tight">{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-ink-3">{sub}</p>}
    </div>
  );
}
