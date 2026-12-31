import type { Food, FoodUnit, MealLog, Profile, Targets } from './types';

export const UNITS: Record<FoodUnit, { label: string; per: number }> = {
  g: { label: 'Grams', per: 100 },
  ml: { label: 'Millilitres', per: 100 },
  piece: { label: 'Pieces', per: 1 },
  scoop: { label: 'Scoops', per: 1 },
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Calories and protein in `amount` units of a food. */
export const portion = (food: Pick<Food, 'per' | 'kcal' | 'protein'>, amount: number) => ({
  kcal: Math.round((food.kcal / food.per) * amount),
  protein: round1((food.protein / food.per) * amount),
});

export const formatAmount = (amount: number, unit: FoodUnit) =>
  unit === 'g' || unit === 'ml' ? `${amount} ${unit}` : `${amount} ${unit}${amount === 1 ? '' : 's'}`;

export const dayTotals = (meals: MealLog[]) => ({
  kcal: Math.round(meals.reduce((sum, m) => sum + m.kcal, 0)),
  protein: round1(meals.reduce((sum, m) => sum + m.protein, 0)),
});

/**
 * Starting points the user can change. Protein is 1.6 g per kg, a common figure for
 * people who lift, taken on the goal weight so it isn't inflated by weight to be lost.
 */
export const defaultTargets = (profile: Pick<Profile, 'startWeightKg' | 'goalWeightKg'>): Targets => ({
  water: 2500,
  steps: 8000,
  protein: Math.round((Math.min(profile.goalWeightKg ?? profile.startWeightKg, profile.startWeightKg) * 1.6) / 5) * 5,
});

/** The lowest weight in the healthy adult range (BMI 18.5) for a height. */
export const healthyMinimumKg = (heightCm: number) => Math.ceil(18.5 * (heightCm / 100) ** 2);
