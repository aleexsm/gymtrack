import { db } from '../db/database';
import type { BackupMeta, RestTimerState, Settings } from '../types/models';

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  userName: '',
  unit: 'kg',
  theme: 'dark',
  dateFormat: 'long',
  defaultRestSec: 90,
  restPresets: [30, 45, 60, 90, 120, 150, 180],
  autoStartRest: true,
  timerSound: true,
  timerVibrate: true,
  keepAwake: true,
  simpleMode: false,
  prefillFromLast: true,
  showRpe: false,
  showRir: false,
  weightStep: 2.5,
  backupReminderDays: 14,
  backupReminderWorkouts: 8,
};

export const DEFAULT_TIMER: RestTimerState = {
  endsAt: null,
  durationSec: 90,
  pausedRemainingMs: null,
  workoutId: null,
  setId: null,
  startedAt: null,
  notified: true,
};

export const KV = {
  settings: 'settings',
  timer: 'restTimer',
  backup: 'backupMeta',
} as const;

export async function getSettings(): Promise<Settings> {
  const row = await db.kv.get(KV.settings);
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) };
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  return db.transaction('rw', db.kv, async () => {
    const next = { ...(await getSettings()), ...patch };
    await db.kv.put({ key: KV.settings, value: next });
    return next;
  });
}

export async function getTimer(): Promise<RestTimerState> {
  const row = await db.kv.get(KV.timer);
  return { ...DEFAULT_TIMER, ...((row?.value as Partial<RestTimerState>) ?? {}) };
}

export async function saveTimer(state: RestTimerState): Promise<void> {
  await db.kv.put({ key: KV.timer, value: state });
}

export async function getBackupMeta(): Promise<BackupMeta> {
  const row = await db.kv.get(KV.backup);
  return { lastBackupAt: null, ...((row?.value as Partial<BackupMeta>) ?? {}) };
}

export async function markBackupDone(at = Date.now()): Promise<void> {
  await db.kv.put({ key: KV.backup, value: { lastBackupAt: at } satisfies BackupMeta });
}
