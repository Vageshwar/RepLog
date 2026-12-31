import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { toKey } from '@/domain/dates';
import { defaultTargets } from '@/domain/food';
import { planOn } from '@/domain/plan';
import { DEFAULT_SCHEDULE } from '@/domain/reminders';
import type {
  CardioLog, DailyId, Food, MealLog, MetricId, MetricLog, MetricSchedule, Plan, PlanVersion, Profile,
  ReminderSettings, SetLog, Swap, Targets,
} from '@/domain/types';
import { syncReminders } from '@/notifications';
import { clearAll, exportBackup, importBackup } from './backup';

type Settings = {
  profile: Profile | null;
  schedule: MetricSchedule;
  reminder: ReminderSettings;
  /** Null until the user changes a target; the defaults come from the profile. */
  targets: Targets | null;
};
type State = Settings & {
  plans: PlanVersion[];
  swaps: Swap[];
  sets: SetLog[];
  cardio: CardioLog[];
  metrics: MetricLog[];
  foods: Food[];
  meals: MealLog[];
};

type Store = Omit<State, 'targets'> & {
  today: string;
  /** The day being viewed and logged to. Today unless the user has gone back. */
  date: string;
  setDate: (date: string) => void;
  /** Today's plan. Use planOn(plans, date) for any other day. */
  plan: Plan | null;
  targets: Targets;
  save: (patch: Partial<Settings>) => Promise<void>;
  savePlan: (plan: Plan) => Promise<void>;
  swapFor: (date: string, plannedId: string, exerciseId: string) => Promise<void>;
  addSet: (exerciseId: string, weightKg: number, reps: number) => Promise<void>;
  removeSet: (id: number) => Promise<void>;
  setCardio: (minutes: number) => Promise<void>;
  setMetric: (metric: MetricId | DailyId, value: number) => Promise<void>;
  addWater: (ml: number) => Promise<void>;
  addFood: (food: Omit<Food, 'id'>) => Promise<number>;
  removeFood: (id: number) => Promise<void>;
  addMeal: (meal: Omit<MealLog, 'id' | 'date'>) => Promise<void>;
  removeMeal: (id: number) => Promise<void>;
  eraseAll: () => Promise<void>;
  backup: () => Promise<string>;
  restore: (text: string) => Promise<void>;
};

const DEFAULTS: Settings = {
  profile: null,
  schedule: DEFAULT_SCHEDULE,
  reminder: { enabled: false, hour: 21, minute: 0 },
  targets: null,
};

async function load(db: SQLiteDatabase): Promise<State> {
  const kv = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM kv');
  const saved = Object.fromEntries(kv.map((r) => [r.key, JSON.parse(r.value)])) as Partial<Settings>;
  const plans = await db.getAllAsync<{ from_date: string; days: string }>('SELECT from_date, days FROM plan_version');
  return {
    ...DEFAULTS,
    ...saved,
    plans: plans.map((r) => ({ from: r.from_date, plan: JSON.parse(r.days) as Plan })),
    swaps: await db.getAllAsync<Swap>('SELECT date, planned_id AS plannedId, exercise_id AS exerciseId FROM swap'),
    sets: await db.getAllAsync<SetLog>(
      'SELECT id, date, exercise_id AS exerciseId, weight_kg AS weightKg, reps FROM set_log ORDER BY date, id',
    ),
    cardio: await db.getAllAsync<CardioLog>('SELECT date, minutes FROM cardio_log ORDER BY date'),
    metrics: await db.getAllAsync<MetricLog>('SELECT date, metric, value FROM metric_log ORDER BY date'),
    foods: await db.getAllAsync<Food>('SELECT id, name, unit, per, kcal, protein FROM food ORDER BY name COLLATE NOCASE'),
    meals: await db.getAllAsync<MealLog>(
      'SELECT id, date, food_id AS foodId, name, amount, unit, kcal, protein FROM meal_log ORDER BY date, id',
    ),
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

  // Null follows today, so the app moves on by itself after midnight.
  const [viewed, setViewed] = useState<string | null>(null);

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
    const run = async (sql: string, ...params: (string | number | null)[]) => {
      const result = await db.runAsync(sql, params);
      await refresh();
      return result.lastInsertRowId;
    };
    // Unless a past day is open, read the date at the moment of logging, not from the last render.
    const now = () => viewed ?? toKey(new Date());
    const write = async (sql: string, ...params: (string | number | null)[]) => void (await run(sql, ...params));
    return {
      ...state,
      today,
      date: viewed ?? today,
      setDate: (date) => setViewed(date >= today ? null : date),
      plan: planOn(state.plans, today),
      targets: state.targets ?? defaultTargets(state.profile ?? { startWeightKg: 70, goalWeightKg: null }),
      save: async (patch) => {
        await db.withTransactionAsync(async () => {
          for (const [key, value] of Object.entries(patch)) {
            await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, JSON.stringify(value));
          }
        });
        await refresh();
      },
      savePlan: (plan) =>
        write('INSERT OR REPLACE INTO plan_version (from_date, days) VALUES (?, ?)', toKey(new Date()), JSON.stringify(plan)),
      swapFor: (date, plannedId, exerciseId) =>
        plannedId === exerciseId
          ? write('DELETE FROM swap WHERE date = ? AND planned_id = ?', date, plannedId)
          : write('INSERT OR REPLACE INTO swap (date, planned_id, exercise_id) VALUES (?, ?, ?)', date, plannedId, exerciseId),
      addSet: (exerciseId, weightKg, reps) =>
        write('INSERT INTO set_log (date, exercise_id, weight_kg, reps) VALUES (?, ?, ?, ?)', now(), exerciseId, weightKg, reps),
      removeSet: (id) => write('DELETE FROM set_log WHERE id = ?', id),
      setCardio: (minutes) =>
        minutes > 0
          ? write('INSERT OR REPLACE INTO cardio_log (date, minutes) VALUES (?, ?)', now(), minutes)
          : write('DELETE FROM cardio_log WHERE date = ?', now()),
      setMetric: (metric, value) =>
        write('INSERT OR REPLACE INTO metric_log (date, metric, value) VALUES (?, ?, ?)', now(), metric, value),
      // Added up in the database, so quick taps can't overwrite each other.
      addWater: (ml) =>
        write(
          `INSERT INTO metric_log (date, metric, value) VALUES (?, 'water', MAX(0, ?))
           ON CONFLICT (date, metric) DO UPDATE SET value = MAX(0, value + ?)`,
          now(), ml, ml,
        ),
      addFood: (f) =>
        run('INSERT INTO food (name, unit, per, kcal, protein) VALUES (?, ?, ?, ?, ?)', f.name, f.unit, f.per, f.kcal, f.protein),
      removeFood: (id) => write('DELETE FROM food WHERE id = ?', id),
      addMeal: (m) =>
        write(
          'INSERT INTO meal_log (date, food_id, name, amount, unit, kcal, protein) VALUES (?, ?, ?, ?, ?, ?, ?)',
          now(), m.foodId, m.name, m.amount, m.unit, m.kcal, m.protein,
        ),
      removeMeal: (id) => write('DELETE FROM meal_log WHERE id = ?', id),
      eraseAll: async () => {
        await db.withTransactionAsync(() => clearAll(db));
        setViewed(null);
        await refresh();
      },
      backup: () => exportBackup(db),
      restore: async (text) => {
        await importBackup(db, text);
        setViewed(null);
        await refresh();
      },
    };
  }, [db, refresh, state, today, viewed]);

  if (error) throw error;
  return store ? <StoreContext value={store}>{children}</StoreContext> : null;
}
