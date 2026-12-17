import 'fake-indexeddb/auto';
import { afterEach, beforeEach } from 'vitest';
import { db } from '../db/database';
import { ensureCatalog } from '../db/seed';

beforeEach(async () => {
  if (!db.isOpen()) await db.open();
  await db.transaction('rw', db.exercises, db.routines, db.workouts, db.kv, async () => {
    await Promise.all([db.exercises.clear(), db.routines.clear(), db.workouts.clear(), db.kv.clear()]);
  });
  await ensureCatalog(db);
});

afterEach(() => {
  /* la BD se limpia en beforeEach */
});
