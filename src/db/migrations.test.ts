import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { CURRENT_DB_VERSION, GymDB } from './database';

describe('migraciones de la base de datos', () => {
  it('actualiza una BD v1 a la versión actual sin perder datos', async () => {
    const name = `gymtrack-migration-${Date.now()}`;
    const v1 = new Dexie(name);
    v1.version(1).stores({
      exercises: 'id, name, primaryMuscle, equipment, favorite, isCustom',
      routines: 'id, name, category, favorite, order',
      workouts: 'id, status, startedAt, routineId',
      kv: 'key',
    });
    await v1.open();
    await v1.table('workouts').add({
      id: 'w1', name: 'Antiguo', status: 'completed', startedAt: 1, endedAt: 2, routineId: null, routineName: null, notes: '',
      exercises: [{ id: 'we1', exerciseId: 'ex-bench-press', name: 'Press', notes: '', restSec: null, sets: [] }],
      createdAt: 1, updatedAt: 1,
    });
    await v1.table('routines').add({ id: 'r1', name: 'R', description: '', category: 'custom', favorite: 0, order: 0, notes: '', exercises: [], createdAt: 1, updatedAt: 1 });
    v1.close();

    const db = new GymDB(name);
    await db.open();
    expect(db.verno).toBe(CURRENT_DB_VERSION);
    const w = await db.workouts.get('w1');
    expect(w?.exerciseIds).toEqual(['ex-bench-press']);
    expect(w?.pausedMs).toBe(0);
    expect(await db.workouts.where('exerciseIds').equals('ex-bench-press').count()).toBe(1);
    expect((await db.routines.get('r1'))?.lastUsedAt).toBeNull();
    db.close();
    await Dexie.delete(name);
  });
});
