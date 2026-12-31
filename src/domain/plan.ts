import { EQUIPMENT, GOALS, SPLITS, STAPLES } from './options';
import type { EquipmentId, Exercise, GoalId, Muscle, Plan, PlanDay, PlannedExercise, PlanVersion, SplitId, Swap } from './types';

/** Which weekdays (0 = Monday) hold the lifting days, by how many there are. */
const LIFT_DAYS: Record<number, number[]> = {
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
};

export function candidates(library: Exercise[], muscle: Muscle, equipment: EquipmentId): Exercise[] {
  const allowed = EQUIPMENT[equipment].allowed;
  const staples = STAPLES[muscle] ?? [];
  const rank = (e: Exercise) => {
    const i = staples.indexOf(e.id);
    if (i >= 0) return i;
    return 100 + (e.level === 'beginner' ? 0 : 20) + (e.mechanic === 'compound' ? 0 : 5);
  };
  return library
    .filter(
      (e) =>
        e.primary.includes(muscle) &&
        (allowed === null || allowed.includes(e.equipment)) &&
        (e.category === 'strength' || staples.includes(e.id)),
    )
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

export function buildPlan(
  library: Exercise[],
  choice: { goal: GoalId; split: SplitId; equipment: EquipmentId },
): Plan {
  const goal = GOALS[choice.goal];
  const days = SPLITS[choice.split].days;
  const slots = LIFT_DAYS[days.length];
  const week: Plan = Array.from({ length: 7 }, (): PlanDay => ({ kind: 'rest', name: 'Rest' }));

  days.forEach((day, i) => {
    const used = new Set<string>();
    const exercises = day.muscles.flatMap((muscle) => {
      const pick = candidates(library, muscle, choice.equipment).find((e) => !used.has(e.id));
      if (!pick) return [];
      used.add(pick.id);
      return [{ exerciseId: pick.id, sets: goal.sets, repMin: goal.repMin, repMax: goal.repMax }];
    });
    week[slots[i]] = { kind: 'lift', name: day.name, exercises };
  });

  // Cardio fills free days from Monday to Saturday. Sunday always stays a rest day.
  let cardio = goal.cardioDays;
  for (let i = 0; i < 6 && cardio > 0; i++) {
    if (week[i].kind === 'rest') {
      week[i] = { kind: 'cardio', name: 'Cardio', minutes: 30 };
      cardio--;
    }
  }
  return week;
}

/** The plan that applied on a date: the newest version that had started by then. */
export function planOn(versions: PlanVersion[], date: string): Plan | null {
  const started = versions.filter((v) => v.from <= date);
  // A day before the first plan falls back to that first plan.
  const pick = started.length > 0
    ? started.reduce((a, b) => (b.from > a.from ? b : a))
    : versions.reduce<PlanVersion | null>((a, b) => (a === null || b.from < a.from ? b : a), null);
  return pick?.plan ?? null;
}

/** The planned exercises for a day, with that day's stand-ins applied. */
export function withSwaps(exercises: PlannedExercise[], swaps: Swap[], date: string) {
  return exercises.map((e) => ({
    ...e,
    plannedId: e.exerciseId,
    exerciseId: swaps.find((s) => s.date === date && s.plannedId === e.exerciseId)?.exerciseId ?? e.exerciseId,
  }));
}
