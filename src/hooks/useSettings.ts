import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { DEFAULT_SETTINGS, KV } from '../services/settings';
import type { Settings } from '../types/models';

/** Ajustes reactivos. Mientras cargan devuelve los valores por defecto. */
export function useSettings(): Settings {
  const row = useLiveQuery(() => db.kv.get(KV.settings), []);
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) };
}
