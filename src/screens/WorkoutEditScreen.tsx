import { useLiveQuery } from 'dexie-react-hooks';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { db } from '../db/database';
import { WorkoutEditor } from '../components/workout/WorkoutEditor';
import { Button } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { useSafeAction } from '../components/ui/Feedback';
import { TextArea, TextField } from '../components/ui/Field';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { goBack } from '../router';
import { renameWorkout, setWorkoutNotes, updateWorkoutTimes } from '../services/workouts';
import { NotFoundScreen } from './NotFoundScreen';

const toLocalInput = (ts: number) => {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocalInput = (v: string): number | null => {
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
};

/** Edición de un entrenamiento ya finalizado. Los cambios en series se guardan al instante. */
export function WorkoutEditScreen({ id }: { id: string }) {
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id]);
  const safe = useSafeAction();
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [timeError, setTimeError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (w && !loaded) {
      setName(w.name);
      setNotes(w.notes);
      setStart(toLocalInput(w.startedAt));
      setEnd(w.endedAt ? toLocalInput(w.endedAt) : '');
      setLoaded(true);
    }
  }, [w, loaded]);

  if (w === undefined) return <Screen />;
  if (w === null) return <NotFoundScreen message="Este entrenamiento ya no existe." back="/history" />;

  const saveTimes = (s: string, e: string) => {
    const a = fromLocalInput(s);
    const b = e ? fromLocalInput(e) : null;
    if (a === null) return setTimeError('La fecha de inicio no es válida.');
    if (b !== null && b < a) return setTimeError('La hora de fin no puede ser anterior al inicio.');
    setTimeError(null);
    void safe(() => updateWorkoutTimes(w.id, a, b));
  };

  return (
    <Screen>
      <ScreenHeader back={`/history/${id}`} title="Editar entrenamiento" compact actions={<Button variant="primary" size="sm" icon={<Check size={16} />} onClick={() => goBack(`/history/${id}`)}>Hecho</Button>} />
      <p className="mt-2 mb-4 rounded-2xl bg-surface-2 px-4 py-3 text-[13px] text-ink-2">Los cambios se guardan automáticamente y las estadísticas se actualizan al momento.</p>
      <Card className="space-y-4 p-4">
        <TextField label="Nombre" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== w.name && void safe(() => renameWorkout(w.id, name))} />
        <div className="grid grid-cols-1 gap-3">
          <TextField label="Inicio" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} onBlur={() => saveTimes(start, end)} />
          <TextField label="Fin" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} onBlur={() => saveTimes(start, end)} error={timeError} />
        </div>
        <TextArea label="Notas" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== w.notes && void safe(() => setWorkoutNotes(w.id, notes))} />
      </Card>
      <SectionTitle>Ejercicios y series</SectionTitle>
      <WorkoutEditor workout={w} mode="edit" />
    </Screen>
  );
}
