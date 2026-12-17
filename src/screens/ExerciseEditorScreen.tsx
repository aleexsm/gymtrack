import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db/database';
import { Button } from '../components/ui/Button';
import { Chip, SectionTitle } from '../components/ui/Card';
import { useFeedback } from '../components/ui/Feedback';
import { SelectField, TextArea, TextField } from '../components/ui/Field';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { Segmented } from '../components/ui/Segmented';
import { EQUIPMENT_LABEL, LOAD_TYPE_HELP, LOAD_TYPE_LABEL, MUSCLE_LABEL } from '../lib/labels';
import { goBack, navigate } from '../router';
import { createExercise, updateExercise, validateExercise, type ExerciseDraft } from '../services/exercises';
import { EQUIPMENT, LOAD_TYPES, MUSCLES, type Equipment, type LoadType, type Muscle } from '../types/models';

const EMPTY: ExerciseDraft = {
  name: '',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  equipment: 'machine',
  loadType: 'total',
  implements: 1,
  trackType: 'reps',
  description: '',
  instructions: [],
  variants: [],
  notes: '',
};

const defaultLoad = (eq: Equipment): LoadType => (eq === 'dumbbell' ? 'per_implement' : eq === 'bodyweight' ? 'bodyweight' : eq === 'band' ? 'none' : 'total');

export function ExerciseEditorScreen({ id }: { id?: string }) {
  const existing = useLiveQuery(async () => (id ? ((await db.exercises.get(id)) ?? null) : null), [id]);
  const [d, setD] = useState<ExerciseDraft | null>(id ? null : EMPTY);
  const [instr, setInstr] = useState('');
  const [variants, setVariants] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { toast } = useFeedback();

  useEffect(() => {
    if (id && existing && !d) {
      setD({ ...existing });
      setInstr(existing.instructions.join('\n'));
      setVariants(existing.variants.join(', '));
    }
  }, [id, existing, d]);

  if (!d) return <Screen />;
  const set = (p: Partial<ExerciseDraft>) => setD({ ...d, ...p });
  const toggleSecondary = (m: Muscle) => set({ secondaryMuscles: d.secondaryMuscles.includes(m) ? d.secondaryMuscles.filter((x) => x !== m) : [...d.secondaryMuscles, m] });

  const save = async () => {
    const full: ExerciseDraft = {
      ...d,
      instructions: instr.split('\n').map((s) => s.trim()).filter(Boolean),
      variants: variants.split(',').map((s) => s.trim()).filter(Boolean),
      secondaryMuscles: d.secondaryMuscles.filter((m) => m !== d.primaryMuscle),
    };
    const errs = validateExercise(full);
    if (errs.length) {
      setError(errs[0]);
      return;
    }
    setSaving(true);
    try {
      if (id) {
        await updateExercise(id, full);
        toast('Ejercicio guardado');
        goBack(`/library/${id}`);
      } else {
        const ex = await createExercise(full);
        toast('Ejercicio creado');
        navigate(`/library/${ex.id}`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader back={id ? `/library/${id}` : '/library'} title={id ? 'Editar ejercicio' : 'Nuevo ejercicio'} compact actions={<Button variant="primary" size="sm" onClick={() => void save()} disabled={saving}>Guardar</Button>} />
      <div className="space-y-4 pt-3">
        <TextField label="Nombre" value={d.name} maxLength={80} placeholder="Ej.: Press en máquina convergente" onChange={(e) => { set({ name: e.target.value }); setError(null); }} error={error} />
        <SelectField label="Grupo muscular principal" value={d.primaryMuscle} onChange={(e) => set({ primaryMuscle: e.target.value as Muscle })}>
          {MUSCLES.map((m) => (
            <option key={m} value={m}>
              {MUSCLE_LABEL[m]}
            </option>
          ))}
        </SelectField>
        <div>
          <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Músculos secundarios</p>
          <div className="flex flex-wrap gap-2">
            {MUSCLES.filter((m) => m !== d.primaryMuscle).map((m) => (
              <Chip key={m} active={d.secondaryMuscles.includes(m)} onClick={() => toggleSecondary(m)}>
                {MUSCLE_LABEL[m]}
              </Chip>
            ))}
          </div>
        </div>
        <SelectField
          label="Equipamiento"
          value={d.equipment}
          onChange={(e) => {
            const eq = e.target.value as Equipment;
            const lt = id ? d.loadType : defaultLoad(eq);
            set({ equipment: eq, loadType: lt, implements: lt === 'per_implement' ? 2 : 1 });
          }}
        >
          {EQUIPMENT.map((q) => (
            <option key={q} value={q}>
              {EQUIPMENT_LABEL[q]}
            </option>
          ))}
        </SelectField>
      </div>

      <SectionTitle>Cómo se registra</SectionTitle>
      <div className="space-y-4">
        <Segmented label="Medida" value={d.trackType} onChange={(trackType) => set({ trackType })} options={[{ value: 'reps', label: 'Repeticiones' }, { value: 'time', label: 'Tiempo' }]} />
        <SelectField label="Interpretación del peso" value={d.loadType} onChange={(e) => { const lt = e.target.value as LoadType; set({ loadType: lt, implements: lt === 'per_implement' ? (d.implements === 1 && d.loadType !== 'per_implement' ? 2 : d.implements) : 1 }); }}>
          {LOAD_TYPES.map((l) => (
            <option key={l} value={l}>
              {LOAD_TYPE_LABEL[l]}
            </option>
          ))}
        </SelectField>
        <p className="-mt-2 px-1 text-[13px] leading-relaxed text-ink-3">{LOAD_TYPE_HELP[d.loadType]}</p>
        {d.loadType === 'per_implement' && (
          <div>
            <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Implementos por serie</p>
            <Segmented label="Implementos" value={d.implements} onChange={(v) => set({ implements: v })} options={[{ value: 1, label: '1 (unilateral)' }, { value: 2, label: '2 (una en cada mano)' }]} />
          </div>
        )}
      </div>

      <SectionTitle>Información</SectionTitle>
      <div className="space-y-4">
        <TextArea label="Descripción" value={d.description} maxLength={500} onChange={(e) => set({ description: e.target.value })} />
        <TextArea label="Instrucciones (una por línea)" value={instr} maxLength={2000} onChange={(e) => setInstr(e.target.value)} />
        <TextField label="Variantes (separadas por comas)" value={variants} maxLength={300} onChange={(e) => setVariants(e.target.value)} />
        <TextArea label="Notas personales" value={d.notes} maxLength={1000} onChange={(e) => set({ notes: e.target.value })} />
      </div>
      <Button variant="primary" size="xl" block className="mt-6" onClick={() => void save()} disabled={saving}>
        {id ? 'Guardar cambios' : 'Crear ejercicio'}
      </Button>
    </Screen>
  );
}
