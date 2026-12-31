import { addDays, daysBetween, weekdayIndex } from './dates';
import { planOn } from './plan';
import type { CardioLog, MealLog, MetricId, MetricLog, MetricSchedule, PlanVersion, SetLog } from './types';

export const METRICS: Record<MetricId, { label: string; unit: string }> = {
  weight: { label: 'Weight', unit: 'kg' },
  waist: { label: 'Waist', unit: 'cm' },
  chest: { label: 'Chest', unit: 'cm' },
  arm: { label: 'Arm', unit: 'cm' },
  thigh: { label: 'Thigh', unit: 'cm' },
};
export const METRIC_IDS = Object.keys(METRICS) as MetricId[];

export const DEFAULT_SCHEDULE: MetricSchedule = { weight: 1, waist: 7, chest: 0, arm: 0, thigh: 0 };

type Logs = {
  plans: PlanVersion[]; schedule: MetricSchedule; sets: SetLog[];
  cardio: CardioLog[]; metrics: MetricLog[]; meals: MealLog[];
};

/** Metrics that are due on `date` and have no entry for it. */
export function dueMetrics(date: string, { schedule, metrics }: Pick<Logs, 'schedule' | 'metrics'>): MetricId[] {
  return METRIC_IDS.filter((id) => {
    if (schedule[id] === 0) return false;
    const last = metrics
      .filter((m) => m.metric === id && m.date <= date)
      .reduce<string | null>((max, m) => (max === null || m.date > max ? m.date : max), null);
    return last === null || daysBetween(last, date) >= schedule[id];
  });
}

/**
 * Food, water and steps are optional, so only people who are using them get asked:
 * logged in the three days before, but not on the day itself.
 */
function lapsed(date: string, dates: string[]): boolean {
  if (dates.includes(date)) return false;
  return dates.some((d) => d < date && daysBetween(d, date) <= 3);
}

const list = (xs: string[]) =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

/** What to say on `date`, or null when nothing is missing. */
export function reminderFor(date: string, logs: Logs): string | null {
  const missing = dueMetrics(date, logs).map((id) => METRICS[id].label.toLowerCase());
  const daily = (id: string) => logs.metrics.filter((m) => m.metric === id).map((m) => m.date);
  if (lapsed(date, logs.meals.map((m) => m.date))) missing.push('food');
  if (lapsed(date, daily('water'))) missing.push('water');
  if (lapsed(date, daily('steps'))) missing.push('steps');
  const day = planOn(logs.plans, date)?.[weekdayIndex(date)];
  if (day?.kind === 'lift' && !logs.sets.some((s) => s.date === date)) missing.unshift(`${day.name.toLowerCase()} workout`);
  if (day?.kind === 'cardio' && !logs.cardio.some((c) => c.date === date)) missing.unshift('cardio');
  return missing.length > 0 ? `Not logged yet: ${list(missing)}.` : null;
}

/**
 * A phone can't run our code at the moment a local notification fires, so the text
 * has to be decided ahead of time. We plan a week of reminders assuming nothing more
 * gets logged, and replan after every log. That keeps today's message accurate.
 */
export function planReminders(
  now: { date: string; hour: number; minute: number },
  at: { hour: number; minute: number },
  logs: Logs,
  days = 7,
): { date: string; body: string }[] {
  const passed = now.hour * 60 + now.minute >= at.hour * 60 + at.minute;
  const out: { date: string; body: string }[] = [];
  for (let i = passed ? 1 : 0; i < days; i++) {
    const date = addDays(now.date, i);
    const body = reminderFor(date, logs);
    if (body) out.push({ date, body });
  }
  return out;
}
