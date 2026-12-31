import type { SQLiteDatabase } from 'expo-sqlite';

export const VERSION = 2;

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const from = row?.user_version ?? 0;
  if (from > VERSION) throw new Error('This data was saved by a newer version of the app.');
  if (from === VERSION) return;

  await db.withTransactionAsync(async () => {
    // Add later changes as another `if (from < n)`. Never edit a step that has shipped.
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
    if (from < 2) {
      await db.execAsync(`
        CREATE TABLE plan_version (from_date TEXT PRIMARY KEY NOT NULL, days TEXT NOT NULL);
        INSERT INTO plan_version (from_date, days)
          SELECT COALESCE(
            (SELECT MIN(date) FROM (
              SELECT date FROM metric_log UNION SELECT date FROM set_log UNION SELECT date FROM cardio_log
            )), '2000-01-01'), value
          FROM kv WHERE key = 'plan';
        DELETE FROM kv WHERE key = 'plan';

        CREATE TABLE swap (
          date TEXT NOT NULL,
          planned_id TEXT NOT NULL,
          exercise_id TEXT NOT NULL,
          PRIMARY KEY (date, planned_id)
        );
        CREATE TABLE food (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          unit TEXT NOT NULL,
          per REAL NOT NULL,
          kcal REAL NOT NULL,
          protein REAL NOT NULL
        );
        CREATE TABLE meal_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT NOT NULL,
          food_id INTEGER,
          name TEXT NOT NULL,
          amount REAL,
          unit TEXT,
          kcal REAL NOT NULL,
          protein REAL NOT NULL
        );
        CREATE INDEX meal_log_date ON meal_log (date);
      `);
    }
    await db.execAsync(`PRAGMA user_version = ${VERSION}`);
  });
}
