import assert from 'node:assert/strict';
import { test } from 'node:test';
import data from '../data/exercises.json';
import { addDays, isValidKey, weekdayIndex } from './dates';
import { getInsights, type InsightInput } from './insights';
import { EQUIPMENT, GOALS, SPLITS, STAPLES } from './options';
import { defaultTargets, formatAmount, healthyMinimumKg, portion } from './food';
import { buildPlan, planOn, withSwaps } from './plan';
import { DEFAULT_SCHEDULE, dueMetrics, planReminders, reminderFor } from './reminders';
import type { EquipmentId, Exercise, GoalId, MealLog, MetricLog, SetLog, SplitId } from './types';

const library = data as Exercise[];
const byId = new Map(library.map((e) => [e.id, e]));
const MONDAY = '2027-01-04';
const plan = buildPlan(library, { goal: 'fatloss', split: 'ppl', equipment: 'gym' });

const input = (over: Partial<InsightInput>): InsightInput => ({
  today: '2027-01-31',
  profile: { name: 'A', goal: 'fatloss', split: 'ppl', equipment: 'gym', startWeightKg: 80, goalWeightKg: 70, goalDate: null },
  plan, sets: [], cardio: [], metrics: [], meals: [], proteinTarget: 110, exercise: (id) => byId.get(id), ...over,
});
const weights = (today: string, value: (daysAgo: number) => number): MetricLog[] =>
  Array.from({ length: 14 }, (_, i) => ({ date: addDays(today, -i), metric: 'weight', value: value(i) }));
const bench = 'Barbell_Bench_Press_-_Medium_Grip';
const session = (date: string, reps: number[], weightKg = 40): SetLog[] =>
  reps.map((r, i) => ({ id: i, date, exerciseId: bench, weightKg, reps: r }));
const ids = (i: InsightInput) => getInsights(i).map((x) => x.id);

test('dates', () => {
  assert.equal(weekdayIndex(MONDAY), 0);
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(isValidKey('2027-02-30'), false);
});

test('every staple exists in the library', () => {
  for (const id of Object.values(STAPLES).flat()) assert.ok(byId.has(id), id);
});

test('every goal, split and equipment combination gives a usable week', () => {
  for (const goal of Object.keys(GOALS) as GoalId[])
    for (const split of Object.keys(SPLITS) as SplitId[])
      for (const equipment of Object.keys(EQUIPMENT) as EquipmentId[]) {
        const week = buildPlan(library, { goal, split, equipment });
        const label = `${goal}/${split}/${equipment}`;
        assert.equal(week.length, 7, label);
        assert.equal(week[6].kind, 'rest', label);
        assert.equal(week.filter((d) => d.kind === 'lift').length, SPLITS[split].days.length, label);
        for (const day of week) {
          if (day.kind !== 'lift') continue;
          assert.ok(day.exercises.length >= 2, `${label} ${day.name} has ${day.exercises.length}`);
          assert.equal(new Set(day.exercises.map((e) => e.exerciseId)).size, day.exercises.length, label);
        }
      }
});

test('fat loss with push/pull/legs gives three lifting and three cardio days', () => {
  assert.deepEqual(plan.map((d) => d.kind), ['lift', 'cardio', 'lift', 'cardio', 'lift', 'cardio', 'rest']);
});

test('waist is only due weekly, weight daily', () => {
  const metrics: MetricLog[] = [
    { date: MONDAY, metric: 'weight', value: 80 },
    { date: MONDAY, metric: 'waist', value: 90 },
  ];
  assert.deepEqual(dueMetrics(MONDAY, { schedule: DEFAULT_SCHEDULE, metrics }), []);
  assert.deepEqual(dueMetrics(addDays(MONDAY, 1), { schedule: DEFAULT_SCHEDULE, metrics }), ['weight']);
  assert.deepEqual(dueMetrics(addDays(MONDAY, 7), { schedule: DEFAULT_SCHEDULE, metrics }), ['weight', 'waist']);
});

test('reminder names only what is missing, and goes quiet when all is logged', () => {
  const plans = [{ from: MONDAY, plan }];
  const logs = { plans, meals: [] as MealLog[], schedule: DEFAULT_SCHEDULE, sets: [] as SetLog[], cardio: [], metrics: [] as MetricLog[] };
  assert.equal(reminderFor(MONDAY, logs), 'Not logged yet: push workout, weight and waist.');
  const done = {
    ...logs,
    sets: session(MONDAY, [10]),
    metrics: [
      { date: MONDAY, metric: 'weight', value: 80 },
      { date: MONDAY, metric: 'waist', value: 90 },
    ] as MetricLog[],
  };
  assert.equal(reminderFor(MONDAY, done), null);
  const at = { hour: 21, minute: 0 };
  assert.equal(planReminders({ date: MONDAY, hour: 9, minute: 0 }, at, logs)[0].date, MONDAY);
  assert.equal(planReminders({ date: MONDAY, hour: 21, minute: 0 }, at, logs)[0].date, addDays(MONDAY, 1));
  assert.equal(planReminders({ date: MONDAY, hour: 9, minute: 0 }, at, done)[0].date, addDays(MONDAY, 1));
});

test('weight insights: flat, too fast, on track, and too little data', () => {
  const today = '2027-01-31';
  assert.ok(ids(input({ metrics: weights(today, () => 80) })).includes('weight-flat'));
  assert.ok(ids(input({ metrics: weights(today, (d) => 80 + d * 0.2) })).includes('weight-fast'));
  assert.ok(ids(input({ metrics: weights(today, (d) => 80 + d * 0.07) })).includes('weight-eta'));
  assert.deepEqual(ids(input({ metrics: weights(today, () => 80).slice(0, 4) })), []);
});

test('lift insights: add weight, stalled, progressing', () => {
  const dates = ['2027-01-15', '2027-01-22', '2027-01-29'];
  const run = (reps: number[][]) => ids(input({ sets: reps.flatMap((r, i) => session(dates[i], r)) }));
  assert.ok(run([[10, 9, 8], [11, 10, 10], [12, 12, 12]]).includes(`up-${bench}`));
  assert.ok(run([[8, 8, 8], [8, 8, 7], [8, 7, 7]]).includes(`stall-${bench}`));
  assert.ok(!run([[8, 8, 8], [9, 8, 8], [10, 9, 9]]).some((i) => i.endsWith(bench)));
});

const meal = (date: string, protein: number): MealLog => ({ id: 0, date, foodId: null, name: 'Dal', amount: null, unit: null, kcal: 200, protein });

test('food and water are only asked about while they are in use', () => {
  const day = (n: number) => addDays(MONDAY, n);
  const base = { plans: [{ from: MONDAY, plan }], schedule: { weight: 0, waist: 0, chest: 0, arm: 0, thigh: 0 }, sets: [], cardio: [] };
  const logs = {
    ...base, meals: [meal(day(5), 20)],
    metrics: [{ date: day(6), metric: 'water', value: 500 }] as MetricLog[],
  };
  assert.equal(reminderFor(day(6), logs), 'Not logged yet: food.'); // Sunday, rest day
  assert.equal(reminderFor(day(6), { ...base, meals: [], metrics: [] }), null);
  assert.equal(reminderFor(day(13), logs), null); // Stopped a week ago
});

test('editing the plan leaves earlier days as they were', () => {
  const old = buildPlan(library, { goal: 'strength', split: 'bro', equipment: 'gym' });
  const versions = [{ from: '2027-01-10', plan }, { from: MONDAY, plan: old }];
  assert.equal(planOn(versions, '2027-01-09'), old);
  assert.equal(planOn(versions, '2027-01-10'), plan);
  assert.equal(planOn(versions, '2026-12-01'), old);
  assert.equal(planOn([], MONDAY), null);
});

test('a swap lasts one day', () => {
  const day = [{ exerciseId: bench, sets: 3, repMin: 8, repMax: 12 }];
  const swaps = [{ date: MONDAY, plannedId: bench, exerciseId: 'Pushups' }];
  assert.equal(withSwaps(day, swaps, MONDAY)[0].exerciseId, 'Pushups');
  assert.equal(withSwaps(day, swaps, MONDAY)[0].plannedId, bench);
  assert.equal(withSwaps(day, swaps, addDays(MONDAY, 7))[0].exerciseId, bench);
});

test('portions scale from one food entry', () => {
  const rice = { per: 100, kcal: 130, protein: 2.7 };
  assert.deepEqual(portion(rice, 300), { kcal: 390, protein: 8.1 });
  assert.deepEqual(portion(rice, 150), { kcal: 195, protein: 4.1 });
  assert.deepEqual(portion({ per: 1, kcal: 120, protein: 25 }, 0.5), { kcal: 60, protein: 12.5 });
  assert.equal(formatAmount(1, 'scoop'), '1 scoop');
  assert.equal(formatAmount(2, 'piece'), '2 pieces');
});

test('targets and healthy weight', () => {
  assert.equal(defaultTargets({ startWeightKg: 80, goalWeightKg: 70 }).protein, 110);
  assert.equal(defaultTargets({ startWeightKg: 60, goalWeightKg: null }).protein, 95);
  assert.equal(healthyMinimumKg(170), 54);
});

test('low protein is flagged from past days only', () => {
  const today = '2027-01-31';
  const low = [1, 2, 3].map((n) => meal(addDays(today, -n), 50));
  assert.ok(ids(input({ meals: low })).includes('protein-low'));
  assert.ok(!ids(input({ meals: low.slice(0, 2) })).includes('protein-low'));
  assert.ok(!ids(input({ meals: [1, 2, 3].map((n) => meal(addDays(today, -n), 100)).concat(meal(today, 5)) })).includes('protein-low'));
});
