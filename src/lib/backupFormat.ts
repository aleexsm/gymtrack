/**
 * Formato de copia de seguridad de GYMTRACK y su validación (funciones puras).
 *
 * formatVersion 1:
 * {
 *   app: "GYMTRACK", formatVersion: 1, appVersion, dbVersion, exportedAt,
 *   data: { exercises[], routines[], workouts[], settings }
 * }
 * Las versiones futuras deben poder leer copias antiguas: añadir migraciones en `upgradeBackup`.
 */
import {
  EQUIPMENT,
  LOAD_TYPES,
  MUSCLES,
  ROUTINE_CATEGORIES,
  SET_TYPES,
  type Exercise,
  type Routine,
  type RoutineExercise,
  type Settings,
  type Workout,
  type WorkoutExercise,
  type WorkoutSet,
} from '../types/models';

export const BACKUP_APP = 'GYMTRACK';
export const BACKUP_FORMAT_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  formatVersion: number;
  appVersion: string;
  dbVersion: number;
  exportedAt: number;
  data: {
    exercises: Exercise[];
    routines: Routine[];
    workouts: Workout[];
    settings: Partial<Settings> | null;
  };
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  backup: BackupFile | null;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numOrNull = (v: unknown): number | null => (isNum(v) ? v : null);
const str = (v: unknown, d = ''): string => (isStr(v) ? v : d);
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter(isStr) : []);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (isStr(v) && (list as readonly string[]).includes(v) ? (v as T) : d);

function parseSet(v: unknown): WorkoutSet | null {
  if (!isObj(v) || !isStr(v.id)) return null;
  const s: WorkoutSet = {
    id: v.id,
    type: oneOf(v.type, SET_TYPES, 'normal'),
    weight: numOrNull(v.weight),
    reps: numOrNull(v.reps),
    durationSec: numOrNull(v.durationSec),
    rpe: numOrNull(v.rpe),
    rir: numOrNull(v.rir),
    notes: str(v.notes),
    completed: v.completed === true,
    completedAt: numOrNull(v.completedAt),
  };
  if (isStr(v.target)) s.target = v.target;
  if (isNum(v.restSec)) s.restSec = v.restSec;
  return s;
}

function parseWorkoutExercise(v: unknown): WorkoutExercise | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.exerciseId) || !Array.isArray(v.sets)) return null;
  const sets = v.sets.map(parseSet);
  if (sets.some((s) => s === null)) return null;
  return { id: v.id, exerciseId: v.exerciseId, name: str(v.name, 'Ejercicio'), notes: str(v.notes), restSec: numOrNull(v.restSec), sets: sets as WorkoutSet[] };
}

export function parseWorkout(v: unknown): Workout | null {
  if (!isObj(v) || !isStr(v.id) || !isNum(v.startedAt) || !Array.isArray(v.exercises)) return null;
  const exercises = v.exercises.map(parseWorkoutExercise);
  if (exercises.some((e) => e === null)) return null;
  const ex = exercises as WorkoutExercise[];
  const status = v.status === 'active' ? 'active' : 'completed';
  return {
    id: v.id,
    name: str(v.name, 'Entrenamiento'),
    status,
    startedAt: v.startedAt,
    endedAt: status === 'completed' ? (numOrNull(v.endedAt) ?? v.startedAt) : null,
    pausedAt: numOrNull(v.pausedAt),
    pausedMs: isNum(v.pausedMs) ? v.pausedMs : 0,
    routineId: isStr(v.routineId) ? v.routineId : null,
    routineName: isStr(v.routineName) ? v.routineName : null,
    notes: str(v.notes),
    exercises: ex,
    exerciseIds: Array.from(new Set(ex.map((e) => e.exerciseId))),
    createdAt: isNum(v.createdAt) ? v.createdAt : v.startedAt,
    updatedAt: isNum(v.updatedAt) ? v.updatedAt : v.startedAt,
  };
}

export function parseExercise(v: unknown): Exercise | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.name) || !v.name.trim()) return null;
  const now = Date.now();
  const loadType = oneOf(v.loadType, LOAD_TYPES, 'total');
  return {
    id: v.id,
    name: v.name,
    primaryMuscle: oneOf(v.primaryMuscle, MUSCLES, 'fullbody'),
    secondaryMuscles: strArr(v.secondaryMuscles).filter((m): m is Exercise['primaryMuscle'] => (MUSCLES as readonly string[]).includes(m)),
    equipment: oneOf(v.equipment, EQUIPMENT, 'other'),
    loadType,
    implements: v.implements === 1 || v.implements === 2 ? v.implements : loadType === 'per_implement' ? 2 : 1,
    trackType: v.trackType === 'time' ? 'time' : 'reps',
    description: str(v.description),
    instructions: strArr(v.instructions),
    variants: strArr(v.variants),
    notes: str(v.notes),
    favorite: v.favorite === 1 || v.favorite === true ? 1 : 0,
    isCustom: v.isCustom === true,
    archived: v.archived === true,
    lastUsedAt: numOrNull(v.lastUsedAt),
    createdAt: isNum(v.createdAt) ? v.createdAt : now,
    updatedAt: isNum(v.updatedAt) ? v.updatedAt : now,
  };
}

function parseRoutineExercise(v: unknown): RoutineExercise | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.exerciseId)) return null;
  return {
    id: v.id,
    exerciseId: v.exerciseId,
    targetSets: isNum(v.targetSets) ? Math.max(1, Math.min(20, Math.round(v.targetSets))) : 3,
    targetReps: str(v.targetReps),
    restSec: numOrNull(v.restSec),
    notes: str(v.notes),
  };
}

export function parseRoutine(v: unknown): Routine | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.name) || !Array.isArray(v.exercises)) return null;
  const exercises = v.exercises.map(parseRoutineExercise);
  if (exercises.some((e) => e === null)) return null;
  const now = Date.now();
  return {
    id: v.id,
    name: v.name,
    description: str(v.description),
    category: oneOf(v.category, ROUTINE_CATEGORIES, 'custom'),
    favorite: v.favorite === 1 || v.favorite === true ? 1 : 0,
    order: isNum(v.order) ? v.order : 0,
    notes: str(v.notes),
    exercises: exercises as RoutineExercise[],
    lastUsedAt: numOrNull(v.lastUsedAt),
    createdAt: isNum(v.createdAt) ? v.createdAt : now,
    updatedAt: isNum(v.updatedAt) ? v.updatedAt : now,
  };
}

/** Punto de extensión: convierte copias de formatos antiguos al actual. */
function upgradeBackup(raw: Obj): Obj {
  // formatVersion 1 es el actual; futuras migraciones irán aquí.
  return raw;
}

/** Valida y normaliza el contenido de un archivo de copia. Nunca lanza. */
export function validateBackup(input: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fail = (msg: string): ValidationResult => ({ ok: false, errors: [msg], warnings, backup: null });

  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return fail('El archivo no es un JSON válido.');
    }
  }
  if (!isObj(raw)) return fail('El archivo no tiene el formato de una copia de GYMTRACK.');
  if (raw.app !== BACKUP_APP) return fail('Este archivo no es una copia de seguridad de GYMTRACK.');
  if (!isNum(raw.formatVersion)) return fail('La copia no indica su versión de formato.');
  if (raw.formatVersion > BACKUP_FORMAT_VERSION)
    return fail(`La copia procede de una versión más reciente de GYMTRACK (formato ${raw.formatVersion}). Actualiza la aplicación antes de importarla.`);
  raw = upgradeBackup(raw);
  const r = raw as Obj;
  if (!isObj(r.data)) return fail('La copia no contiene datos.');
  const data = r.data;

  const section = <T>(key: string, parser: (v: unknown) => T | null, label: string): T[] => {
    const list = data[key];
    if (list === undefined) {
      warnings.push(`La copia no incluye ${label}.`);
      return [];
    }
    if (!Array.isArray(list)) {
      errors.push(`La sección de ${label} está dañada.`);
      return [];
    }
    const out: T[] = [];
    let bad = 0;
    const seen = new Set<string>();
    for (const item of list) {
      const p = parser(item);
      if (!p) {
        bad++;
        continue;
      }
      const id = (p as unknown as { id: string }).id;
      if (seen.has(id)) {
        bad++;
        continue;
      }
      seen.add(id);
      out.push(p);
    }
    if (bad) errors.push(`${bad} registro(s) de ${label} no son válidos o están duplicados.`);
    return out;
  };

  const exercises = section('exercises', parseExercise, 'ejercicios');
  const routines = section('routines', parseRoutine, 'rutinas');
  const workouts = section('workouts', parseWorkout, 'entrenamientos');
  const settings = isObj(data.settings) ? (data.settings as Partial<Settings>) : null;

  const exIds = new Set(exercises.map((e) => e.id));
  const missingRefs = new Set<string>();
  for (const w of workouts) for (const we of w.exercises) if (!exIds.has(we.exerciseId)) missingRefs.add(we.exerciseId);
  for (const rt of routines) for (const re of rt.exercises) if (!exIds.has(re.exerciseId)) missingRefs.add(re.exerciseId);
  if (missingRefs.size) warnings.push(`${missingRefs.size} ejercicio(s) referenciados no están en la copia; se usarán los del catálogo si existen.`);
  if (workouts.filter((w) => w.status === 'active').length > 1) errors.push('La copia contiene más de un entrenamiento activo.');

  if (errors.length) return { ok: false, errors, warnings, backup: null };
  return {
    ok: true,
    errors,
    warnings,
    backup: {
      app: BACKUP_APP,
      formatVersion: BACKUP_FORMAT_VERSION,
      appVersion: str(r.appVersion, 'desconocida'),
      dbVersion: isNum(r.dbVersion) ? r.dbVersion : 0,
      exportedAt: isNum(r.exportedAt) ? r.exportedAt : 0,
      data: { exercises, routines, workouts, settings },
    },
  };
}
