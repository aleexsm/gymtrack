import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, Minus, Plus, Trash } from 'lucide-react';
import { useEffect, useState } from 'react';
import { db } from '../db/database';
import { ExercisePicker } from '../components/ExercisePicker';
import { Button, IconButton } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { useFeedback } from '../components/ui/Feedback';
import { SelectField, TextArea, TextField } from '../components/ui/Field';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { useExerciseMap } from '../hooks/useData';
import { useSettings } from '../hooks/useSettings';
import { formatRest } from '../lib/format';
import { ROUTINE_CATEGORY_LABEL } from '../lib/labels';
import { goBack, navigate } from '../router';
import { createRoutine, newRoutineExercise, updateRoutine, validateRoutine, type RoutineDraft } from '../services/routines';
import { ROUTINE_CATEGORIES, type RoutineCategory, type RoutineExercise } from '../types/models';

const EMPTY: RoutineDraft = { name: '', description: '', category: 'custom', notes: '', exercises: [] };

export function RoutineEditorScreen({ id }: { id?: string }) {
  const existing = useLiveQuery(async () => (id ? ((await db.routines.get(id)) ?? null) : null), [id]);
  const [draft, setDraft] = useState<RoutineDraft | null>(id ? null : EMPTY);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const exMap = useExerciseMap();
  const settings = useSettings();
  const { toast } = useFeedback();

  useEffect(() => {
    if (id && existing && !draft) setDraft({ name: existing.name, description: existing.description, category: existing.category, notes: existing.notes, exercises: existing.exercises });
  }, [id, existing, draft]);

  if (!draft) return <Screen />;
  const set = (p: Partial<RoutineDraft>) => setDraft({ ...draft, ...p });
  const setEx = (i: number, p: Partial<RoutineExercise>) => set({ exercises: draft.exercises.map((e, j) => (j === i ? { ...e, ...p } : e)) });
  const moveEx = (i: number, d: number) => {
    const arr = [...draft.exercises];
    const j = i + d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    set({ exercises: arr });
  };

  const save = async () => {
    const errs = validateRoutine(draft);
    setErrors(errs);
    if (errs.length) return;
    setSaving(true);
    try {
      if (id) {
        await updateRoutine(id, draft);
        toast('Rutina guardada');
        goBack(`/routines/${id}`);
      } else {
        const r = await createRoutine(draft);
        toast('Rutina creada');
        navigate(`/routines/${r.id}`, { replace: true });
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudo guardar la rutina.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader back={id ? `/routines/${id}` : '/routines'} title={id ? 'Editar rutina' : 'Nueva rutina'} compact actions={<Button variant="primary" size="sm" onClick={() => void save()} disabled={saving}>Guardar</Button>} />
      <div className="space-y-4 pt-3">
        <TextField label="Nombre" placeholder="Ej.: Torso A" value={draft.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} error={errors.includes('La rutina necesita un nombre.') ? 'La rutina necesita un nombre.' : null} />
        <SelectField label="Categoría" value={draft.category} onChange={(e) => set({ category: e.target.value as RoutineCategory })}>
          {ROUTINE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {ROUTINE_CATEGORY_LABEL[c]}
            </option>
          ))}
        </SelectField>
        <TextField label="Descripción" hint="Opcional" placeholder="Objetivo o enfoque" value={draft.description} maxLength={200} onChange={(e) => set({ description: e.target.value })} />
      </div>

      <SectionTitle>Ejercicios ({draft.exercises.length})</SectionTitle>
      <div className="space-y-2.5">
        {draft.exercises.map((re, i) => {
          const ex = exMap.get(re.exerciseId);
          return (
            <Card key={re.id} className="p-3.5">
              <div className="flex items-center gap-2">
                <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-[13px] font-bold text-ink-2">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{ex?.name ?? 'Ejercicio no disponible'}</span>
                <IconButton label="Subir" size="sm" disabled={i === 0} onClick={() => moveEx(i, -1)}>
                  <ArrowUp size={16} />
                </IconButton>
                <IconButton label="Bajar" size="sm" disabled={i === draft.exercises.length - 1} onClick={() => moveEx(i, 1)}>
                  <ArrowDown size={16} />
                </IconButton>
                <IconButton label={`Quitar ${ex?.name ?? 'ejercicio'}`} size="sm" className="text-danger" onClick={() => set({ exercises: draft.exercises.filter((_, j) => j !== i) })}>
                  <Trash size={16} />
                </IconButton>
              </div>
              <div className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2.5">
                <span className="text-[13px] text-ink-2">Series</span>
                <div className="flex items-center gap-2">
                  <IconButton label="Menos series" variant="secondary" size="sm" disabled={re.targetSets <= 1} onClick={() => setEx(i, { targetSets: re.targetSets - 1 })}>
                    <Minus size={16} />
                  </IconButton>
                  <span className="tabular w-8 text-center text-[17px] font-bold" aria-live="polite">{re.targetSets}</span>
                  <IconButton label="Más series" variant="secondary" size="sm" disabled={re.targetSets >= 20} onClick={() => setEx(i, { targetSets: re.targetSets + 1 })}>
                    <Plus size={16} />
                  </IconButton>
                </div>
                <label htmlFor={`reps-${re.id}`} className="text-[13px] text-ink-2">
                  Reps objetivo
                </label>
                <input
                  id={`reps-${re.id}`}
                  value={re.targetReps}
                  maxLength={12}
                  inputMode="text"
                  placeholder="8-12"
                  onChange={(e) => setEx(i, { targetReps: e.target.value.replace(/[^0-9\-–,\s]/g, '') })}
                  className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-ink outline-none focus:border-accent/70"
                />
                <label htmlFor={`rest-${re.id}`} className="text-[13px] text-ink-2">
                  Descanso
                </label>
                <select
                  id={`rest-${re.id}`}
                  value={re.restSec ?? ''}
                  onChange={(e) => setEx(i, { restSec: e.target.value === '' ? null : Number(e.target.value) })}
                  className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-ink outline-none focus:border-accent/70"
                >
                  <option value="">Predeterminado ({formatRest(settings.defaultRestSec)})</option>
                  {Array.from(new Set([...settings.restPresets, 240, 300])).sort((a, b) => a - b).map((p) => (
                    <option key={p} value={p}>
                      {formatRest(p)}
                    </option>
                  ))}
                </select>
                <label htmlFor={`notes-${re.id}`} className="text-[13px] text-ink-2">
                  Notas
                </label>
                <input
                  id={`notes-${re.id}`}
                  value={re.notes}
                  maxLength={120}
                  placeholder="Opcional"
                  onChange={(e) => setEx(i, { notes: e.target.value })}
                  className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-ink outline-none placeholder:text-ink-3 focus:border-accent/70"
                />
              </div>
            </Card>
          );
        })}
      </div>
      {errors.includes('Añade al menos un ejercicio.') && <p className="mt-2 px-1 text-[13px] text-danger">Añade al menos un ejercicio.</p>}
      <Button variant="outline" size="lg" block className="mt-3 border-dashed" icon={<Plus size={18} />} onClick={() => setPickerOpen(true)}>
        Añadir ejercicios
      </Button>

      <SectionTitle>Notas</SectionTitle>
      <TextArea label="Notas de la rutina" value={draft.notes} maxLength={2000} onChange={(e) => set({ notes: e.target.value })} placeholder="Progresión, calentamiento, indicaciones…" />

      {errors.length > 0 && (
        <div role="alert" className="mt-4 rounded-2xl bg-danger-soft p-3 text-[14px] text-danger">
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}
      <Button variant="primary" size="xl" block className="mt-6" onClick={() => void save()} disabled={saving}>
        {id ? 'Guardar cambios' : 'Crear rutina'}
      </Button>

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        excludeIds={draft.exercises.map((e) => e.exerciseId)}
        onPick={(ids) => set({ exercises: [...draft.exercises, ...ids.map((x) => newRoutineExercise(x))] })}
      />
    </Screen>
  );
}
