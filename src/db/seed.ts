import { EXERCISE_CATALOG, type CatalogExercise } from '../data/exercises';
import type { Exercise } from '../types/models';
import type { GymDB } from './database';

export function catalogToExercise(c: CatalogExercise, now: number): Exercise {
  return {
    ...c,
    notes: '',
    favorite: 0,
    isCustom: false,
    archived: false,
    lastUsedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Inserta los ejercicios del catálogo que falten (idempotente). Nunca
 * sobrescribe ejercicios existentes, para conservar favoritos, notas y cambios.
 */
export async function ensureCatalog(database: GymDB): Promise<number> {
  const now = Date.now();
  return database.transaction('rw', database.exercises, async () => {
    const existing = new Set((await database.exercises.toCollection().primaryKeys()) as string[]);
    const missing = EXERCISE_CATALOG.filter((c) => !existing.has(c.id)).map((c) => catalogToExercise(c, now));
    if (missing.length) await database.exercises.bulkAdd(missing);
    return missing.length;
  });
}
