import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { TABLES, exportBackup, importBackup } from './backup';
import { VERSION, migrate } from './schema';

/** The few expo-sqlite methods we use, on Node's own SQLite. */
function open() {
  const raw = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    runAsync: async (sql: string, params: (string | number | null)[] = []) => raw.prepare(sql).run(...params),
    getAllAsync: async (sql: string) => raw.prepare(sql).all().map((r) => ({ ...r })),
    getFirstAsync: async (sql: string) => raw.prepare(sql).get() ?? null,
    withTransactionAsync: async (work: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await work();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return { raw, db: db as unknown as SQLiteDatabase };
}

/** The database exactly as version 0.1.0 of the app created it. */
const V1 = `
  CREATE TABLE kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  CREATE TABLE set_log (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, exercise_id TEXT NOT NULL, weight_kg REAL NOT NULL, reps INTEGER NOT NULL);
  CREATE INDEX set_log_date ON set_log (date);
  CREATE TABLE cardio_log (date TEXT PRIMARY KEY NOT NULL, minutes INTEGER NOT NULL);
  CREATE TABLE metric_log (date TEXT NOT NULL, metric TEXT NOT NULL, value REAL NOT NULL, PRIMARY KEY (date, metric));
  PRAGMA user_version = 1;
  INSERT INTO kv VALUES ('profile', '{"name":"A"}'), ('plan', '[{"kind":"rest","name":"Rest"}]');
  INSERT INTO set_log (date, exercise_id, weight_kg, reps) VALUES ('2027-01-04', 'Pullups', 0, 8);
  INSERT INTO metric_log VALUES ('2027-01-02', 'weight', 80);
`;

async function filled() {
  const { raw, db } = open();
  raw.exec(V1);
  await migrate(db);
  raw.exec(`
    INSERT INTO food (name, unit, per, kcal, protein) VALUES ('Rice', 'g', 100, 130, 2.7);
    INSERT INTO meal_log (date, food_id, name, amount, unit, kcal, protein) VALUES
      ('2027-01-04', 1, 'Rice', 300, 'g', 390, 8.1), ('2027-01-04', NULL, 'Samosa', NULL, NULL, 260, 4);
    INSERT INTO swap VALUES ('2027-01-04', 'Pullups', 'Chin-Up');
    INSERT INTO cardio_log VALUES ('2027-01-05', 30);
  `);
  return { raw, db };
}

test('updating from 0.1.0 keeps every log and moves the plan', async () => {
  const { raw, db } = open();
  raw.exec(V1);
  await migrate(db);
  assert.deepEqual({ ...raw.prepare('SELECT * FROM plan_version').get() }, {
    from_date: '2027-01-02', days: '[{"kind":"rest","name":"Rest"}]',
  });
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM set_log').get()?.n, 1);
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM metric_log').get()?.n, 1);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM kv WHERE key = 'plan'").get()?.n, 0);
  assert.equal(raw.prepare('PRAGMA user_version').get()?.user_version, VERSION);
  await migrate(db); // Opening the app again changes nothing.
});

test('a fresh install has every table the backup covers, and no others', async () => {
  const { raw, db } = open();
  await migrate(db);
  const names = raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all();
  assert.deepEqual(names.map((r) => r.name).sort(), Object.keys(TABLES).sort());
  for (const [table, columns] of Object.entries(TABLES)) {
    const actual = raw.prepare(`PRAGMA table_info(${table})`).all().map((r) => r.name);
    assert.deepEqual(actual.sort(), Object.keys(columns).sort(), table);
  }
});

test('a backup restores the same data on a new phone', async () => {
  const from = await filled();
  const text = await exportBackup(from.db);
  const to = open();
  await migrate(to.db);
  await importBackup(to.db, text);
  assert.equal(await exportBackup(to.db), text);
});

test('a bad file is refused and leaves existing data alone', async () => {
  const { db } = await filled();
  const before = await exportBackup(db);
  const data = JSON.parse(before);
  const broken = [
    'not json', '{}', 'null',
    JSON.stringify({ ...data, version: VERSION + 1 }),
    JSON.stringify({ ...data, tables: { ...data.tables, plan_version: [] } }),
    JSON.stringify({ ...data, tables: { ...data.tables, set_log: [{ id: 1, date: 'soon', exercise_id: 'x', weight_kg: 1, reps: 1 }] } }),
    // Passes the checks but breaks a primary key half-way through the restore.
    JSON.stringify({ ...data, tables: { ...data.tables, food: [data.tables.food[0], data.tables.food[0]] } }),
  ];
  for (const text of broken) await assert.rejects(importBackup(db, text), text.slice(0, 40));
  assert.equal(await exportBackup(db), before);
});
