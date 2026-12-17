import { CURRENT_DB_VERSION, db } from '../db/database';
import { ensureCatalog } from '../db/seed';
import { BACKUP_APP, BACKUP_FORMAT_VERSION, type BackupFile } from '../lib/backupFormat';
import type { Settings } from '../types/models';
import { DEFAULT_SETTINGS, KV, getSettings } from './settings';

declare const __APP_VERSION__: string;

export async function buildBackup(now = Date.now()): Promise<BackupFile> {
  return db.transaction('r', db.exercises, db.routines, db.workouts, db.kv, async () => ({
    app: BACKUP_APP,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev',
    dbVersion: CURRENT_DB_VERSION,
    exportedAt: now,
    data: {
      exercises: await db.exercises.toArray(),
      routines: await db.routines.toArray(),
      workouts: await db.workouts.toArray(),
      settings: await getSettings(),
    },
  }));
}

export interface ImportPreview {
  exportedAt: number;
  appVersion: string;
  counts: { exercises: number; customExercises: number; routines: number; workouts: number };
  firstWorkoutAt: number | null;
  lastWorkoutAt: number | null;
  /** Para combinar: registros que serían nuevos. */
  newRecords: { exercises: number; routines: number; workouts: number };
  /** Hay un entrenamiento activo en el dispositivo. */
  localActive: boolean;
  backupHasActive: boolean;
}

export async function previewImport(b: BackupFile): Promise<ImportPreview> {
  const [exIds, rIds, wIds, localActive] = await Promise.all([
    db.exercises.toCollection().primaryKeys(),
    db.routines.toCollection().primaryKeys(),
    db.workouts.toCollection().primaryKeys(),
    db.workouts.where('status').equals('active').count(),
  ]);
  const has = (ids: unknown[]) => new Set(ids as string[]);
  const E = has(exIds);
  const R = has(rIds);
  const W = has(wIds);
  const done = b.data.workouts.filter((w) => w.status === 'completed').map((w) => w.startedAt);
  return {
    exportedAt: b.exportedAt,
    appVersion: b.appVersion,
    counts: {
      exercises: b.data.exercises.length,
      customExercises: b.data.exercises.filter((e) => e.isCustom).length,
      routines: b.data.routines.length,
      workouts: b.data.workouts.filter((w) => w.status === 'completed').length,
    },
    firstWorkoutAt: done.length ? Math.min(...done) : null,
    lastWorkoutAt: done.length ? Math.max(...done) : null,
    newRecords: {
      exercises: b.data.exercises.filter((e) => !E.has(e.id)).length,
      routines: b.data.routines.filter((r) => !R.has(r.id)).length,
      workouts: b.data.workouts.filter((w) => !W.has(w.id)).length,
    },
    localActive: localActive > 0,
    backupHasActive: b.data.workouts.some((w) => w.status === 'active'),
  };
}

export interface ImportResult {
  added: { exercises: number; routines: number; workouts: number };
  updated: { exercises: number; routines: number; workouts: number };
  skipped: number;
}

/**
 * Restaura una copia reemplazando TODOS los datos locales. Atómico: si algo
 * falla, la transacción se revierte y los datos locales quedan intactos.
 */
export async function restoreBackup(b: BackupFile): Promise<ImportResult> {
  await db.transaction('rw', db.exercises, db.routines, db.workouts, db.kv, async () => {
    await Promise.all([db.exercises.clear(), db.routines.clear(), db.workouts.clear()]);
    await db.exercises.bulkPut(b.data.exercises);
    await db.routines.bulkPut(b.data.routines);
    await db.workouts.bulkPut(b.data.workouts);
    const settings: Settings = { ...DEFAULT_SETTINGS, ...(b.data.settings ?? {}), onboarded: true };
    await db.kv.put({ key: KV.settings, value: settings });
    await db.kv.delete(KV.timer);
  });
  await ensureCatalog(db);
  return {
    added: { exercises: b.data.exercises.length, routines: b.data.routines.length, workouts: b.data.workouts.length },
    updated: { exercises: 0, routines: 0, workouts: 0 },
    skipped: 0,
  };
}

/**
 * Combina una copia con los datos locales sin duplicar: los registros se
 * identifican por id. Si existe en ambos lados se conserva el más reciente
 * (`updatedAt`). Los ajustes locales no se modifican. Atómico.
 */
export async function mergeBackup(b: BackupFile): Promise<ImportResult> {
  const result: ImportResult = { added: { exercises: 0, routines: 0, workouts: 0 }, updated: { exercises: 0, routines: 0, workouts: 0 }, skipped: 0 };
  await db.transaction('rw', db.exercises, db.routines, db.workouts, async () => {
    for (const e of b.data.exercises) {
      const cur = await db.exercises.get(e.id);
      if (!cur) {
        await db.exercises.add(e);
        result.added.exercises++;
      } else if (e.updatedAt > cur.updatedAt) {
        await db.exercises.put(e);
        result.updated.exercises++;
      }
    }
    for (const r of b.data.routines) {
      const cur = await db.routines.get(r.id);
      if (!cur) {
        await db.routines.add(r);
        result.added.routines++;
      } else if (r.updatedAt > cur.updatedAt) {
        await db.routines.put(r);
        result.updated.routines++;
      }
    }
    const localActive = await db.workouts.where('status').equals('active').first();
    for (const w of b.data.workouts) {
      const cur = await db.workouts.get(w.id);
      if (w.status === 'active' && localActive && localActive.id !== w.id) {
        result.skipped++;
        continue;
      }
      if (!cur) {
        await db.workouts.add(w);
        result.added.workouts++;
      } else if (w.updatedAt > cur.updatedAt) {
        await db.workouts.put(w);
        result.updated.workouts++;
      }
    }
  });
  await ensureCatalog(db);
  return result;
}

export function backupFileName(now = Date.now(), ext = 'json', kind = 'backup'): string {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  return `gymtrack-${kind}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
}
