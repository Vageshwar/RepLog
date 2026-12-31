import assert from 'node:assert/strict';
import { test } from 'node:test';
import data from '../data/exercises.json';
import { addDays, isValidKey, weekdayIndex } from './dates';
import { getInsights, type InsightInput } from './insights';
import { EQUIPMENT, GOALS, SPLITS, STAPLES } from './options';
import { buildPlan } from './plan';
import { DEFAULT_SCHEDULE, dueMetrics, planReminders, reminderFor } from './reminders';
import type { EquipmentId, Exercise, GoalId, MetricLog, SetLog, SplitId } from './types';

const library = data as Exercise[];
const byId = new Map(library.map((e) => [e.id, e]));
const MONDAY = '2027-01-04';
const plan = buildPlan(library, { goal: 'fatloss', split: 'ppl', equipment: 'gym' });

const input = (over: Partial<InsightInput>): InsightInput => ({
  today: '2027-01-31',
  profile: { name: 'A', goal: 'fatloss', split: 'ppl', equipment: 'gym', startWeightKg: 80, goalWeightKg: 70, goalDate: null },
  plan, sets: [], cardio: [], metrics: [], exercise: (id) => byId.get(id), ...over,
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
  const logs = { plan, schedule: DEFAULT_SCHEDULE, sets: [] as SetLog[], cardio: [], metrics: [] as MetricLog[] };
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
