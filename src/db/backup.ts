import type { SQLiteDatabase } from 'expo-sqlite';
import { isValidKey } from '../domain/dates';
import { VERSION } from './schema';

type Kind = 'text' | 'number' | 'date' | 'json' | 'text?' | 'number?';

/** Every table and column that holds user data. A new table must be added here too. */
export const TABLES: Record<string, Record<string, Kind>> = {
  kv: { key: 'text', value: 'json' },
  plan_version: { from_date: 'date', days: 'json' },
  swap: { date: 'date', planned_id: 'text', exercise_id: 'text' },
  set_log: { id: 'number', date: 'date', exercise_id: 'text', weight_kg: 'number', reps: 'number' },
  cardio_log: { date: 'date', minutes: 'number' },
  metric_log: { date: 'date', metric: 'text', value: 'number' },
  food: { id: 'number', name: 'text', unit: 'text', per: 'number', kcal: 'number', protein: 'number' },
  meal_log: {
    id: 'number', date: 'date', food_id: 'number?', name: 'text', amount: 'number?',
    unit: 'text?', kcal: 'number', protein: 'number',
  },
};

type Row = Record<string, string | number | null>;

export async function exportBackup(db: SQLiteDatabase): Promise<string> {
  const tables: Record<string, Row[]> = {};
  for (const [table, columns] of Object.entries(TABLES)) {
    tables[table] = await db.getAllAsync<Row>(`SELECT ${Object.keys(columns).join(', ')} FROM ${table}`);
  }
  return JSON.stringify({ app: 'replog', version: VERSION, tables });
}

function fits(value: unknown, kind: Kind): boolean {
  if (kind.endsWith('?')) return value === null || fits(value, kind.slice(0, -1) as Kind);
  if (kind === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (typeof value !== 'string') return false;
  if (kind === 'date') return isValidKey(value);
  if (kind === 'json') {
    try {
      JSON.parse(value);
    } catch {
      return false;
    }
  }
  return true;
}

function parse(text: string): Record<string, Row[]> {
  const bad = new Error("This file isn't a RepLog backup, or it is damaged.");
  let data: { app?: unknown; version?: unknown; tables?: Record<string, unknown> };
  try {
    data = JSON.parse(text);
  } catch {
    throw bad;
  }
  if (data?.app !== 'replog' || typeof data.version !== 'number' || !data.tables) throw bad;
  if (data.version > VERSION) throw new Error('This backup was made by a newer version of RepLog. Update the app first.');

  const out: Record<string, Row[]> = {};
  for (const [table, columns] of Object.entries(TABLES)) {
    const rows = data.tables[table] ?? [];
    if (!Array.isArray(rows)) throw bad;
    for (const row of rows) {
      for (const [column, kind] of Object.entries(columns)) if (!fits(row?.[column], kind)) throw bad;
    }
    out[table] = rows;
  }
  // Without these the app would open on a broken screen after wiping good data.
  if (!out.kv.some((r) => r.key === 'profile') || out.plan_version.length === 0) throw bad;
  return out;
}

export async function clearAll(db: SQLiteDatabase) {
  for (const table of Object.keys(TABLES)) await db.runAsync(`DELETE FROM ${table}`);
}

/** Replaces everything. The file is checked first, and a failure part-way undoes the lot. */
export async function importBackup(db: SQLiteDatabase, text: string) {
  const tables = parse(text);
  await db.withTransactionAsync(async () => {
    await clearAll(db);
    for (const [table, rows] of Object.entries(tables)) {
      const columns = Object.keys(TABLES[table]);
      const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
      for (const row of rows) await db.runAsync(sql, columns.map((c) => row[c]));
    }
  });
}
