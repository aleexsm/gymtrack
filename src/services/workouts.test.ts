import { describe, expect, it } from 'vitest';
import { db } from '../db/database';
import { summarizeWorkout, workoutDurationMs } from '../lib/stats';
import {
  ActiveWorkoutExistsError,
  addExercisesToWorkout,
  addSet,
  completeAllSets,
  deleteWorkout,
  discardWorkout,
  duplicateSet,
  finishWorkout,
  getActiveWorkout,
  moveExercise,
  moveSet,
  pauseWorkout,
  removeExercise,
  removeSet,
  renameWorkout,
  resumeWorkout,
  saveWorkoutAsRoutine,
  startWorkout,
  toggleSetCompleted,
  updateSet,
} from './workouts';
import { createRoutine, newRoutineExercise } from './routines';
import { updateSettings } from './settings';

const exMap = async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e]));

describe('entrenamientos', () => {
  it('crea un entrenamiento vacío y solo permite uno activo', async () => {
    const w = await startWorkout({ name: 'Torso' });
    expect(w.status).toBe('active');
    expect((await getActiveWorkout())?.id).toBe(w.id);
    await expect(startWorkout()).rejects.toBeInstanceOf(ActiveWorkoutExistsError);
  });

  it('registra series, las completa y autoguarda cada operación', async () => {
    const w = await startWorkout();
    await addExercisesToWorkout(w.id, ['ex-bench-press']);
    let cur = (await db.workouts.get(w.id))!;
    const we = cur.exercises[0];
    expect(we.sets).toHaveLength(1);
    await updateSet(w.id, we.id, we.sets[0].id, { weight: 20, reps: 12 });
    await addSet(w.id, we.id); // reutiliza datos de la anterior
    cur = (await db.workouts.get(w.id))!;
    expect(cur.exercises[0].sets[1]).toMatchObject({ weight: 20, reps: 12, completed: false });
    const r = await toggleSetCompleted(w.id, we.id, we.sets[0].id);
    expect(r.completed).toBe(true);
    cur = (await db.workouts.get(w.id))!;
    expect(cur.exercises[0].sets[0].completedAt).not.toBeNull();
    expect(cur.exerciseIds).toEqual(['ex-bench-press']);
  });

  it('duplica, reordena, elimina series y marca todas', async () => {
    const w = await startWorkout({ exerciseIds: ['ex-bench-press', 'ex-back-squat'] });
    let cur = (await db.workouts.get(w.id))!;
    const we = cur.exercises[0];
    await updateSet(w.id, we.id, we.sets[0].id, { weight: 25, reps: 10 });
    await duplicateSet(w.id, we.id, we.sets[0].id);
    cur = (await db.workouts.get(w.id))!;
    const [s1, s2] = cur.exercises[0].sets;
    expect(s2).toMatchObject({ weight: 25, reps: 10 });
    await updateSet(w.id, we.id, s2.id, { weight: 27.5 });
    await moveSet(w.id, we.id, s2.id, -1);
    cur = (await db.workouts.get(w.id))!;
    expect(cur.exercises[0].sets[0].weight).toBe(27.5);
    await completeAllSets(w.id, we.id);
    cur = (await db.workouts.get(w.id))!;
    expect(cur.exercises[0].sets.every((s) => s.completed)).toBe(true);
    await removeSet(w.id, we.id, s1.id);
    cur = (await db.workouts.get(w.id))!;
    expect(cur.exercises[0].sets).toHaveLength(1);
    await moveExercise(w.id, cur.exercises[1].id, -1);
    cur = (await db.workouts.get(w.id))!;
    expect(cur.exercises[0].exerciseId).toBe('ex-back-squat');
    await removeExercise(w.id, cur.exercises[0].id);
    cur = (await db.workouts.get(w.id))!;
    expect(cur.exerciseIds).toEqual(['ex-bench-press']);
    await renameWorkout(w.id, '  Pecho pesado ');
    expect((await db.workouts.get(w.id))!.name).toBe('Pecho pesado');
  });

  it('pausa y reanuda descontando el tiempo en pausa', async () => {
    const t0 = 1_700_000_000_000;
    const w = await startWorkout({ now: t0 });
    await pauseWorkout(w.id, t0 + 10 * 60_000);
    await resumeWorkout(w.id, t0 + 15 * 60_000);
    const done = await finishWorkout(w.id, { now: t0 + 60 * 60_000 });
    expect(done.pausedMs).toBe(5 * 60_000);
    expect(workoutDurationMs(done)).toBe(55 * 60_000);
  });

  it('recupera la sesión activa tras "cerrar" la app (reabrir la BD)', async () => {
    const w = await startWorkout({ exerciseIds: ['ex-lat-pulldown'] });
    const we = (await db.workouts.get(w.id))!.exercises[0];
    await updateSet(w.id, we.id, we.sets[0].id, { weight: 50, reps: 10, completed: true });
    db.close();
    await db.open();
    const again = await getActiveWorkout();
    expect(again?.id).toBe(w.id);
    expect(again?.exercises[0].sets[0]).toMatchObject({ weight: 50, reps: 10, completed: true });
  });

  it('finaliza descartando series pendientes y actualiza lastUsedAt', async () => {
    const w = await startWorkout({ exerciseIds: ['ex-bench-press', 'ex-plank'] });
    const cur = (await db.workouts.get(w.id))!;
    await updateSet(w.id, cur.exercises[0].id, cur.exercises[0].sets[0].id, { weight: 60, reps: 8, completed: true });
    const done = await finishWorkout(w.id, { discardIncomplete: true });
    expect(done.status).toBe('completed');
    expect(done.exercises).toHaveLength(1);
    expect((await db.exercises.get('ex-bench-press'))!.lastUsedAt).not.toBeNull();
    expect(await getActiveWorkout()).toBeUndefined();
  });

  it('precarga pesos de la última sesión', async () => {
    await updateSettings({ prefillFromLast: true });
    const w1 = await startWorkout({ exerciseIds: ['ex-bench-press'] });
    const we = (await db.workouts.get(w1.id))!.exercises[0];
    await updateSet(w1.id, we.id, we.sets[0].id, { weight: 25, reps: 10, completed: true });
    await addSet(w1.id, we.id);
    const s2 = (await db.workouts.get(w1.id))!.exercises[0].sets[1];
    await updateSet(w1.id, we.id, s2.id, { weight: 27.5, reps: 8, completed: true });
    await finishWorkout(w1.id);
    const w2 = await startWorkout({ exerciseIds: ['ex-bench-press'] });
    const sets = (await db.workouts.get(w2.id))!.exercises[0].sets;
    expect(sets.map((s) => [s.weight, s.reps, s.completed])).toEqual([
      [25, 10, false],
      [27.5, 8, false],
    ]);
  });

  it('crea desde rutina sin modificar la rutina y repite sesiones', async () => {
    const r = await createRoutine({
      name: 'Pierna',
      description: '',
      category: 'legs',
      notes: '',
      exercises: [{ ...newRoutineExercise('ex-back-squat'), targetSets: 4, targetReps: '6-8' }],
    });
    const w = await startWorkout({ routineId: r.id });
    expect(w.name).toBe('Pierna');
    expect(w.exercises[0].sets).toHaveLength(4);
    expect(w.exercises[0].sets[0].target).toBe('6-8');
    await addExercisesToWorkout(w.id, ['ex-leg-press']);
    expect((await db.routines.get(r.id))!.exercises).toHaveLength(1);
    await completeAllSets(w.id, w.exercises[0].id);
    await finishWorkout(w.id);
    const rep = await startWorkout({ fromWorkoutId: w.id });
    expect(rep.exercises.map((e) => e.exerciseId)).toEqual(['ex-back-squat', 'ex-leg-press']);
    await discardWorkout(rep.id);
    const saved = await saveWorkoutAsRoutine(w.id, 'Pierna v2');
    expect(saved.exercises).toHaveLength(2);
    expect(saved.exercises[0].targetSets).toBe(4);
  });

  it('elimina sesiones y las estadísticas dejan de contarlas', async () => {
    const w = await startWorkout({ exerciseIds: ['ex-bench-press'] });
    const we = (await db.workouts.get(w.id))!.exercises[0];
    await updateSet(w.id, we.id, we.sets[0].id, { weight: 100, reps: 5, completed: true });
    const done = await finishWorkout(w.id);
    expect(summarizeWorkout(done, await exMap()).volumeKg).toBe(500);
    await deleteWorkout(w.id);
    expect(await db.workouts.count()).toBe(0);
  });
});
