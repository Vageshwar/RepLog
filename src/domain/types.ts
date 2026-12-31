export type Muscle =
  | 'abdominals' | 'abductors' | 'adductors' | 'biceps' | 'calves' | 'chest'
  | 'forearms' | 'glutes' | 'hamstrings' | 'lats' | 'lower back' | 'middle back'
  | 'neck' | 'quadriceps' | 'shoulders' | 'traps' | 'triceps';

export type Exercise = {
  id: string;
  name: string;
  category: string;
  level: string;
  mechanic: string | null;
  equipment: string;
  primary: Muscle[];
  secondary: Muscle[];
  instructions: string[];
};

export type GoalId = 'strength' | 'muscle' | 'fatloss';
export type SplitId = 'ppl' | 'ppl2' | 'bro' | 'upperlower' | 'fullbody';
export type EquipmentId = 'gym' | 'dumbbells' | 'bodyweight';

export type Profile = {
  name: string;
  goal: GoalId;
  split: SplitId;
  equipment: EquipmentId;
  /** Missing on profiles made before 0.2.0. */
  heightCm?: number | null;
  startWeightKg: number;
  goalWeightKg: number | null;
  goalDate: string | null;
};

export type PlannedExercise = {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
};

export type PlanDay =
  | { kind: 'lift'; name: string; exercises: PlannedExercise[] }
  | { kind: 'cardio'; name: string; minutes: number }
  | { kind: 'rest'; name: string };

/** Seven days, Monday first. */
export type Plan = PlanDay[];

/** Dates are local calendar days, YYYY-MM-DD. */
export type SetLog = { id: number; date: string; exerciseId: string; weightKg: number; reps: number };
export type CardioLog = { date: string; minutes: number };
export type MetricId = 'weight' | 'waist' | 'chest' | 'arm' | 'thigh';
/** One number per day, stored beside the measurements but not on a schedule. */
export type DailyId = 'water' | 'steps';
export type MetricLog = { date: string; metric: MetricId | DailyId; value: number };

export type FoodUnit = 'g' | 'ml' | 'piece' | 'scoop';
/** Calories and protein are for `per` units, such as 100 g or 1 piece. */
export type Food = { id: number; name: string; unit: FoodUnit; per: number; kcal: number; protein: number };
/**
 * Calories and protein are copied in when the meal is logged, so correcting or
 * deleting a food later never rewrites past days. foodId is null for a one-off.
 */
export type MealLog = {
  id: number; date: string; foodId: number | null; name: string;
  amount: number | null; unit: FoodUnit | null; kcal: number; protein: number;
};
export type Targets = { water: number; steps: number; protein: number };
/** A plan and the first day it applied to. Editing never changes earlier days. */
export type PlanVersion = { from: string; plan: Plan };
/** A stand-in for one day only, such as when a machine is taken. */
export type Swap = { date: string; plannedId: string; exerciseId: string };

/** everyDays: 0 means the metric is switched off. */
export type MetricSchedule = Record<MetricId, number>;
export type ReminderSettings = { enabled: boolean; hour: number; minute: number };
