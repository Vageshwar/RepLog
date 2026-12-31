import type { Exercise } from '@/domain/types';
import data from './exercises.json';

export const LIBRARY = data as Exercise[];
const BY_ID = new Map(LIBRARY.map((e) => [e.id, e]));
export const getExercise = (id: string) => BY_ID.get(id);
