import { useLiveQuery } from 'dexie-react-hooks';
import { ClockArrowLeft, Funnel, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { db } from '../db/database';
import { WorkoutCard } from '../components/WorkoutCard';
import { Button, IconButton } from '../components/ui/Button';
import { Chip } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { SelectField, TextField } from '../components/ui/Field';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { Segmented } from '../components/ui/Segmented';
import { Sheet } from '../components/ui/Sheet';
import { useCompletedWorkouts, useExerciseMap } from '../hooks/useData';
import { addDays, endOfDay, parseDateInput, startOfDay, startOfMonth, startOfWeek } from '../lib/dates';
import { capitalize, LOCALE } from '../lib/format';
import { MUSCLE_LABEL } from '../lib/labels';
import { summarizeWorkout } from '../lib/stats';
import { navigate } from '../router';
import { MUSCLES, type Muscle } from '../types/models';

type Period = 'all' | 'day' | 'week' | 'month' | 'custom';

export function HistoryScreen() {
  const workouts = useCompletedWorkouts();
  const exMap = useExerciseMap();
  const routines = useLiveQuery(() => db.routines.toArray(), []);
  const [period, setPeriod] = useState<Period>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const [routineName, setRoutineName] = useState('');
  const [exerciseId, setExerciseId] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const usedExercises = useMemo(() => {
    const ids = new Set((workouts ?? []).flatMap((w) => w.exerciseIds));
    return [...ids].map((id) => exMap.get(id)).filter((e): e is NonNullable<typeof e> => !!e).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [workouts, exMap]);
  const routineNames = useMemo(() => Array.from(new Set([...(workouts ?? []).map((w) => w.routineName).filter((x): x is string => !!x), ...(routines ?? []).map((r) => r.name)])).sort((a, b) => a.localeCompare(b, 'es')), [workouts, routines]);

  const filtered = useMemo(() => {
    const now = Date.now();
    let range: [number, number] = [-Infinity, Infinity];
    if (period === 'day') range = [startOfDay(now), endOfDay(now)];
    if (period === 'week') range = [startOfWeek(now), addDays(startOfWeek(now), 7) - 1];
    if (period === 'month') range = [startOfMonth(now), Infinity];
    if (period === 'custom') {
      const f = parseDateInput(from);
      const t = parseDateInput(to);
      range = [f ?? -Infinity, t !== null ? endOfDay(t) : Infinity];
    }
    return (workouts ?? []).filter((w) => {
      if (w.startedAt < range[0] || w.startedAt > range[1]) return false;
      if (exerciseId && !w.exerciseIds.includes(exerciseId)) return false;
      if (routineName && w.routineName !== routineName) return false;
      if (muscle && !summarizeWorkout(w, exMap).muscles.includes(muscle)) return false;
      return true;
    });
  }, [workouts, period, from, to, muscle, routineName, exerciseId, exMap]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const w of filtered) {
      const k = capitalize(new Date(w.startedAt).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }));
      map.set(k, [...(map.get(k) ?? []), w]);
    }
    return [...map.entries()];
  }, [filtered]);

  const extraFilters = [muscle, routineName, exerciseId].filter(Boolean).length;
  const clearAll = () => {
    setPeriod('all');
    setMuscle('');
    setRoutineName('');
    setExerciseId('');
    setFrom('');
    setTo('');
  };

  return (
    <Screen>
      <ScreenHeader
        back="/more"
        title="Historial"
        subtitle={workouts ? `${filtered.length} de ${workouts.length} entrenamientos` : undefined}
        actions={
          <IconButton label="Filtros" variant={extraFilters ? 'primary' : 'ghost'} onClick={() => setFiltersOpen(true)}>
            <Funnel size={20} />
          </IconButton>
        }
      />
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {(
          [
            ['all', 'Todo'],
            ['day', 'Hoy'],
            ['week', 'Esta semana'],
            ['month', 'Este mes'],
            ['custom', 'Periodo…'],
          ] as [Period, string][]
        ).map(([p, l]) => (
          <Chip key={p} active={period === p} onClick={() => (p === 'custom' ? (setPeriod('custom'), setFiltersOpen(true)) : setPeriod(p))}>
            {l}
          </Chip>
        ))}
      </div>
      {(extraFilters > 0 || period !== 'all') && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {muscle && <ActiveFilter label={MUSCLE_LABEL[muscle]} onClear={() => setMuscle('')} />}
          {routineName && <ActiveFilter label={routineName} onClear={() => setRoutineName('')} />}
          {exerciseId && <ActiveFilter label={exMap.get(exerciseId)?.name ?? 'Ejercicio'} onClear={() => setExerciseId('')} />}
          <button type="button" onClick={clearAll} className="h-8 px-2 text-[13px] font-medium text-accent-text">
            Quitar filtros
          </button>
        </div>
      )}

      {workouts && workouts.length === 0 && (
        <EmptyState className="mt-6" icon={<ClockArrowLeft size={26} />} title="Sin entrenamientos todavía" action={<Button variant="primary" size="lg" onClick={() => navigate('/train')}>Empezar entrenamiento</Button>}>
          Cada sesión que finalices aparecerá aquí con todos sus ejercicios y series.
        </EmptyState>
      )}
      {workouts && workouts.length > 0 && filtered.length === 0 && <p className="py-12 text-center text-[15px] text-ink-3">Ningún entrenamiento coincide con los filtros.</p>}

      {groups.map(([month, items]) => (
        <section key={month} className="mt-6">
          <h2 className="mb-2.5 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">
            {month} <span className="font-normal">· {items.length}</span>
          </h2>
          <div className="space-y-2.5">
            {items.map((w) => (
              <WorkoutCard key={w.id} workout={w} exMap={exMap} onClick={() => navigate(`/history/${w.id}`)} />
            ))}
          </div>
        </section>
      ))}

      <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filtros" footer={<Button variant="primary" size="lg" block onClick={() => setFiltersOpen(false)}>Ver {filtered.length} resultado{filtered.length === 1 ? '' : 's'}</Button>}>
        <div className="space-y-4">
          <div>
            <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Periodo</p>
            <Segmented<Period> size="sm" label="Periodo" value={period} onChange={setPeriod} options={[{ value: 'all', label: 'Todo' }, { value: 'day', label: 'Día' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }, { value: 'custom', label: 'Otro' }]} />
          </div>
          {period === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Desde" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              <TextField label="Hasta" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          )}
          <SelectField label="Grupo muscular" value={muscle} onChange={(e) => setMuscle(e.target.value as Muscle | '')}>
            <option value="">Todos</option>
            {MUSCLES.map((m) => (
              <option key={m} value={m}>
                {MUSCLE_LABEL[m]}
              </option>
            ))}
          </SelectField>
          <SelectField label="Rutina" value={routineName} onChange={(e) => setRoutineName(e.target.value)}>
            <option value="">Todas</option>
            {routineNames.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </SelectField>
          <SelectField label="Ejercicio" value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
            <option value="">Todos</option>
            {usedExercises.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </SelectField>
          <Button variant="ghost" block onClick={clearAll}>
            Restablecer filtros
          </Button>
        </div>
      </Sheet>
    </Screen>
  );
}

function ActiveFilter({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button type="button" onClick={onClear} className="inline-flex h-8 items-center gap-1 rounded-full bg-accent-soft pr-2 pl-3 text-[13px] font-medium text-accent-text" aria-label={`Quitar filtro ${label}`}>
      {label} <X size={14} aria-hidden />
    </button>
  );
}
