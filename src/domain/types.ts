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
export type MetricLog = { date: string; metric: MetricId; value: number };

/** everyDays: 0 means the metric is switched off. */
export type MetricSchedule = Record<MetricId, number>;
export type ReminderSettings = { enabled: boolean; hour: number; minute: number };
