import { healthyMinimumKg } from '@/domain/food';
import { Body } from './kit';
import { C } from './theme';

/** Warns about a goal below the healthy range. It informs; it doesn't block. */
export function GoalNote({ height, goal }: { height: number | null; goal: number | null }) {
  if (!height || !goal || height < 100 || height > 250) return null;
  const min = healthyMinimumKg(height);
  if (goal >= min) return null;
  return <Body style={{ color: C.red }}>That goal is below the healthy range for your height, which starts at about {min} kg.</Body>;
}
