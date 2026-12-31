import type { SQLiteDatabase } from 'expo-sqlite';

const VERSION = 1;

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const from = row?.user_version ?? 0;
  if (from > VERSION) throw new Error('This data was saved by a newer version of the app.');
  if (from === VERSION) return;

  await db.withTransactionAsync(async () => {
    // Add later changes as `if (from < 2) { … }`. Never edit a step that has shipped.
    if (from < 1) {
      await db.execAsync(`
        CREATE TABLE kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
        CREATE TABLE set_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT NOT NULL,
          exercise_id TEXT NOT NULL,
          weight_kg REAL NOT NULL,
          reps INTEGER NOT NULL
        );
        CREATE INDEX set_log_date ON set_log (date);
        CREATE TABLE cardio_log (date TEXT PRIMARY KEY NOT NULL, minutes INTEGER NOT NULL);
        CREATE TABLE metric_log (
          date TEXT NOT NULL,
          metric TEXT NOT NULL,
          value REAL NOT NULL,
          PRIMARY KEY (date, metric)
        );
      `);
    }
    await db.execAsync(`PRAGMA user_version = ${VERSION}`);
  });
}
