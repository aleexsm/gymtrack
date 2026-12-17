import { useLiveQuery } from 'dexie-react-hooks';
import { ArchiveArrowUp, ChartLine, Pencil, Star, Trash } from 'lucide-react';
import { useEffect, useState } from 'react';
import { db } from '../db/database';
import { Button, IconButton } from '../components/ui/Button';
import { Badge, Card, SectionTitle } from '../components/ui/Card';
import { useFeedback, useSafeAction } from '../components/ui/Feedback';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { useSettings } from '../hooks/useSettings';
import { formatDate, formatWeight } from '../lib/format';
import { EQUIPMENT_LABEL, LOAD_TYPE_HELP, LOAD_TYPE_LABEL, MUSCLE_LABEL } from '../lib/labels';
import { exerciseRecords } from '../lib/stats';
import { navigate } from '../router';
import { removeExercise, restoreExercise, toggleExerciseFavorite, updateExercise } from '../services/exercises';
import { NotFoundScreen } from './NotFoundScreen';

export function ExerciseDetailScreen({ id }: { id: string }) {
  const ex = useLiveQuery(async () => (await db.exercises.get(id)) ?? null, [id]);
  const workouts = useLiveQuery(() => db.workouts.where('exerciseIds').equals(id).toArray(), [id]);
  const settings = useSettings();
  const safe = useSafeAction();
  const { confirm, toast } = useFeedback();
  const [notes, setNotes] = useState('');
  useEffect(() => {
    if (ex) setNotes(ex.notes);
  }, [ex?.id, ex?.notes]); // eslint-disable-line react-hooks/exhaustive-deps

  if (ex === undefined) return <Screen />;
  if (ex === null) return <NotFoundScreen message="Este ejercicio ya no existe." back="/library" />;
  const rec = workouts ? exerciseRecords(workouts, ex) : null;

  return (
    <Screen>
      <ScreenHeader
        back="/library"
        title={ex.name}
        subtitle={`${MUSCLE_LABEL[ex.primaryMuscle]} · ${EQUIPMENT_LABEL[ex.equipment]}`}
        actions={
          <>
            {!ex.archived && (
              <IconButton label={ex.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'} aria-pressed={ex.favorite === 1} onClick={() => void safe(() => toggleExerciseFavorite(ex.id))}>
                <Star size={22} className={ex.favorite ? 'fill-current text-accent-text' : ''} />
              </IconButton>
            )}
            <IconButton label="Editar ejercicio" onClick={() => navigate(`/library/${ex.id}/edit`)}>
              <Pencil size={20} />
            </IconButton>
          </>
        }
      />
      {ex.archived && (
        <Card className="mb-4 flex items-center gap-3 border-warning/30 bg-warning-soft p-3.5">
          <span className="flex-1 text-[14px]">Ejercicio archivado: no aparece al añadir ejercicios, pero su historial se conserva.</span>
          <Button size="sm" variant="secondary" icon={<ArchiveArrowUp size={15} />} onClick={() => void safe(() => restoreExercise(ex.id), 'Ejercicio restaurado')}>
            Restaurar
          </Button>
        </Card>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Badge tone="accent">{MUSCLE_LABEL[ex.primaryMuscle]}</Badge>
        {ex.secondaryMuscles.map((m) => (
          <Badge key={m}>{MUSCLE_LABEL[m]}</Badge>
        ))}
        {ex.isCustom && <Badge tone="warning">Personalizado</Badge>}
      </div>

      {rec && rec.sessions > 0 && (
        <button type="button" onClick={() => navigate(`/progress/exercise/${ex.id}`)} className="press mt-5 flex w-full items-center gap-3 rounded-[20px] border border-line bg-surface p-4 text-left hover:bg-surface-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
            <ChartLine size={20} />
          </span>
          <span className="flex-1">
            <span className="block text-[16px] font-semibold">Ver progreso</span>
            <span className="block text-[13px] text-ink-3">
              {rec.sessions} sesiones
              {rec.bestWeight ? ` · mejor ${formatWeight(rec.bestWeight.weight, settings.unit)}${rec.bestWeight.reps ? ` × ${rec.bestWeight.reps}` : ''}` : ''}
              {rec.lastDate ? ` · última ${formatDate(rec.lastDate, 'short')}` : ''}
            </span>
          </span>
        </button>
      )}

      {ex.description && (
        <>
          <SectionTitle>Descripción</SectionTitle>
          <p className="px-1 text-[15px] leading-relaxed text-ink-2">{ex.description}</p>
        </>
      )}
      {ex.instructions.length > 0 && (
        <>
          <SectionTitle>Instrucciones básicas</SectionTitle>
          <Card className="p-4">
            <ol className="space-y-3">
              {ex.instructions.map((s, i) => (
                <li key={i} className="flex gap-3 text-[15px] leading-snug">
                  <span className="tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[12px] font-bold">{i + 1}</span>
                  <span className="text-ink-2">{s}</span>
                </li>
              ))}
            </ol>
          </Card>
        </>
      )}
      {ex.variants.length > 0 && (
        <>
          <SectionTitle>Variantes</SectionTitle>
          <div className="flex flex-wrap gap-1.5 px-1">
            {ex.variants.map((v) => (
              <Badge key={v}>{v}</Badge>
            ))}
          </div>
        </>
      )}
      <SectionTitle>Registro del peso</SectionTitle>
      <Card className="p-4">
        <p className="text-[15px] font-semibold">
          {LOAD_TYPE_LABEL[ex.loadType]}
          {ex.loadType === 'per_implement' ? ` · ${ex.implements} implemento${ex.implements > 1 ? 's' : ''}` : ''}
          {ex.trackType === 'time' ? ' · por tiempo' : ''}
        </p>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{LOAD_TYPE_HELP[ex.loadType]}</p>
      </Card>

      <SectionTitle>Notas personales</SectionTitle>
      <textarea
        aria-label="Notas personales"
        value={notes}
        maxLength={1000}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => notes !== ex.notes && void safe(() => updateExercise(ex.id, { notes }), 'Notas guardadas')}
        placeholder="Ajustes de la máquina, agarre preferido…"
        className="min-h-[96px] w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 text-ink outline-none placeholder:text-ink-3 focus:border-accent/70"
      />

      {!ex.archived && (
        <Button
          variant="ghost"
          size="lg"
          block
          className="mt-8 text-danger"
          icon={<Trash size={18} />}
          onClick={async () => {
            const ok = await confirm({
              title: ex.isCustom ? `¿Eliminar «${ex.name}»?` : `¿Archivar «${ex.name}»?`,
              message: ex.isCustom
                ? 'Si ya lo has usado en entrenamientos o rutinas se archivará para conservar tu historial; si no, se eliminará.'
                : 'Los ejercicios del catálogo no se eliminan: se archivan y dejan de aparecer al añadir ejercicios. Puedes restaurarlo cuando quieras.',
              confirmLabel: ex.isCustom ? 'Eliminar' : 'Archivar',
              danger: true,
            });
            if (!ok) return;
            const r = await safe(() => removeExercise(ex.id));
            if (r) {
              toast(r === 'archived' ? 'Ejercicio archivado' : 'Ejercicio eliminado');
              if (r === 'deleted') navigate('/library', { replace: true });
            }
          }}
        >
          {ex.isCustom ? 'Eliminar ejercicio' : 'Archivar ejercicio'}
        </Button>
      )}
    </Screen>
  );
}
