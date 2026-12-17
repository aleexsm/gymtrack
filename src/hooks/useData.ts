import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../db/database';
import type { Exercise, Workout } from '../types/models';

export function useExercises(): Exercise[] | undefined {
  return useLiveQuery(() => db.exercises.toArray(), []);
}

export function useExerciseMap(): Map<string, Exercise> {
  const list = useExercises();
  return useMemo(() => new Map((list ?? []).map((e) => [e.id, e])), [list]);
}

/** Entrenamientos completados, del más reciente al más antiguo. */
export function useCompletedWorkouts(): Workout[] | undefined {
  return useLiveQuery(async () => {
    const list = await db.workouts.orderBy('startedAt').reverse().toArray();
    return list.filter((w) => w.status === 'completed');
  }, []);
}

export function useActiveWorkout(): Workout | null | undefined {
  return useLiveQuery(async () => (await db.workouts.where('status').equals('active').first()) ?? null, []);
}
