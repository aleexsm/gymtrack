import { db } from '../db/database';
import { uid } from '../lib/id';
import type { Exercise } from '../types/models';

export type ExerciseDraft = Pick<
  Exercise,
  'name' | 'primaryMuscle' | 'secondaryMuscles' | 'equipment' | 'loadType' | 'implements' | 'trackType' | 'description' | 'instructions' | 'variants' | 'notes'
>;

export function validateExercise(d: ExerciseDraft): string[] {
  const errors: string[] = [];
  if (!d.name.trim()) errors.push('El ejercicio necesita un nombre.');
  if (d.name.trim().length > 80) errors.push('El nombre no puede superar 80 caracteres.');
  return errors;
}

export async function createExercise(d: ExerciseDraft): Promise<Exercise> {
  const errors = validateExercise(d);
  if (errors.length) throw new Error(errors[0]);
  const name = d.name.trim();
  const dup = await db.exercises.filter((e) => !e.archived && e.name.toLowerCase() === name.toLowerCase()).first();
  if (dup) throw new Error('Ya existe un ejercicio con ese nombre.');
  const now = Date.now();
  const ex: Exercise = {
    ...d,
    name,
    secondaryMuscles: d.secondaryMuscles.filter((m) => m !== d.primaryMuscle),
    id: uid('cx'),
    favorite: 0,
    isCustom: true,
    archived: false,
    lastUsedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.exercises.add(ex);
  return ex;
}

export async function updateExercise(id: string, patch: Partial<ExerciseDraft>): Promise<void> {
  if (patch.name !== undefined && !patch.name.trim()) throw new Error('El ejercicio necesita un nombre.');
  const n = await db.exercises.update(id, { ...patch, ...(patch.name ? { name: patch.name.trim() } : {}), updatedAt: Date.now() });
  if (!n) throw new Error('El ejercicio ya no existe.');
}

export async function toggleExerciseFavorite(id: string): Promise<void> {
  const e = await db.exercises.get(id);
  if (e) await db.exercises.update(id, { favorite: e.favorite ? 0 : 1, updatedAt: Date.now() });
}

export async function isExerciseUsed(id: string): Promise<boolean> {
  const inWorkouts = await db.workouts.where('exerciseIds').equals(id).count();
  if (inWorkouts) return true;
  const routines = await db.routines.filter((r) => r.exercises.some((e) => e.exerciseId === id)).count();
  return routines > 0;
}

/**
 * Elimina un ejercicio personalizado. Si ya se usa en entrenamientos o rutinas,
 * se archiva para no romper el historial.
 */
export async function removeExercise(id: string): Promise<'deleted' | 'archived'> {
  return db.transaction('rw', db.exercises, db.workouts, db.routines, async () => {
    const e = await db.exercises.get(id);
    if (!e) return 'deleted';
    if (!e.isCustom || (await isExerciseUsed(id))) {
      await db.exercises.update(id, { archived: true, favorite: 0, updatedAt: Date.now() });
      return 'archived';
    }
    await db.exercises.delete(id);
    return 'deleted';
  });
}

export async function restoreExercise(id: string): Promise<void> {
  await db.exercises.update(id, { archived: false, updatedAt: Date.now() });
}

/** Normaliza texto para búsquedas sin acentos ni mayúsculas. */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
