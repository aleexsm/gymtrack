import { db } from '../db/database';
import { uid } from '../lib/id';
import type { Routine, Workout, WorkoutExercise, WorkoutSet } from '../types/models';
import { getSettings } from './settings';

export class ActiveWorkoutExistsError extends Error {
  constructor(public readonly workoutId: string) {
    super('Ya hay un entrenamiento en curso. Finalízalo o descártalo antes de empezar otro.');
  }
}

export function newSet(patch: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: uid('s'),
    type: 'normal',
    weight: null,
    reps: null,
    durationSec: null,
    rpe: null,
    rir: null,
    notes: '',
    completed: false,
    completedAt: null,
    ...patch,
  };
}

function deriveIds(w: Workout): string[] {
  return Array.from(new Set(w.exercises.map((e) => e.exerciseId)));
}

export async function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('active').first();
}

/** Última vez que se completó un ejercicio (excluyendo un entrenamiento). */
export async function findLastPerformance(exerciseId: string, excludeWorkoutId?: string) {
  const list = await db.workouts.where('exerciseIds').equals(exerciseId).toArray();
  let best: { workout: Workout; sets: WorkoutSet[] } | null = null;
  for (const w of list) {
    if (w.status !== 'completed' || w.id === excludeWorkoutId) continue;
    const sets = w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter((s) => s.completed));
    if (sets.length && (!best || w.startedAt > best.workout.startedAt)) best = { workout: w, sets };
  }
  return best;
}

/** Crea series nuevas (pendientes) usando la última sesión como referencia. */
function setsFromHistory(history: WorkoutSet[] | undefined, count: number, target?: string): WorkoutSet[] {
  const out: WorkoutSet[] = [];
  for (let i = 0; i < count; i++) {
    const ref = history?.length ? history[Math.min(i, history.length - 1)] : undefined;
    out.push(
      newSet({
        type: ref?.type ?? 'normal',
        weight: ref?.weight ?? null,
        reps: ref?.reps ?? null,
        durationSec: ref?.durationSec ?? null,
        ...(target ? { target } : {}),
      }),
    );
  }
  return out;
}

async function buildWorkoutExercise(
  exerciseId: string,
  opts: { count?: number; target?: string; restSec?: number | null; notes?: string; templateSets?: WorkoutSet[] } = {},
): Promise<WorkoutExercise> {
  const ex = await db.exercises.get(exerciseId);
  if (!ex) throw new Error('El ejercicio no existe.');
  const settings = await getSettings();
  let sets: WorkoutSet[];
  if (opts.templateSets?.length) {
    sets = opts.templateSets.map((s) =>
      newSet({ type: s.type, weight: s.weight, reps: s.reps, durationSec: s.durationSec, ...(s.target ? { target: s.target } : {}) }),
    );
  } else {
    const last = settings.prefillFromLast ? await findLastPerformance(exerciseId) : null;
    const count = opts.count ?? Math.max(1, last?.sets.filter((s) => s.type !== 'warmup').length ?? 1);
    const working = last?.sets.filter((s) => s.type !== 'warmup');
    sets = setsFromHistory(working, count, opts.target);
  }
  return { id: uid('we'), exerciseId, name: ex.name, notes: opts.notes ?? '', restSec: opts.restSec ?? null, sets };
}

interface StartOptions {
  name?: string;
  routineId?: string;
  fromWorkoutId?: string;
  exerciseIds?: string[];
  now?: number;
}

/** Empieza un entrenamiento. Falla si ya hay uno activo. */
export async function startWorkout(opts: StartOptions = {}): Promise<Workout> {
  const now = opts.now ?? Date.now();
  const active = await getActiveWorkout();
  if (active) throw new ActiveWorkoutExistsError(active.id);

  let name = opts.name?.trim() || '';
  let routine: Routine | undefined;
  const exercises: WorkoutExercise[] = [];

  if (opts.routineId) {
    routine = await db.routines.get(opts.routineId);
    if (!routine) throw new Error('La rutina no existe.');
    name ||= routine.name;
    for (const re of routine.exercises) {
      if (!(await db.exercises.get(re.exerciseId))) continue;
      exercises.push(
        await buildWorkoutExercise(re.exerciseId, { count: Math.max(1, re.targetSets), target: re.targetReps, restSec: re.restSec, notes: re.notes }),
      );
    }
  } else if (opts.fromWorkoutId) {
    const prev = await db.workouts.get(opts.fromWorkoutId);
    if (!prev) throw new Error('El entrenamiento de origen no existe.');
    name ||= prev.name;
    for (const we of prev.exercises) {
      if (!(await db.exercises.get(we.exerciseId))) continue;
      const tpl = we.sets.filter((s) => s.completed).length ? we.sets.filter((s) => s.completed) : we.sets;
      const built = await buildWorkoutExercise(we.exerciseId, { templateSets: tpl, restSec: we.restSec });
      exercises.push(built);
    }
  } else if (opts.exerciseIds?.length) {
    for (const id of opts.exerciseIds) exercises.push(await buildWorkoutExercise(id));
  }

  if (!name) name = defaultWorkoutName(now);

  const w: Workout = {
    id: uid('w'),
    name,
    status: 'active',
    startedAt: now,
    endedAt: null,
    pausedAt: null,
    pausedMs: 0,
    routineId: routine?.id ?? null,
    routineName: routine?.name ?? null,
    notes: '',
    exercises,
    exerciseIds: [],
    createdAt: now,
    updatedAt: now,
  };
  w.exerciseIds = deriveIds(w);

  await db.transaction('rw', db.workouts, db.routines, async () => {
    if (await getActiveWorkout()) throw new Error('Ya hay un entrenamiento en curso.');
    await db.workouts.add(w);
    if (routine) await db.routines.update(routine.id, { lastUsedAt: now });
  });
  return w;
}

export function defaultWorkoutName(ts: number): string {
  const h = new Date(ts).getHours();
  if (h < 12) return 'Entrenamiento de mañana';
  if (h < 20) return 'Entrenamiento de tarde';
  return 'Entrenamiento de noche';
}

/**
 * Aplica una modificación a un entrenamiento dentro de una transacción y la guarda.
 * Es la base del autoguardado: cada operación persiste de inmediato.
 */
export async function mutateWorkout(id: string, fn: (w: Workout) => void): Promise<Workout> {
  return db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(id);
    if (!w) throw new Error('El entrenamiento ya no existe.');
    const copy: Workout = structuredClone(w);
    fn(copy);
    copy.exerciseIds = deriveIds(copy);
    copy.updatedAt = Date.now();
    await db.workouts.put(copy);
    return copy;
  });
}

function findWe(w: Workout, weId: string): WorkoutExercise {
  const we = w.exercises.find((e) => e.id === weId);
  if (!we) throw new Error('El ejercicio no está en este entrenamiento.');
  return we;
}

function move<T>(arr: T[], from: number, to: number): void {
  if (from < 0 || from >= arr.length || to < 0 || to >= arr.length) return;
  const [item] = arr.splice(from, 1);
  arr.splice(to, 0, item);
}

export const renameWorkout = (id: string, name: string) =>
  mutateWorkout(id, (w) => {
    w.name = name.trim() || w.name;
  });

export const setWorkoutNotes = (id: string, notes: string) =>
  mutateWorkout(id, (w) => {
    w.notes = notes;
  });

export async function addExercisesToWorkout(id: string, exerciseIds: string[]): Promise<Workout> {
  const built: WorkoutExercise[] = [];
  for (const exId of exerciseIds) built.push(await buildWorkoutExercise(exId));
  const now = Date.now();
  await db.exercises.where('id').anyOf(exerciseIds).modify({ lastUsedAt: now });
  return mutateWorkout(id, (w) => {
    w.exercises.push(...built);
  });
}

export const removeExercise = (id: string, weId: string) =>
  mutateWorkout(id, (w) => {
    w.exercises = w.exercises.filter((e) => e.id !== weId);
  });

export const moveExercise = (id: string, weId: string, delta: number) =>
  mutateWorkout(id, (w) => {
    const i = w.exercises.findIndex((e) => e.id === weId);
    move(w.exercises, i, i + delta);
  });

export const setExerciseNotes = (id: string, weId: string, notes: string) =>
  mutateWorkout(id, (w) => {
    findWe(w, weId).notes = notes;
  });

export const setExerciseRest = (id: string, weId: string, restSec: number | null) =>
  mutateWorkout(id, (w) => {
    findWe(w, weId).restSec = restSec;
  });

/** Añade una serie reutilizando los datos de la anterior. */
export const addSet = (id: string, weId: string) =>
  mutateWorkout(id, (w) => {
    const we = findWe(w, weId);
    const prev = we.sets[we.sets.length - 1];
    we.sets.push(
      newSet(prev ? { type: prev.type === 'warmup' ? 'normal' : prev.type, weight: prev.weight, reps: prev.reps, durationSec: prev.durationSec, ...(prev.target ? { target: prev.target } : {}) } : {}),
    );
  });

export const duplicateSet = (id: string, weId: string, setId: string) =>
  mutateWorkout(id, (w) => {
    const we = findWe(w, weId);
    const i = we.sets.findIndex((s) => s.id === setId);
    if (i < 0) return;
    const s = we.sets[i];
    we.sets.splice(i + 1, 0, newSet({ type: s.type, weight: s.weight, reps: s.reps, durationSec: s.durationSec, rpe: s.rpe, rir: s.rir, ...(s.target ? { target: s.target } : {}) }));
  });

export const updateSet = (id: string, weId: string, setId: string, patch: Partial<Omit<WorkoutSet, 'id'>>) =>
  mutateWorkout(id, (w) => {
    const s = findWe(w, weId).sets.find((x) => x.id === setId);
    if (!s) throw new Error('La serie no existe.');
    Object.assign(s, patch);
    if ('completed' in patch) s.completedAt = patch.completed ? (s.completedAt ?? Date.now()) : null;
  });

export async function toggleSetCompleted(id: string, weId: string, setId: string): Promise<{ workout: Workout; completed: boolean }> {
  let completed = false;
  const workout = await mutateWorkout(id, (w) => {
    const s = findWe(w, weId).sets.find((x) => x.id === setId);
    if (!s) throw new Error('La serie no existe.');
    s.completed = !s.completed;
    s.completedAt = s.completed ? Date.now() : null;
    completed = s.completed;
  });
  return { workout, completed };
}

export const completeAllSets = (id: string, weId: string) =>
  mutateWorkout(id, (w) => {
    const now = Date.now();
    for (const s of findWe(w, weId).sets) {
      if (!s.completed) {
        s.completed = true;
        s.completedAt = now;
      }
    }
  });

export const removeSet = (id: string, weId: string, setId: string) =>
  mutateWorkout(id, (w) => {
    const we = findWe(w, weId);
    we.sets = we.sets.filter((s) => s.id !== setId);
  });

export const moveSet = (id: string, weId: string, setId: string, delta: number) =>
  mutateWorkout(id, (w) => {
    const we = findWe(w, weId);
    const i = we.sets.findIndex((s) => s.id === setId);
    move(we.sets, i, i + delta);
  });

/** Guarda el descanso real tras una serie (si se usó el temporizador). */
export const recordRest = (id: string, setId: string, restSec: number) =>
  mutateWorkout(id, (w) => {
    for (const we of w.exercises) {
      const s = we.sets.find((x) => x.id === setId);
      if (s) s.restSec = restSec;
    }
  });

export const pauseWorkout = (id: string, now = Date.now()) =>
  mutateWorkout(id, (w) => {
    if (w.pausedAt === null) w.pausedAt = now;
  });

export const resumeWorkout = (id: string, now = Date.now()) =>
  mutateWorkout(id, (w) => {
    if (w.pausedAt !== null) {
      w.pausedMs += Math.max(0, now - w.pausedAt);
      w.pausedAt = null;
    }
  });

export interface FinishOptions {
  discardIncomplete?: boolean;
  now?: number;
}

export async function finishWorkout(id: string, opts: FinishOptions = {}): Promise<Workout> {
  const now = opts.now ?? Date.now();
  return db.transaction('rw', db.workouts, db.exercises, async () => {
    const w = await mutateWorkout(id, (x) => {
      if (x.pausedAt !== null) {
        x.pausedMs += Math.max(0, now - x.pausedAt);
        x.pausedAt = null;
      }
      if (opts.discardIncomplete) {
        for (const we of x.exercises) we.sets = we.sets.filter((s) => s.completed);
        x.exercises = x.exercises.filter((we) => we.sets.length > 0);
      }
      x.status = 'completed';
      x.endedAt = now;
    });
    const ids = w.exerciseIds;
    if (ids.length) await db.exercises.where('id').anyOf(ids).modify({ lastUsedAt: now });
    return w;
  });
}

export async function discardWorkout(id: string): Promise<void> {
  await db.workouts.delete(id);
}

export async function deleteWorkout(id: string): Promise<void> {
  await db.workouts.delete(id);
}

export const updateWorkoutTimes = (id: string, startedAt: number, endedAt: number | null) => {
  if (endedAt !== null && endedAt < startedAt) throw new Error('La hora de fin no puede ser anterior al inicio.');
  return mutateWorkout(id, (w) => {
    w.startedAt = startedAt;
    if (w.status === 'completed') w.endedAt = endedAt;
    if (w.endedAt !== null && w.pausedMs > w.endedAt - w.startedAt) w.pausedMs = 0;
  });
};

/** Guarda la estructura de un entrenamiento como una rutina nueva. */
export async function saveWorkoutAsRoutine(workoutId: string, name: string): Promise<Routine> {
  const w = await db.workouts.get(workoutId);
  if (!w) throw new Error('El entrenamiento no existe.');
  const now = Date.now();
  const count = await db.routines.count();
  const routine: Routine = {
    id: uid('r'),
    name: name.trim() || w.name,
    description: `Creada a partir de «${w.name}».`,
    category: 'custom',
    favorite: 0,
    order: count,
    notes: w.notes,
    exercises: w.exercises.map((we) => {
      const working = we.sets.filter((s) => s.type !== 'warmup');
      const reps = working.map((s) => s.reps).filter((r): r is number => r !== null);
      const min = reps.length ? Math.min(...reps) : null;
      const max = reps.length ? Math.max(...reps) : null;
      return {
        id: uid('re'),
        exerciseId: we.exerciseId,
        targetSets: Math.max(1, working.length || we.sets.length),
        targetReps: min === null ? '' : min === max ? String(min) : `${min}-${max}`,
        restSec: we.restSec,
        notes: we.notes,
      };
    }),
    lastUsedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.routines.add(routine);
  return routine;
}
