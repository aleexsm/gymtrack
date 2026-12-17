import { describe, expect, it } from 'vitest';
import { EXERCISE_CATALOG } from '../data/exercises';
import { catalogToExercise } from '../db/seed';
import type { Workout, WorkoutSet } from '../types/models';
import { dailyActivity, exerciseRecords, generalStats, muscleStats, setVolumeKg, summarizeWorkout, weekSummary } from './stats';

const exMap = new Map(EXERCISE_CATALOG.map((c) => [c.id, catalogToExercise(c, 0)]));
let n = 0;
const set = (p: Partial<WorkoutSet>): WorkoutSet => ({
  id: `s${n++}`, type: 'normal', weight: null, reps: null, durationSec: null, rpe: null, rir: null, notes: '', completed: true, completedAt: 0, ...p,
});
const workout = (startedAt: number, items: [string, WorkoutSet[]][], status: Workout['status'] = 'completed'): Workout => ({
  id: `w${n++}`, name: 'W', status, startedAt, endedAt: startedAt + 3_600_000, pausedAt: null, pausedMs: 0, routineId: null, routineName: null, notes: '',
  exercises: items.map(([exerciseId, sets], i) => ({ id: `we${i}`, exerciseId, name: exerciseId, notes: '', restSec: null, sets })),
  exerciseIds: items.map(([id]) => id), createdAt: startedAt, updatedAt: startedAt,
});

describe('volumen', () => {
  it('peso total: peso × reps', () => {
    expect(setVolumeKg(set({ weight: 100, reps: 5 }), exMap.get('ex-bench-press'))).toBe(500);
  });
  it('mancuernas: multiplica por implementos', () => {
    expect(setVolumeKg(set({ weight: 20, reps: 10 }), exMap.get('ex-db-bench-press'))).toBe(400);
    expect(setVolumeKg(set({ weight: 30, reps: 10 }), exMap.get('ex-one-arm-db-row'))).toBe(300);
  });
  it('excluye calentamiento, pendientes, asistidos y peso corporal', () => {
    expect(setVolumeKg(set({ weight: 60, reps: 10, type: 'warmup' }), exMap.get('ex-bench-press'))).toBe(0);
    expect(setVolumeKg(set({ weight: 60, reps: 10, completed: false }), exMap.get('ex-bench-press'))).toBe(0);
    expect(setVolumeKg(set({ weight: 30, reps: 8 }), exMap.get('ex-assisted-pull-up'))).toBe(0);
    expect(setVolumeKg(set({ reps: 20 }), exMap.get('ex-push-up'))).toBe(0);
    expect(setVolumeKg(set({ durationSec: 60 }), exMap.get('ex-plank'))).toBe(0);
  });
  it('lastre: solo el peso añadido', () => {
    expect(setVolumeKg(set({ weight: 10, reps: 8 }), exMap.get('ex-pull-up'))).toBe(80);
  });
});

describe('resúmenes', () => {
  const day = new Date(2026, 11, 14, 18).getTime(); // lunes
  const ws = [
    workout(day, [['ex-bench-press', [set({ type: 'warmup', weight: 20, reps: 12 }), set({ weight: 60, reps: 8 }), set({ weight: 60, reps: 8, completed: false })]]]),
    workout(day + 2 * 86_400_000, [['ex-back-squat', [set({ weight: 80, reps: 5 }), set({ weight: 80, reps: 5 })]]]),
    workout(day - 7 * 86_400_000, [['ex-back-squat', [set({ weight: 70, reps: 5 })]]]),
    workout(day, [['ex-back-squat', [set({ weight: 999, reps: 1 })]]], 'active'),
  ];

  it('cuenta series de trabajo, calentamiento y volumen', () => {
    const s = summarizeWorkout(ws[0], exMap);
    expect(s).toMatchObject({ completedSets: 2, workingSets: 1, warmupSets: 1, totalSets: 3, reps: 8, volumeKg: 480, muscles: ['chest'] });
  });
  it('semana actual ignora activos y semanas anteriores', () => {
    const w = weekSummary(ws, exMap, day + 3 * 86_400_000);
    expect(w.workouts).toBe(2);
    expect(w.workingSets).toBe(3);
    expect(w.activeDays).toBe(2);
  });
  it('actividad diaria de 7 días', () => {
    const d = dailyActivity(ws, exMap, 7, day + 3 * 86_400_000);
    expect(d).toHaveLength(7);
    expect(d.map((x) => x.workouts)).toEqual([0, 0, 0, 1, 0, 1, 0]);
  });
  it('generales y por músculo', () => {
    const g = generalStats(ws, exMap, day + 3 * 86_400_000);
    expect(g.totalWorkouts).toBe(3);
    expect(g.volumeKg).toBe(480 + 800 + 350);
    const m = muscleStats(ws, exMap, 0, Infinity);
    expect(m[0]).toEqual({ muscle: 'quads', workingSets: 3, sessions: 2 });
  });
  it('récords por ejercicio', () => {
    const r = exerciseRecords(ws, exMap.get('ex-back-squat')!);
    expect(r.sessions).toBe(2);
    expect(r.bestWeight).toMatchObject({ weight: 80, reps: 5 });
    expect(r.repsAtWeight.map((x) => x.weight)).toEqual([80, 70]);
  });
  it('asistidos: mejor = menos asistencia', () => {
    const a = [workout(day, [['ex-assisted-pull-up', [set({ weight: 30, reps: 8 }), set({ weight: 20, reps: 6 })]]])];
    expect(exerciseRecords(a, exMap.get('ex-assisted-pull-up')!).bestWeight?.weight).toBe(20);
  });
});
