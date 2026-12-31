import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { toKey } from '@/domain/dates';
import { DEFAULT_SCHEDULE } from '@/domain/reminders';
import type {
  CardioLog, MetricId, MetricLog, MetricSchedule, Plan, Profile, ReminderSettings, SetLog,
} from '@/domain/types';
import { syncReminders } from '@/notifications';

type Settings = {
  profile: Profile | null;
  plan: Plan | null;
  schedule: MetricSchedule;
  reminder: ReminderSettings;
};
type State = Settings & { sets: SetLog[]; cardio: CardioLog[]; metrics: MetricLog[] };

type Store = State & {
  today: string;
  save: (patch: Partial<Settings>) => Promise<void>;
  addSet: (exerciseId: string, weightKg: number, reps: number) => Promise<void>;
  removeSet: (id: number) => Promise<void>;
  setCardio: (minutes: number) => Promise<void>;
  setMetric: (metric: MetricId, value: number) => Promise<void>;
  eraseAll: () => Promise<void>;
};

const DEFAULTS: Settings = {
  profile: null,
  plan: null,
  schedule: DEFAULT_SCHEDULE,
  reminder: { enabled: false, hour: 21, minute: 0 },
};

async function load(db: SQLiteDatabase): Promise<State> {
  const kv = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM kv');
  const saved = Object.fromEntries(kv.map((r) => [r.key, JSON.parse(r.value)])) as Partial<Settings>;
  return {
    ...DEFAULTS,
    ...saved,
    sets: await db.getAllAsync<SetLog>(
      'SELECT id, date, exercise_id AS exerciseId, weight_kg AS weightKg, reps FROM set_log ORDER BY id',
    ),
    cardio: await db.getAllAsync<CardioLog>('SELECT date, minutes FROM cardio_log ORDER BY date'),
    metrics: await db.getAllAsync<MetricLog>('SELECT date, metric, value FROM metric_log ORDER BY date'),
  };
}

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}

export function StoreProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [today, setToday] = useState(() => toKey(new Date()));

  const refresh = useCallback(async () => setState(await load(db)), [db]);

  useEffect(() => {
    load(db).then(setState, setError);
  }, [db]);

  // The app can sit in the background past midnight.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setToday(toKey(new Date()));
    });
    return () => sub.remove();
  }, []);

  // Reminder text depends on what has been logged, so replan whenever that changes.
  useEffect(() => {
    if (state) syncReminders(state).catch((e) => console.warn('Could not schedule reminders', e));
  }, [state, today]);

  const store = useMemo<Store | null>(() => {
    if (!state) return null;
    const run = async (sql: string, ...params: (string | number)[]) => {
      await db.runAsync(sql, params);
      await refresh();
    };
    // Read the date at the moment of logging, not from the last render.
    const now = () => toKey(new Date());
    return {
      ...state,
      today,
      save: async (patch) => {
        await db.withTransactionAsync(async () => {
          for (const [key, value] of Object.entries(patch)) {
            await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, JSON.stringify(value));
          }
        });
        await refresh();
      },
      addSet: (exerciseId, weightKg, reps) =>
        run('INSERT INTO set_log (date, exercise_id, weight_kg, reps) VALUES (?, ?, ?, ?)', now(), exerciseId, weightKg, reps),
      removeSet: (id) => run('DELETE FROM set_log WHERE id = ?', id),
      setCardio: (minutes) =>
        minutes > 0
          ? run('INSERT OR REPLACE INTO cardio_log (date, minutes) VALUES (?, ?)', now(), minutes)
          : run('DELETE FROM cardio_log WHERE date = ?', now()),
      setMetric: (metric, value) =>
        run('INSERT OR REPLACE INTO metric_log (date, metric, value) VALUES (?, ?, ?)', now(), metric, value),
      eraseAll: async () => {
        await db.execAsync('DELETE FROM kv; DELETE FROM set_log; DELETE FROM cardio_log; DELETE FROM metric_log;');
        await refresh();
      },
    };
  }, [db, refresh, state, today]);

  if (error) throw error;
  return store ? <StoreContext value={store}>{children}</StoreContext> : null;
}
