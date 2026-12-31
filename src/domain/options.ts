import type { EquipmentId, GoalId, Muscle, SplitId } from './types';

export const GOALS: Record<
  GoalId,
  { label: string; blurb: string; sets: number; repMin: number; repMax: number; cardioDays: number }
> = {
  strength: { label: 'Get stronger', blurb: 'Heavy sets of 3–6', sets: 4, repMin: 3, repMax: 6, cardioDays: 0 },
  muscle: { label: 'Build lean muscle', blurb: 'Sets of 8–12', sets: 3, repMin: 8, repMax: 12, cardioDays: 1 },
  fatloss: { label: 'Lose fat, keep muscle', blurb: 'Sets of 8–12 plus cardio', sets: 3, repMin: 8, repMax: 12, cardioDays: 3 },
};

type SplitDay = { name: string; muscles: Muscle[] };

/** muscles: one exercise is picked per entry, so a repeat means a second exercise. */
const PUSH: SplitDay = { name: 'Push', muscles: ['chest', 'shoulders', 'chest', 'shoulders', 'triceps'] };
const PULL: SplitDay = { name: 'Pull', muscles: ['lats', 'middle back', 'lats', 'biceps', 'biceps'] };
const LEGS: SplitDay = { name: 'Legs', muscles: ['quadriceps', 'hamstrings', 'quadriceps', 'glutes', 'calves', 'abdominals'] };
const UPPER: SplitDay = { name: 'Upper', muscles: ['chest', 'middle back', 'shoulders', 'lats', 'triceps', 'biceps'] };
const LOWER: SplitDay = { name: 'Lower', muscles: ['quadriceps', 'hamstrings', 'glutes', 'calves', 'abdominals'] };
const FULL: SplitDay = { name: 'Full body', muscles: ['quadriceps', 'chest', 'middle back', 'hamstrings', 'shoulders', 'abdominals'] };

export const SPLITS: Record<SplitId, { label: string; blurb: string; days: SplitDay[] }> = {
  ppl: { label: 'Push, pull, legs', blurb: '3 lifting days', days: [PUSH, PULL, LEGS] },
  ppl2: { label: 'Push, pull, legs twice', blurb: '6 lifting days', days: [PUSH, PULL, LEGS, PUSH, PULL, LEGS] },
  bro: {
    label: 'One muscle a day',
    blurb: '5 lifting days',
    days: [
      { name: 'Chest', muscles: ['chest', 'chest', 'chest', 'chest'] },
      { name: 'Back', muscles: ['lats', 'middle back', 'lats', 'middle back', 'lower back'] },
      { name: 'Shoulders', muscles: ['shoulders', 'shoulders', 'shoulders', 'traps'] },
      { name: 'Legs', muscles: ['quadriceps', 'hamstrings', 'quadriceps', 'glutes', 'calves'] },
      { name: 'Arms', muscles: ['biceps', 'triceps', 'biceps', 'triceps', 'abdominals'] },
    ],
  },
  upperlower: { label: 'Upper / lower', blurb: '4 lifting days', days: [UPPER, LOWER, UPPER, LOWER] },
  fullbody: { label: 'Full body', blurb: '3 lifting days', days: [FULL, FULL, FULL] },
};

export const EQUIPMENT: Record<EquipmentId, { label: string; allowed: string[] | null }> = {
  gym: { label: 'Full gym', allowed: null },
  dumbbells: { label: 'Dumbbells at home', allowed: ['dumbbell', 'body only'] },
  bodyweight: { label: 'No equipment', allowed: ['body only'] },
};

/** Well-known lifts, best first. The generator prefers these over the long tail of the library. */
export const STAPLES: Partial<Record<Muscle, string[]>> = {
  chest: ['Barbell_Bench_Press_-_Medium_Grip', 'Incline_Dumbbell_Press', 'Cable_Crossover', 'Machine_Bench_Press', 'Dumbbell_Bench_Press', 'Dumbbell_Flyes', 'Pushups', 'Incline_Push-Up'],
  lats: ['Wide-Grip_Lat_Pulldown', 'Pullups', 'Chin-Up'],
  'middle back': ['Bent_Over_Barbell_Row', 'Seated_Cable_Rows', 'One-Arm_Dumbbell_Row', 'Bent_Over_Two-Dumbbell_Row'],
  shoulders: ['Standing_Military_Press', 'Side_Lateral_Raise', 'Face_Pull', 'Dumbbell_Shoulder_Press', 'Seated_Bent-Over_Rear_Delt_Raise', 'Handstand_Push-Ups'],
  triceps: ['Triceps_Pushdown', 'EZ-Bar_Skullcrusher', 'Standing_Dumbbell_Triceps_Extension', 'Bench_Dips'],
  biceps: ['Barbell_Curl', 'Hammer_Curls', 'Dumbbell_Bicep_Curl'],
  quadriceps: ['Barbell_Squat', 'Leg_Press', 'Leg_Extensions', 'Dumbbell_Lunges', 'Bodyweight_Squat', 'Bodyweight_Walking_Lunge'],
  hamstrings: ['Romanian_Deadlift', 'Lying_Leg_Curls', 'Stiff-Legged_Dumbbell_Deadlift'],
  glutes: ['Barbell_Hip_Thrust', 'Single_Leg_Glute_Bridge', 'Butt_Lift_Bridge'],
  calves: ['Standing_Calf_Raises', 'Seated_Calf_Raise', 'Standing_Dumbbell_Calf_Raise'],
  abdominals: ['Hanging_Leg_Raise', 'Cable_Crunch', 'Crunches', 'Dead_Bug'],
  traps: ['Barbell_Shrug', 'Dumbbell_Shrug'],
  'lower back': ['Hyperextensions_Back_Extensions', 'Superman'],
};
