/**
 * Cálculos de estadísticas (funciones puras).
 *
 * FÓRMULAS
 * - Serie completada: serie con `completed = true`.
 * - Serie de calentamiento: completada y `type = 'warmup'`. No cuenta como serie de trabajo ni para volumen.
 * - Serie de trabajo: completada y `type` ∈ {normal, drop}.
 * - Volumen anotado (kg) de una serie de trabajo = peso × repeticiones × implementos,
 *   solo si el ejercicio tiene carga comparable (loadType total, per_implement o added),
 *   el ejercicio se mide por repeticiones y hay peso > 0 y repeticiones > 0 anotados.
 *   En `added` el peso es solo el lastre. `assisted`, `bodyweight` y `none` no suman volumen.
 * - Duración de sesión = fin − inicio − tiempo en pausa.
 * - Series por grupo muscular = series de trabajo atribuidas al músculo principal del ejercicio.
 */
import type { Exercise, LoadType, Muscle, Workout, WorkoutSet } from '../types/models';
import { addDays, dayKey, monthKey, startOfDay, startOfWeek } from './dates';

export type ExerciseMap = Map<string, Exercise>;

export const VOLUME_LOAD_TYPES: readonly LoadType[] = ['total', 'per_implement', 'added'];

export function workoutDurationMs(w: Workout, now = Date.now()): number {
  const end = w.endedAt ?? now;
  const pausedNow = w.pausedAt !== null && w.endedAt === null ? now - w.pausedAt : 0;
  return Math.max(0, end - w.startedAt - w.pausedMs - pausedNow);
}

export function isWorkingSet(s: WorkoutSet): boolean {
  return s.completed && s.type !== 'warmup';
}

export function isWarmupSet(s: WorkoutSet): boolean {
  return s.completed && s.type === 'warmup';
}

export function hasComparableLoad(ex: Pick<Exercise, 'loadType' | 'trackType'> | undefined): boolean {
  return !!ex && ex.trackType === 'reps' && VOLUME_LOAD_TYPES.includes(ex.loadType);
}

/** Volumen anotado de una serie en kg, o 0 si no aplica. */
export function setVolumeKg(s: WorkoutSet, ex: Pick<Exercise, 'loadType' | 'trackType' | 'implements'> | undefined): number {
  if (!isWorkingSet(s) || !hasComparableLoad(ex)) return 0;
  if (s.weight === null || s.reps === null || s.weight <= 0 || s.reps <= 0) return 0;
  const mult = ex!.loadType === 'per_implement' ? ex!.implements : 1;
  return s.weight * s.reps * mult;
}

export interface WorkoutSummary {
  exerciseCount: number;
  completedSets: number;
  workingSets: number;
  warmupSets: number;
  totalSets: number;
  reps: number;
  volumeKg: number;
  muscles: Muscle[];
  durationMs: number;
}

export function summarizeWorkout(w: Workout, exMap: ExerciseMap, now = Date.now()): WorkoutSummary {
  let completedSets = 0;
  let workingSets = 0;
  let warmupSets = 0;
  let totalSets = 0;
  let reps = 0;
  let volumeKg = 0;
  const muscleCount = new Map<Muscle, number>();
  for (const we of w.exercises) {
    const ex = exMap.get(we.exerciseId);
    for (const s of we.sets) {
      totalSets++;
      if (!s.completed) continue;
      completedSets++;
      if (s.type === 'warmup') {
        warmupSets++;
        continue;
      }
      workingSets++;
      if (s.reps !== null && s.reps > 0) reps += s.reps;
      volumeKg += setVolumeKg(s, ex);
      if (ex) muscleCount.set(ex.primaryMuscle, (muscleCount.get(ex.primaryMuscle) ?? 0) + 1);
    }
    // Un ejercicio añadido pero sin series completadas también indica el músculo, con peso 0.
    if (ex && !muscleCount.has(ex.primaryMuscle) && we.sets.some((s) => s.completed)) {
      muscleCount.set(ex.primaryMuscle, 0);
    }
  }
  const muscles = [...muscleCount.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m);
  return {
    exerciseCount: w.exercises.length,
    completedSets,
    workingSets,
    warmupSets,
    totalSets,
    reps,
    volumeKg,
    muscles,
    durationMs: workoutDurationMs(w, now),
  };
}

export function completedWorkouts(workouts: Workout[]): Workout[] {
  return workouts.filter((w) => w.status === 'completed').sort((a, b) => b.startedAt - a.startedAt);
}

export interface PeriodSummary {
  workouts: number;
  completedSets: number;
  workingSets: number;
  reps: number;
  durationMs: number;
  volumeKg: number;
  activeDays: number;
}

export function summarizePeriod(workouts: Workout[], exMap: ExerciseMap, from: number, to: number): PeriodSummary {
  const res: PeriodSummary = { workouts: 0, completedSets: 0, workingSets: 0, reps: 0, durationMs: 0, volumeKg: 0, activeDays: 0 };
  const days = new Set<string>();
  for (const w of workouts) {
    if (w.status !== 'completed' || w.startedAt < from || w.startedAt > to) continue;
    const s = summarizeWorkout(w, exMap);
    res.workouts++;
    res.completedSets += s.completedSets;
    res.workingSets += s.workingSets;
    res.reps += s.reps;
    res.durationMs += s.durationMs;
    res.volumeKg += s.volumeKg;
    days.add(dayKey(w.startedAt));
  }
  res.activeDays = days.size;
  return res;
}

export function weekSummary(workouts: Workout[], exMap: ExerciseMap, now = Date.now()): PeriodSummary {
  const from = startOfWeek(now);
  return summarizePeriod(workouts, exMap, from, addDays(from, 7) - 1);
}

export interface DayActivity {
  key: string;
  ts: number;
  workouts: number;
  sets: number;
  minutes: number;
}

/** Actividad de los últimos `days` días (incluido hoy), en orden cronológico. */
export function dailyActivity(workouts: Workout[], exMap: ExerciseMap, days = 7, now = Date.now()): DayActivity[] {
  const today = startOfDay(now);
  const out: DayActivity[] = [];
  const index = new Map<string, DayActivity>();
  for (let i = days - 1; i >= 0; i--) {
    const ts = addDays(today, -i);
    const d: DayActivity = { key: dayKey(ts), ts, workouts: 0, sets: 0, minutes: 0 };
    out.push(d);
    index.set(d.key, d);
  }
  for (const w of workouts) {
    if (w.status !== 'completed') continue;
    const d = index.get(dayKey(w.startedAt));
    if (!d) continue;
    const s = summarizeWorkout(w, exMap);
    d.workouts++;
    d.sets += s.workingSets;
    d.minutes += Math.round(s.durationMs / 60000);
  }
  return out;
}

export interface GeneralStats {
  totalWorkouts: number;
  completedSets: number;
  workingSets: number;
  warmupSets: number;
  reps: number;
  durationMs: number;
  avgDurationMs: number;
  volumeKg: number;
  /** Entrenamientos por semana desde el primero registrado. */
  perWeek: number;
  firstAt: number | null;
}

export function generalStats(workouts: Workout[], exMap: ExerciseMap, now = Date.now()): GeneralStats {
  const done = completedWorkouts(workouts);
  const res: GeneralStats = {
    totalWorkouts: done.length,
    completedSets: 0,
    workingSets: 0,
    warmupSets: 0,
    reps: 0,
    durationMs: 0,
    avgDurationMs: 0,
    volumeKg: 0,
    perWeek: 0,
    firstAt: null,
  };
  for (const w of done) {
    const s = summarizeWorkout(w, exMap);
    res.completedSets += s.completedSets;
    res.workingSets += s.workingSets;
    res.warmupSets += s.warmupSets;
    res.reps += s.reps;
    res.durationMs += s.durationMs;
    res.volumeKg += s.volumeKg;
  }
  if (done.length) {
    res.avgDurationMs = res.durationMs / done.length;
    res.firstAt = done[done.length - 1].startedAt;
    const weeks = Math.max(1, (startOfWeek(now) - startOfWeek(res.firstAt)) / (7 * 86_400_000) + 1);
    res.perWeek = done.length / weeks;
  }
  return res;
}

export interface MonthBucket {
  key: string;
  ts: number;
  workouts: number;
  workingSets: number;
  volumeKg: number;
  durationMs: number;
}

/** Últimos `months` meses (incluido el actual). */
export function monthlyBuckets(workouts: Workout[], exMap: ExerciseMap, months = 6, now = Date.now()): MonthBucket[] {
  const base = new Date(now);
  const out: MonthBucket[] = [];
  const index = new Map<string, MonthBucket>();
  for (let i = months - 1; i >= 0; i--) {
    const ts = new Date(base.getFullYear(), base.getMonth() - i, 1).getTime();
    const b: MonthBucket = { key: monthKey(ts), ts, workouts: 0, workingSets: 0, volumeKg: 0, durationMs: 0 };
    out.push(b);
    index.set(b.key, b);
  }
  for (const w of workouts) {
    if (w.status !== 'completed') continue;
    const b = index.get(monthKey(w.startedAt));
    if (!b) continue;
    const s = summarizeWorkout(w, exMap);
    b.workouts++;
    b.workingSets += s.workingSets;
    b.volumeKg += s.volumeKg;
    b.durationMs += s.durationMs;
  }
  return out;
}

export interface MuscleStat {
  muscle: Muscle;
  workingSets: number;
  sessions: number;
}

export function muscleStats(workouts: Workout[], exMap: ExerciseMap, from: number, to: number): MuscleStat[] {
  const map = new Map<Muscle, { sets: number; sessions: Set<string> }>();
  for (const w of workouts) {
    if (w.status !== 'completed' || w.startedAt < from || w.startedAt > to) continue;
    for (const we of w.exercises) {
      const ex = exMap.get(we.exerciseId);
      if (!ex) continue;
      const sets = we.sets.filter(isWorkingSet).length;
      if (!sets) continue;
      const m = map.get(ex.primaryMuscle) ?? { sets: 0, sessions: new Set<string>() };
      m.sets += sets;
      m.sessions.add(w.id);
      map.set(ex.primaryMuscle, m);
    }
  }
  return [...map.entries()]
    .map(([muscle, v]) => ({ muscle, workingSets: v.sets, sessions: v.sessions.size }))
    .sort((a, b) => b.workingSets - a.workingSets);
}

// ───────────────────────── Por ejercicio ─────────────────────────

export interface ExerciseSession {
  workoutId: string;
  workoutName: string;
  date: number;
  sets: WorkoutSet[];
  workingSets: number;
  reps: number;
  /** Mejor carga de la sesión (máx.; en asistidos, la mínima asistencia). null si no hay carga. */
  bestWeight: number | null;
  /** Reps de la serie con la mejor carga. */
  bestWeightReps: number | null;
  maxReps: number | null;
  maxDurationSec: number | null;
  volumeKg: number;
}

export function exerciseSessions(workouts: Workout[], ex: Exercise): ExerciseSession[] {
  const out: ExerciseSession[] = [];
  for (const w of workouts) {
    if (w.status !== 'completed') continue;
    const sets = w.exercises.filter((we) => we.exerciseId === ex.id).flatMap((we) => we.sets);
    const working = sets.filter(isWorkingSet);
    if (!working.length) continue;
    let bestWeight: number | null = null;
    let bestWeightReps: number | null = null;
    let maxReps: number | null = null;
    let maxDur: number | null = null;
    let reps = 0;
    let volume = 0;
    for (const s of working) {
      if (s.reps !== null) {
        reps += s.reps;
        maxReps = Math.max(maxReps ?? 0, s.reps);
      }
      if (s.durationSec !== null) maxDur = Math.max(maxDur ?? 0, s.durationSec);
      volume += setVolumeKg(s, ex);
      if (s.weight !== null && s.weight > 0 && ex.loadType !== 'bodyweight' && ex.loadType !== 'none') {
        const better =
          bestWeight === null ||
          (ex.loadType === 'assisted' ? s.weight < bestWeight : s.weight > bestWeight) ||
          (s.weight === bestWeight && (s.reps ?? 0) > (bestWeightReps ?? 0));
        if (better) {
          bestWeight = s.weight;
          bestWeightReps = s.reps;
        }
      }
    }
    out.push({
      workoutId: w.id,
      workoutName: w.name,
      date: w.startedAt,
      sets,
      workingSets: working.length,
      reps,
      bestWeight,
      bestWeightReps,
      maxReps,
      maxDurationSec: maxDur,
      volumeKg: volume,
    });
  }
  return out.sort((a, b) => a.date - b.date);
}

export interface ExerciseRecords {
  sessions: number;
  lastDate: number | null;
  bestWeight: { weight: number; reps: number | null; date: number } | null;
  bestReps: { reps: number; weight: number | null; date: number } | null;
  bestVolumeSession: { volumeKg: number; date: number } | null;
  bestDurationSec: { sec: number; date: number } | null;
  /** Para cada carga (kg), las máximas repeticiones conseguidas. Ordenado por carga desc. */
  repsAtWeight: { weight: number; reps: number; date: number }[];
}

export function exerciseRecords(workouts: Workout[], ex: Exercise): ExerciseRecords {
  const sessions = exerciseSessions(workouts, ex);
  const rec: ExerciseRecords = {
    sessions: sessions.length,
    lastDate: sessions.length ? sessions[sessions.length - 1].date : null,
    bestWeight: null,
    bestReps: null,
    bestVolumeSession: null,
    bestDurationSec: null,
    repsAtWeight: [],
  };
  const atWeight = new Map<number, { reps: number; date: number }>();
  const usesLoad = ex.loadType !== 'bodyweight' && ex.loadType !== 'none';
  for (const ses of sessions) {
    for (const s of ses.sets.filter(isWorkingSet)) {
      if (usesLoad && s.weight !== null && s.weight > 0) {
        const b = rec.bestWeight;
        const better =
          !b ||
          (ex.loadType === 'assisted' ? s.weight < b.weight : s.weight > b.weight) ||
          (s.weight === b.weight && (s.reps ?? 0) > (b.reps ?? 0));
        if (better) rec.bestWeight = { weight: s.weight, reps: s.reps, date: ses.date };
        if (s.reps !== null && s.reps > 0) {
          const key = Math.round(s.weight * 1000) / 1000;
          const cur = atWeight.get(key);
          if (!cur || s.reps > cur.reps) atWeight.set(key, { reps: s.reps, date: ses.date });
        }
      }
      if (s.reps !== null && s.reps > 0 && (!rec.bestReps || s.reps > rec.bestReps.reps)) {
        rec.bestReps = { reps: s.reps, weight: s.weight, date: ses.date };
      }
      if (s.durationSec !== null && s.durationSec > 0 && (!rec.bestDurationSec || s.durationSec > rec.bestDurationSec.sec)) {
        rec.bestDurationSec = { sec: s.durationSec, date: ses.date };
      }
    }
    if (ses.volumeKg > 0 && (!rec.bestVolumeSession || ses.volumeKg > rec.bestVolumeSession.volumeKg)) {
      rec.bestVolumeSession = { volumeKg: ses.volumeKg, date: ses.date };
    }
  }
  rec.repsAtWeight = [...atWeight.entries()]
    .map(([weight, v]) => ({ weight, reps: v.reps, date: v.date }))
    .sort((a, b) => b.weight - a.weight);
  return rec;
}

/** Último registro de un ejercicio antes de `beforeTs` (para referencia durante el entrenamiento). */
export function lastPerformance(
  workouts: Workout[],
  exerciseId: string,
  excludeWorkoutId?: string,
): { workout: Workout; sets: WorkoutSet[] } | null {
  let best: { workout: Workout; sets: WorkoutSet[] } | null = null;
  for (const w of workouts) {
    if (w.status !== 'completed' || w.id === excludeWorkoutId) continue;
    const sets = w.exercises.filter((we) => we.exerciseId === exerciseId).flatMap((we) => we.sets.filter((s) => s.completed));
    if (!sets.length) continue;
    if (!best || w.startedAt > best.workout.startedAt) best = { workout: w, sets };
  }
  return best;
}
