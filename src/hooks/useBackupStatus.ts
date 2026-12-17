import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { KV } from '../services/settings';
import type { BackupMeta } from '../types/models';
import { useSettings } from './useSettings';

export interface BackupStatus {
  loaded: boolean;
  lastBackupAt: number | null;
  /** Entrenamientos completados desde la última copia (o en total si no hay copia). */
  sinceCount: number;
  totalWorkouts: number;
  due: boolean;
}

export function useBackupStatus(): BackupStatus {
  const s = useSettings();
  const data = useLiveQuery(async () => {
    const meta = ((await db.kv.get(KV.backup))?.value as BackupMeta | undefined) ?? { lastBackupAt: null };
    const done = await db.workouts.where('status').equals('completed').toArray();
    const since = meta.lastBackupAt ? done.filter((w) => (w.endedAt ?? w.startedAt) > meta.lastBackupAt!).length : done.length;
    return { lastBackupAt: meta.lastBackupAt, sinceCount: since, total: done.length };
  }, []);
  if (!data) return { loaded: false, lastBackupAt: null, sinceCount: 0, totalWorkouts: 0, due: false };
  const daysSince = data.lastBackupAt ? (Date.now() - data.lastBackupAt) / 86_400_000 : Infinity;
  const due =
    data.total > 0 &&
    data.sinceCount > 0 &&
    (data.lastBackupAt === null || (s.backupReminderDays > 0 && daysSince >= s.backupReminderDays) || (s.backupReminderWorkouts > 0 && data.sinceCount >= s.backupReminderWorkouts));
  return { loaded: true, lastBackupAt: data.lastBackupAt, sinceCount: data.sinceCount, totalWorkouts: data.total, due };
}
