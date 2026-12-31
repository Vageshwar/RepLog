import { addDays, daysBetween, pretty, weekdayIndex } from './dates';
import type { CardioLog, Exercise, MealLog, MetricLog, Muscle, Plan, Profile, SetLog } from './types';

export type Insight = { id: string; tone: 'good' | 'nudge' | 'warn'; title: string; body: string };

export type InsightInput = {
  today: string;
  profile: Profile;
  plan: Plan;
  sets: SetLog[];
  cardio: CardioLog[];
  metrics: MetricLog[];
  meals: MealLog[];
  proteinTarget: number;
  exercise: (id: string) => Exercise | undefined;
};

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const kg = (n: number) => `${Math.round(n * 10) / 10} kg`;

/** Daily weigh-ins are noisy, so trends compare one week's average with the week before. */
export function weeklyWeightChange(metrics: MetricLog[], today: string) {
  const within = (from: number, to: number) =>
    metrics
      .filter((m) => m.metric === 'weight')
      .filter((m) => {
        const age = daysBetween(m.date, today);
        return age >= from && age <= to;
      })
      .map((m) => m.value);
  const recent = within(0, 6);
  const before = within(7, 13);
  if (recent.length < 3 || before.length < 3) return null;
  return { current: mean(recent), change: mean(recent) - mean(before) };
}

function weightInsights({ metrics, today, profile }: InsightInput): Insight[] {
  const trend = weeklyWeightChange(metrics, today);
  if (!trend) return [];
  const { current, change } = trend;

  if (-change > current * 0.01) {
    return [{
      id: 'weight-fast', tone: 'warn', title: 'Weight is dropping quickly',
      body: `Down ${kg(-change)} on last week, which is over 1% of your body weight. Losing this fast can cost muscle, so consider eating a little more.`,
    }];
  }
  if (profile.goal === 'fatloss' && Math.abs(change) < 0.2) {
    return [{
      id: 'weight-flat', tone: 'nudge', title: 'Weight is flat for two weeks',
      body: 'Your weekly average has barely moved. Check portions first, then add some cardio or steps.',
    }];
  }
  const goal = profile.goalWeightKg;
  if (goal !== null && Math.abs(change) >= 0.1) {
    const left = goal - current;
    if (Math.sign(left) === Math.sign(change) && Math.abs(left) > 0.5) {
      const days = Math.ceil((left / change) * 7);
      if (days <= 365) {
        const eta = addDays(today, days);
        const late = profile.goalDate !== null && eta > profile.goalDate;
        return [{
          id: 'weight-eta', tone: late ? 'nudge' : 'good', title: `${kg(goal)} around ${pretty(eta)}`,
          body: `You're moving ${kg(Math.abs(change))} a week.${late ? " That's after your target date, so the date may need to move." : ''}`,
        }];
      }
    }
  }
  return [];
}

function liftInsights({ sets, plan, exercise, today }: InsightInput): Insight[] {
  const out: Insight[] = [];
  const planned = new Map(
    plan.flatMap((d) => (d.kind === 'lift' ? d.exercises : [])).map((e) => [e.exerciseId, e]),
  );

  for (const [id, target] of planned) {
    const byDate = new Map<string, SetLog[]>();
    for (const s of sets) {
      if (s.exerciseId === id && s.weightKg > 0) byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]);
    }
    const sessions = [...byDate.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 3)
      .map(([date, logged]) => {
        const top = Math.max(...logged.map((s) => s.weightKg));
        return { date, top, reps: logged.filter((s) => s.weightKg === top).map((s) => s.reps) };
      });
    if (sessions.length < 3 || daysBetween(sessions[0].date, today) > 14) continue;
    if (sessions.some((s) => s.top !== sessions[0].top)) continue;

    const name = exercise(id)?.name ?? id;
    const top = sessions[0].top;
    const last = sessions[0].reps;
    if (last.length >= target.sets && last.every((r) => r >= target.repMax)) {
      out.push({
        id: `up-${id}`, tone: 'good', title: `Add weight on ${name}`,
        body: `You hit ${target.repMax} reps on every set at ${kg(top)}. Try the next step up.`,
      });
    } else if (Math.max(...last) <= Math.max(...sessions[2].reps)) {
      out.push({
        id: `stall-${id}`, tone: 'nudge', title: `${name} has stalled`,
        body: `Three sessions at ${kg(top)} without more reps. Rest longer between sets, or drop about 10% and build back.`,
      });
    }
  }
  return out;
}

function neglectedMuscle({ sets, plan, exercise, today }: InsightInput): Insight[] {
  // Say nothing until there are two weeks of history to judge by.
  if (!sets.some((s) => daysBetween(s.date, today) >= 14)) return [];
  const planned = new Set<Muscle>(
    plan
      .flatMap((d) => (d.kind === 'lift' ? d.exercises : []))
      .flatMap((e) => exercise(e.exerciseId)?.primary ?? []),
  );
  const trained = new Set<Muscle>(
    sets
      .filter((s) => daysBetween(s.date, today) <= 10)
      .flatMap((s) => exercise(s.exerciseId)?.primary ?? []),
  );
  const missed = [...planned].filter((m) => !trained.has(m));
  if (missed.length === 0) return [];
  return [{
    id: 'neglected', tone: 'nudge', title: `No ${missed.slice(0, 2).join(' or ')} work in 10 days`,
    body: 'It is in your plan, so put it first in your next session.',
  }];
}

/** Judged on days with food logged, and never on today, which isn't over yet. */
function proteinInsight({ meals, proteinTarget, today }: InsightInput): Insight[] {
  const perDay = new Map<string, number>();
  for (const m of meals) {
    const age = daysBetween(m.date, today);
    if (age >= 1 && age <= 7) perDay.set(m.date, (perDay.get(m.date) ?? 0) + m.protein);
  }
  if (perDay.size < 3 || proteinTarget <= 0) return [];
  const average = Math.round(mean([...perDay.values()]));
  if (average >= proteinTarget * 0.8) return [];
  return [{
    id: 'protein-low', tone: 'nudge', title: `Protein is averaging ${average} g`,
    body: `Your target is ${proteinTarget} g a day. One more protein-rich meal or a scoop of powder closes most of a gap like this.`,
  }];
}

export function weekProgress(
  { today, plan, sets, cardio }: Pick<InsightInput, 'today' | 'plan' | 'sets' | 'cardio'>,
) {
  const monday = addDays(today, -weekdayIndex(today));
  const active = new Set(
    [...sets, ...cardio].map((x) => x.date).filter((d) => d >= monday && d <= today),
  );
  return { done: active.size, planned: plan.filter((d) => d.kind !== 'rest').length };
}

export function getInsights(input: InsightInput): Insight[] {
  const out = [...weightInsights(input), ...liftInsights(input), ...neglectedMuscle(input), ...proteinInsight(input)];
  const { done, planned } = weekProgress(input);
  if (planned > 0 && done >= planned) {
    out.unshift({ id: 'week-done', tone: 'good', title: 'Full week done', body: `All ${planned} planned sessions logged.` });
  }
  return out;
}
