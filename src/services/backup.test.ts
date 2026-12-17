import { describe, expect, it } from 'vitest';
import { db } from '../db/database';
import { validateBackup } from '../lib/backupFormat';
import { workoutsToSetsCsv } from '../lib/csv';
import { buildBackup, mergeBackup, previewImport, restoreBackup } from './backup';
import { toggleExerciseFavorite } from './exercises';
import { createRoutine, newRoutineExercise } from './routines';
import { getSettings, updateSettings } from './settings';
import { finishWorkout, startWorkout, updateSet } from './workouts';

async function seedData() {
  await updateSettings({ unit: 'lb', onboarded: true });
  await toggleExerciseFavorite('ex-bench-press');
  await createRoutine({ name: 'Torso', description: '', category: 'upper', notes: '', exercises: [newRoutineExercise('ex-bench-press')] });
  const w = await startWorkout({ exerciseIds: ['ex-bench-press'] });
  const we = (await db.workouts.get(w.id))!.exercises[0];
  await updateSet(w.id, we.id, we.sets[0].id, { weight: 27.5, reps: 8, completed: true, notes: 'buena; "fácil"' });
  return finishWorkout(w.id);
}

describe('copias de seguridad', () => {
  it('exporta → valida → restaura con los mismos datos', async () => {
    await seedData();
    const backup = await buildBackup();
    const json = JSON.stringify(backup);
    const v = validateBackup(json);
    expect(v.ok).toBe(true);

    // Borrado simulado del dispositivo
    await Promise.all([db.workouts.clear(), db.routines.clear(), db.exercises.clear(), db.kv.clear()]);
    await restoreBackup(v.backup!);
    expect(await db.workouts.count()).toBe(1);
    expect(await db.routines.count()).toBe(1);
    expect((await db.exercises.get('ex-bench-press'))!.favorite).toBe(1);
    expect((await getSettings()).unit).toBe('lb');
    const w = (await db.workouts.toArray())[0];
    expect(w.exercises[0].sets[0]).toMatchObject({ weight: 27.5, reps: 8, completed: true });
  });

  it('combinar no duplica registros', async () => {
    await seedData();
    const v = validateBackup(JSON.stringify(await buildBackup()));
    const preview = await previewImport(v.backup!);
    expect(preview.newRecords).toEqual({ exercises: 0, routines: 0, workouts: 0 });
    const res = await mergeBackup(v.backup!);
    expect(res.added).toEqual({ exercises: 0, routines: 0, workouts: 0 });
    expect(await db.workouts.count()).toBe(1);
  });

  it('combinar añade los registros nuevos', async () => {
    const v = validateBackup(JSON.stringify(await (async () => { await seedData(); return buildBackup(); })()));
    await db.workouts.clear();
    const res = await mergeBackup(v.backup!);
    expect(res.added.workouts).toBe(1);
  });

  it('rechaza archivos inválidos con mensajes claros', () => {
    expect(validateBackup('no es json').errors[0]).toMatch(/JSON/);
    expect(validateBackup({ app: 'OTRA' }).errors[0]).toMatch(/GYMTRACK/);
    expect(validateBackup({ app: 'GYMTRACK', formatVersion: 99, data: {} }).errors[0]).toMatch(/más reciente/);
    const bad = validateBackup({ app: 'GYMTRACK', formatVersion: 1, data: { exercises: [], routines: [], workouts: [{ id: 'x' }] } });
    expect(bad.ok).toBe(false);
  });

  it('la restauración es atómica: un fallo no deja datos a medias', async () => {
    await seedData();
    const v = validateBackup(JSON.stringify(await buildBackup()));
    const broken = structuredClone(v.backup!);
    // Dos rutinas con el mismo id → bulkPut no falla, así que forzamos un error real:
    (broken.data.workouts as unknown[]).push({ id: undefined });
    await expect(restoreBackup(broken)).rejects.toBeTruthy();
    expect(await db.workouts.count()).toBe(1);
    expect(await db.routines.count()).toBe(1);
  });

  it('CSV con separador ; y coma decimal', async () => {
    await seedData();
    const ex = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
    const csv = workoutsToSetsCsv(await db.workouts.toArray(), ex);
    const lines = csv.split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('Press de banca');
    expect(lines[1]).toContain(';27,5;8;');
    expect(lines[1]).toContain('"buena; ""fácil"""');
  });
});
