/** Modelos de dominio de GYMTRACK. Todos los pesos se almacenan en kilogramos. */

export const MUSCLES = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'abs',
  'fullbody',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const EQUIPMENT = ['machine', 'dumbbell', 'barbell', 'cable', 'bodyweight', 'band', 'other'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

/**
 * Cómo se interpreta el peso anotado:
 * - total: peso total movido (barra + discos, placa de máquina).
 * - per_implement: peso de cada mancuerna/implemento (se multiplica por `implements`).
 * - added: peso corporal + lastre; se anota solo el lastre.
 * - assisted: peso de asistencia (menos es más difícil). No suma volumen.
 * - bodyweight: solo peso corporal, sin carga anotada.
 * - none: sin carga registrada.
 */
export const LOAD_TYPES = ['total', 'per_implement', 'added', 'assisted', 'bodyweight', 'none'] as const;
export type LoadType = (typeof LOAD_TYPES)[number];

export type TrackType = 'reps' | 'time';

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  loadType: LoadType;
  /** Nº de implementos para `per_implement` (2 = dos mancuernas a la vez). */
  implements: 1 | 2;
  trackType: TrackType;
  description: string;
  instructions: string[];
  variants: string[];
  notes: string;
  /** 1 = favorito (IndexedDB no indexa booleanos). */
  favorite: 0 | 1;
  isCustom: boolean;
  archived: boolean;
  lastUsedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export const SET_TYPES = ['warmup', 'normal', 'drop'] as const;
export type SetType = (typeof SET_TYPES)[number];

export interface WorkoutSet {
  id: string;
  type: SetType;
  /** kg; null = sin anotar. */
  weight: number | null;
  reps: number | null;
  /** Segundos, para ejercicios por tiempo. */
  durationSec: number | null;
  rpe: number | null;
  rir: number | null;
  notes: string;
  completed: boolean;
  completedAt: number | null;
  /** Objetivo procedente de la rutina (texto libre, p. ej. "8-12"). */
  target?: string;
  /** Descanso real hasta la siguiente serie (s), si se usó el temporizador. */
  restSec?: number | null;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  /** Copia del nombre por si el ejercicio se archiva o renombra. */
  name: string;
  notes: string;
  restSec: number | null;
  sets: WorkoutSet[];
}

export type WorkoutStatus = 'active' | 'completed';

export interface Workout {
  id: string;
  name: string;
  status: WorkoutStatus;
  startedAt: number;
  endedAt: number | null;
  /** Momento en que se pausó, o null si está corriendo. */
  pausedAt: number | null;
  /** Milisegundos acumulados en pausa. */
  pausedMs: number;
  routineId: string | null;
  routineName: string | null;
  notes: string;
  exercises: WorkoutExercise[];
  /** Derivado: ids de ejercicios (índice multiEntry). */
  exerciseIds: string[];
  createdAt: number;
  updatedAt: number;
}

export const ROUTINE_CATEGORIES = ['upper', 'legs', 'push', 'pull', 'fullbody', 'custom'] as const;
export type RoutineCategory = (typeof ROUTINE_CATEGORIES)[number];

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  restSec: number | null;
  notes: string;
}

export interface Routine {
  id: string;
  name: string;
  description: string;
  category: RoutineCategory;
  favorite: 0 | 1;
  order: number;
  notes: string;
  exercises: RoutineExercise[];
  lastUsedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export type Theme = 'dark' | 'light' | 'system';
export type WeightUnit = 'kg' | 'lb';
export type DateFormatPref = 'short' | 'long';

export interface Settings {
  onboarded: boolean;
  userName: string;
  unit: WeightUnit;
  theme: Theme;
  dateFormat: DateFormatPref;
  defaultRestSec: number;
  restPresets: number[];
  autoStartRest: boolean;
  timerSound: boolean;
  timerVibrate: boolean;
  keepAwake: boolean;
  simpleMode: boolean;
  prefillFromLast: boolean;
  showRpe: boolean;
  showRir: boolean;
  weightStep: number;
  backupReminderDays: number;
  backupReminderWorkouts: number;
}

export interface BackupMeta {
  lastBackupAt: number | null;
}

/** Estado del temporizador de descanso: se guarda la hora de fin, no un contador. */
export interface RestTimerState {
  /** ms epoch en que termina; null si está pausado o parado. */
  endsAt: number | null;
  /** Duración total del descanso actual (s). */
  durationSec: number;
  /** Restante congelado al pausar (ms). */
  pausedRemainingMs: number | null;
  /** Contexto: serie que lo inició. */
  workoutId: string | null;
  setId: string | null;
  startedAt: number | null;
  /** Ya se avisó del final (sonido). */
  notified: boolean;
}

export interface KvRow<T = unknown> {
  key: string;
  value: T;
}
