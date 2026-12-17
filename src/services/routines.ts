import { db } from '../db/database';
import { uid } from '../lib/id';
import type { Routine, RoutineExercise } from '../types/models';

export type RoutineDraft = Pick<Routine, 'name' | 'description' | 'category' | 'notes' | 'exercises'>;

export function validateRoutine(d: RoutineDraft): string[] {
  const errors: string[] = [];
  if (!d.name.trim()) errors.push('La rutina necesita un nombre.');
  if (d.name.trim().length > 80) errors.push('El nombre no puede superar 80 caracteres.');
  if (!d.exercises.length) errors.push('Añade al menos un ejercicio.');
  for (const e of d.exercises) {
    if (!Number.isInteger(e.targetSets) || e.targetSets < 1 || e.targetSets > 20) {
      errors.push('Las series objetivo deben estar entre 1 y 20.');
      break;
    }
  }
  for (const e of d.exercises) {
    if (e.restSec !== null && (e.restSec < 0 || e.restSec > 1800)) {
      errors.push('El descanso debe estar entre 0 y 30 minutos.');
      break;
    }
  }
  return errors;
}

export function newRoutineExercise(exerciseId: string, restSec: number | null = null): RoutineExercise {
  return { id: uid('re'), exerciseId, targetSets: 3, targetReps: '8-12', restSec, notes: '' };
}

export async function createRoutine(d: RoutineDraft): Promise<Routine> {
  const errors = validateRoutine(d);
  if (errors.length) throw new Error(errors[0]);
  const now = Date.now();
  return db.transaction('rw', db.routines, async () => {
    const order = await db.routines.count();
    const r: Routine = {
      id: uid('r'),
      name: d.name.trim(),
      description: d.description.trim(),
      category: d.category,
      notes: d.notes,
      exercises: d.exercises,
      favorite: 0,
      order,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.routines.add(r);
    return r;
  });
}

export async function updateRoutine(id: string, d: RoutineDraft): Promise<void> {
  const errors = validateRoutine(d);
  if (errors.length) throw new Error(errors[0]);
  const n = await db.routines.update(id, {
    name: d.name.trim(),
    description: d.description.trim(),
    category: d.category,
    notes: d.notes,
    exercises: d.exercises,
    updatedAt: Date.now(),
  });
  if (!n) throw new Error('La rutina ya no existe.');
}

export async function duplicateRoutine(id: string): Promise<Routine> {
  const src = await db.routines.get(id);
  if (!src) throw new Error('La rutina no existe.');
  return createRoutine({
    name: `${src.name} (copia)`.slice(0, 80),
    description: src.description,
    category: src.category,
    notes: src.notes,
    exercises: src.exercises.map((e) => ({ ...e, id: uid('re') })),
  });
}

export async function deleteRoutine(id: string): Promise<void> {
  // Los entrenamientos conservan `routineName`, así que el historial no se pierde.
  await db.routines.delete(id);
}

export async function toggleRoutineFavorite(id: string): Promise<void> {
  const r = await db.routines.get(id);
  if (r) await db.routines.update(id, { favorite: r.favorite ? 0 : 1, updatedAt: Date.now() });
}

/** Reordena: mueve una rutina `delta` posiciones dentro de la lista ordenada. */
export async function moveRoutine(id: string, delta: number): Promise<void> {
  await db.transaction('rw', db.routines, async () => {
    const all = await db.routines.orderBy('order').toArray();
    const i = all.findIndex((r) => r.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= all.length) return;
    const [item] = all.splice(i, 1);
    all.splice(j, 0, item);
    await Promise.all(all.map((r, idx) => (r.order === idx ? null : db.routines.update(r.id, { order: idx }))));
  });
}
