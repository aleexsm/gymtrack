import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ChevronRight, Ellipsis, ListChecks, Pause, Pencil, Play, Plus, Repeat, Save, Star, StickyNote, Timer, Trash, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { db } from '../db/database';
import { RestTimerPill } from '../components/timer/RestTimerSheet';
import { useRestTimer } from '../components/timer/TimerProvider';
import { WorkoutEditor } from '../components/workout/WorkoutEditor';
import { Button, IconButton } from '../components/ui/Button';
import { Badge, Card, SectionTitle } from '../components/ui/Card';
import { useFeedback, useSafeAction } from '../components/ui/Feedback';
import { TextArea, TextField } from '../components/ui/Field';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { Sheet } from '../components/ui/Sheet';
import { useActiveWorkout, useCompletedWorkouts, useExerciseMap } from '../hooks/useData';
import { useNow } from '../hooks/useNow';
import { useSettings } from '../hooks/useSettings';
import { cn } from '../lib/cn';
import { formatClock, formatRelativeDay, plural } from '../lib/format';
import { ROUTINE_CATEGORY_LABEL } from '../lib/labels';
import { summarizeWorkout, workoutDurationMs } from '../lib/stats';
import { navigate } from '../router';
import * as W from '../services/workouts';
import type { Workout } from '../types/models';

export function TrainScreen() {
  const active = useActiveWorkout();
  if (active === undefined) return <Screen />;
  return active ? <ActiveWorkoutView workout={active} /> : <StartView />;
}

// ───────────────────────── Inicio de entrenamiento ─────────────────────────

function StartView() {
  const [name, setName] = useState('');
  const safe = useSafeAction();
  const routines = useLiveQuery(() => db.routines.orderBy('order').toArray(), []);
  const favorites = useLiveQuery(() => db.exercises.where('favorite').equals(1).filter((e) => !e.archived).toArray(), []);
  const recent = useCompletedWorkouts();
  const exMap = useExerciseMap();

  const sortedRoutines = useMemo(() => [...(routines ?? [])].sort((a, b) => b.favorite - a.favorite || a.order - b.order), [routines]);

  const start = (opts: Parameters<typeof W.startWorkout>[0]) =>
    void safe(async () => {
      await W.startWorkout({ ...opts, name: name || opts?.name });
      window.scrollTo(0, 0);
    });

  return (
    <Screen>
      <ScreenHeader title="Entrenar" subtitle="Elige cómo quieres empezar" />
      <Card className="p-4">
        <TextField label="Nombre del entrenamiento" hint="Opcional" placeholder={W.defaultWorkoutName(Date.now())} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <Button variant="primary" size="xl" block className="mt-4" icon={<Play size={20} fill="currentColor" />} onClick={() => start({})}>
          Empezar desde cero
        </Button>
      </Card>

      <SectionTitle action={<button type="button" className="h-8 px-1 text-[14px] font-medium text-accent-text" onClick={() => navigate('/routines/new')}>Nueva</button>}>Desde una rutina</SectionTitle>
      {routines && routines.length === 0 && (
        <Card className="p-4 text-[15px] text-ink-2">
          Aún no tienes rutinas.{' '}
          <button type="button" className="font-semibold text-accent-text" onClick={() => navigate('/routines/new')}>
            Crea tu primera rutina
          </button>{' '}
          para cargar ejercicios y series objetivo automáticamente.
        </Card>
      )}
      <div className="space-y-2">
        {sortedRoutines.map((r) => (
          <button key={r.id} type="button" onClick={() => start({ routineId: r.id, name: r.name })} className="press flex min-h-[64px] w-full items-center gap-3 rounded-[20px] border border-line bg-surface px-4 py-3 text-left hover:bg-surface-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-ink-2">
              <ListChecks size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[16px] font-semibold">
                <span className="truncate">{r.name}</span>
                {r.favorite === 1 && <Star size={13} className="shrink-0 fill-current text-accent-text" aria-label="Favorita" />}
              </span>
              <span className="block truncate text-[13px] text-ink-3">
                {ROUTINE_CATEGORY_LABEL[r.category]} · {plural(r.exercises.length, 'ejercicio', 'ejercicios')}
                {r.lastUsedAt ? ` · ${formatRelativeDay(r.lastUsedAt).toLowerCase()}` : ''}
              </span>
            </span>
            <Play size={18} className="shrink-0 text-accent-text" aria-hidden />
          </button>
        ))}
      </div>

      <SectionTitle>Repetir una sesión anterior</SectionTitle>
      {recent && recent.length === 0 && <Card className="p-4 text-[15px] text-ink-2">Cuando completes entrenamientos podrás repetirlos desde aquí con sus ejercicios y pesos.</Card>}
      <div className="space-y-2">
        {(recent ?? []).slice(0, 5).map((w) => {
          const s = summarizeWorkout(w, exMap);
          return (
            <button key={w.id} type="button" onClick={() => start({ fromWorkoutId: w.id, name: w.name })} className="press flex min-h-[64px] w-full items-center gap-3 rounded-[20px] border border-line bg-surface px-4 py-3 text-left hover:bg-surface-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-ink-2">
                <Repeat size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold">{w.name}</span>
                <span className="block truncate text-[13px] text-ink-3">
                  {formatRelativeDay(w.startedAt)} · {plural(s.exerciseCount, 'ejercicio', 'ejercicios')} · {plural(s.completedSets, 'serie', 'series')}
                </span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
            </button>
          );
        })}
      </div>

      <SectionTitle>Desde tus ejercicios favoritos</SectionTitle>
      <Card className="p-4">
        {favorites && favorites.length > 0 ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {favorites.map((f) => (
                <Badge key={f.id}>{f.name}</Badge>
              ))}
            </div>
            <Button variant="secondary" size="lg" block className="mt-4" icon={<Zap size={18} />} onClick={() => start({ exerciseIds: favorites.map((f) => f.id), name: name || 'Favoritos' })}>
              Empezar con {favorites.length} favorito{favorites.length > 1 ? 's' : ''}
            </Button>
          </>
        ) : (
          <p className="text-[15px] text-ink-2">
            Marca ejercicios con la estrella en la{' '}
            <button type="button" className="font-semibold text-accent-text" onClick={() => navigate('/library')}>
              biblioteca
            </button>{' '}
            para empezar sesiones con ellos.
          </p>
        )}
      </Card>
    </Screen>
  );
}

// ───────────────────────── Entrenamiento activo ─────────────────────────

function ActiveWorkoutView({ workout }: { workout: Workout }) {
  const settings = useSettings();
  const exMap = useExerciseMap();
  const now = useNow(1000);
  const timer = useRestTimer();
  const safe = useSafeAction();
  const { confirm, toast } = useFeedback();
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [saveRoutineOpen, setSaveRoutineOpen] = useState(false);

  const s = summarizeWorkout(workout, exMap, now);
  const paused = workout.pausedAt !== null;
  const pct = s.totalSets ? s.completedSets / s.totalSets : 0;
  const pending = s.totalSets - s.completedSets;

  const doFinish = async (discardIncomplete: boolean) => {
    setFinishOpen(false);
    const done = await safe(() => W.finishWorkout(workout.id, { discardIncomplete }));
    if (done) {
      if (timer.active) timer.stop({ log: false });
      navigate(`/history/${done.id}?done=1`, { replace: true });
    }
  };

  const discard = async () => {
    setMenuOpen(false);
    const ok = await confirm({ title: '¿Descartar este entrenamiento?', message: 'Se eliminarán todos los ejercicios y series registrados en esta sesión. No se puede deshacer.', confirmLabel: 'Descartar entrenamiento', danger: true });
    if (!ok) return;
    const r = await safe(async () => {
      await W.discardWorkout(workout.id);
      return true;
    });
    if (r) {
      if (timer.active) timer.stop({ log: false });
      toast('Entrenamiento descartado', 'info');
    }
  };

  return (
    <Screen className={settings.simpleMode ? 'text-[17px]' : ''}>
      <header className="pt-safe sticky top-0 z-30 -mx-4 border-b border-line bg-bg/90 px-4 pb-3 backdrop-blur-xl">
        <div className="flex min-h-[52px] items-center gap-2 pt-1.5">
          <button type="button" onClick={() => setRenameOpen(true)} className="flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 text-left" aria-label={`Nombre: ${workout.name}. Toca para cambiarlo`}>
            <span className="truncate text-[19px] font-bold tracking-tight">{workout.name}</span>
            <Pencil size={14} className="shrink-0 text-ink-3" aria-hidden />
          </button>
          <IconButton label="Más opciones del entrenamiento" onClick={() => setMenuOpen(true)}>
            <Ellipsis size={22} />
          </IconButton>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className={cn('tabular font-display text-[34px] leading-none font-bold tracking-tight', paused && 'text-ink-3')} aria-label={`Tiempo transcurrido ${formatClock(s.durationMs)}`}>
              {formatClock(s.durationMs)}
            </div>
            <div className="mt-1 text-[13px] text-ink-3">
              {paused ? 'En pausa · ' : ''}
              {plural(s.exerciseCount, 'ejercicio', 'ejercicios')} · {s.completedSets}/{s.totalSets} series
            </div>
          </div>
          <RestTimerPill />
          {!timer.active && (
            <IconButton
              label="Temporizador de descanso"
              variant="secondary"
              onClick={() => {
                timer.openSheet();
              }}
            >
              <Timer size={22} />
            </IconButton>
          )}
          <IconButton label={paused ? 'Reanudar entrenamiento' : 'Pausar entrenamiento'} variant="secondary" onClick={() => void safe(() => (paused ? W.resumeWorkout(workout.id) : W.pauseWorkout(workout.id)))}>
            {paused ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}
          </IconButton>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-label="Progreso de la sesión" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${pct * 100}%` }} />
        </div>
      </header>

      {paused && (
        <Card className="mt-4 flex items-center gap-3 border-warning/30 bg-warning-soft p-3.5">
          <Pause size={18} className="text-warning" aria-hidden />
          <span className="flex-1 text-[14px]">Entrenamiento en pausa: el tiempo no corre.</span>
          <Button size="sm" variant="secondary" onClick={() => void safe(() => W.resumeWorkout(workout.id))}>
            Reanudar
          </Button>
        </Card>
      )}

      {workout.notes && (
        <button type="button" onClick={() => setNotesOpen(true)} className="mt-4 flex w-full items-start gap-2 rounded-2xl bg-surface-2 px-4 py-3 text-left text-[14px] text-ink-2">
          <StickyNote size={16} className="mt-0.5 shrink-0" aria-hidden />
          {workout.notes}
        </button>
      )}

      <div className="mt-4">
        {workout.exercises.length === 0 && (
          <div className="mb-4 rounded-[20px] border border-dashed border-line-strong px-6 py-8 text-center">
            <p className="text-[17px] font-semibold">Añade tu primer ejercicio</p>
            <p className="mt-1 text-[14px] text-ink-2">Busca en la biblioteca o filtra por grupo muscular.</p>
          </div>
        )}
        <WorkoutEditor workout={workout} mode="active" />
      </div>

      <Button variant="primary" size="xl" block className="mt-6" icon={<Check size={20} strokeWidth={3} />} onClick={() => setFinishOpen(true)}>
        Finalizar entrenamiento
      </Button>

      {/* Menú */}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Entrenamiento">
        <div className="flex flex-col gap-2">
          <Button variant="secondary" size="lg" block className="justify-start" icon={<Pencil size={18} />} onClick={() => { setMenuOpen(false); setRenameOpen(true); }}>
            Cambiar nombre
          </Button>
          <Button variant="secondary" size="lg" block className="justify-start" icon={<StickyNote size={18} />} onClick={() => { setMenuOpen(false); setNotesOpen(true); }}>
            Notas del entrenamiento
          </Button>
          <Button variant="secondary" size="lg" block className="justify-start" icon={<Save size={18} />} disabled={!workout.exercises.length} onClick={() => { setMenuOpen(false); setSaveRoutineOpen(true); }}>
            Guardar como rutina
          </Button>
          <Button variant="secondary" size="lg" block className="justify-start" icon={<Plus size={18} />} onClick={() => { setMenuOpen(false); navigate('/library/new'); }}>
            Crear ejercicio nuevo
          </Button>
          <Button variant="danger" size="lg" block className="justify-start" icon={<Trash size={18} />} onClick={() => void discard()}>
            Descartar entrenamiento
          </Button>
        </div>
      </Sheet>

      <RenameSheet open={renameOpen} onClose={() => setRenameOpen(false)} initial={workout.name} title="Nombre del entrenamiento" onSave={(n) => void safe(() => W.renameWorkout(workout.id, n))} />
      <NotesSheet open={notesOpen} onClose={() => setNotesOpen(false)} initial={workout.notes} onSave={(n) => void safe(() => W.setWorkoutNotes(workout.id, n))} />
      <RenameSheet
        open={saveRoutineOpen}
        onClose={() => setSaveRoutineOpen(false)}
        initial={workout.name}
        title="Guardar como rutina"
        cta="Guardar rutina"
        onSave={(n) => void safe(() => W.saveWorkoutAsRoutine(workout.id, n), 'Rutina guardada')}
      />

      {/* Finalizar */}
      <Sheet open={finishOpen} onClose={() => setFinishOpen(false)} title="Finalizar entrenamiento">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-surface-2 p-3">
            <p className="tabular text-[22px] font-bold">{formatClock(workoutDurationMs(workout, now))}</p>
            <p className="text-[12px] text-ink-3">Duración</p>
          </div>
          <div className="rounded-2xl bg-surface-2 p-3">
            <p className="tabular text-[22px] font-bold">{s.exerciseCount}</p>
            <p className="text-[12px] text-ink-3">Ejercicios</p>
          </div>
          <div className="rounded-2xl bg-surface-2 p-3">
            <p className="tabular text-[22px] font-bold">{s.completedSets}</p>
            <p className="text-[12px] text-ink-3">Series hechas</p>
          </div>
        </div>
        {s.completedSets === 0 && <p className="mt-4 text-[14px] leading-relaxed text-warning">No has marcado ninguna serie como completada. Las estadísticas solo cuentan series completadas.</p>}
        {pending > 0 ? (
          <>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
              Tienes {pending} serie{pending > 1 ? 's' : ''} sin completar. ¿Qué quieres hacer con ella{pending > 1 ? 's' : ''}?
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              <Button variant="primary" size="lg" block onClick={() => void doFinish(true)}>
                Descartar pendientes y finalizar
              </Button>
              <Button variant="secondary" size="lg" block onClick={() => void doFinish(false)}>
                Conservarlas sin completar
              </Button>
              <Button variant="ghost" size="lg" block onClick={() => setFinishOpen(false)}>
                Seguir entrenando
              </Button>
            </div>
          </>
        ) : (
          <div className="mt-5 flex flex-col gap-2.5">
            <Button variant="primary" size="lg" block onClick={() => void doFinish(false)}>
              Finalizar y guardar
            </Button>
            <Button variant="ghost" size="lg" block onClick={() => setFinishOpen(false)}>
              Seguir entrenando
            </Button>
          </div>
        )}
      </Sheet>
    </Screen>
  );
}

export function RenameSheet({ open, onClose, initial, title, onSave, cta = 'Guardar' }: { open: boolean; onClose: () => void; initial: string; title: string; onSave: (v: string) => void; cta?: string }) {
  const [v, setV] = useState(initial);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setV(initial);
  }
  const submit = () => {
    if (!v.trim()) return;
    onSave(v.trim());
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <TextField label="Nombre" value={v} maxLength={80} onChange={(e) => setV(e.target.value)} autoFocus error={v.trim() ? null : 'El nombre no puede estar vacío.'} />
        <Button type="submit" variant="primary" size="lg" block className="mt-4" disabled={!v.trim()}>
          {cta}
        </Button>
      </form>
    </Sheet>
  );
}

export function NotesSheet({ open, onClose, initial, onSave }: { open: boolean; onClose: () => void; initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setV(initial);
  }
  return (
    <Sheet open={open} onClose={onClose} title="Notas">
      <TextArea label="Notas del entrenamiento" value={v} maxLength={2000} onChange={(e) => setV(e.target.value)} placeholder="Cómo te has sentido, cambios, objetivos…" />
      <Button
        variant="primary"
        size="lg"
        block
        className="mt-4"
        onClick={() => {
          onSave(v);
          onClose();
        }}
      >
        Guardar notas
      </Button>
    </Sheet>
  );
}
