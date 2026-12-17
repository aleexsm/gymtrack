import Dexie, { type EntityTable } from 'dexie';
import type { Exercise, KvRow, Routine, Workout } from '../types/models';

export const DB_NAME = 'gymtrack';

/**
 * Base de datos local (IndexedDB) de GYMTRACK.
 *
 * Historial de versiones del esquema (NUNCA modificar una versión publicada;
 * añadir siempre una nueva con su `upgrade`):
 *  - v1: tablas exercises, routines, workouts, kv.
 *  - v2: índice multiEntry `*exerciseIds` en workouts (filtro por ejercicio) y
 *        `lastUsedAt` en routines. El upgrade calcula los campos derivados.
 */
export class GymDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  routines!: EntityTable<Routine, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  kv!: EntityTable<KvRow, 'key'>;

  constructor(name = DB_NAME) {
    super(name);
    applySchema(this);
  }
}

export function applySchema(db: Dexie): void {
  db.version(1).stores({
    exercises: 'id, name, primaryMuscle, equipment, favorite, isCustom',
    routines: 'id, name, category, favorite, order',
    workouts: 'id, status, startedAt, routineId',
    kv: 'key',
  });

  db.version(2)
    .stores({
      exercises: 'id, name, primaryMuscle, equipment, favorite, isCustom, lastUsedAt',
      routines: 'id, name, category, favorite, order, lastUsedAt',
      workouts: 'id, status, startedAt, routineId, *exerciseIds',
      kv: 'key',
    })
    .upgrade(async (tx) => {
      await tx
        .table('workouts')
        .toCollection()
        .modify((w: Partial<Workout> & { exercises?: Workout['exercises'] }) => {
          const exercises = w.exercises ?? [];
          w.exerciseIds = Array.from(new Set(exercises.map((e) => e.exerciseId)));
          w.pausedMs ??= 0;
          w.pausedAt ??= null;
        });
      await tx
        .table('routines')
        .toCollection()
        .modify((r: Partial<Routine>) => {
          r.lastUsedAt ??= null;
        });
    });
}

export const CURRENT_DB_VERSION = 2;

export const db = new GymDB();
