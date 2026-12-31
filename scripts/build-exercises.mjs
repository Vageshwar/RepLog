// Regenerates src/data/exercises.json from the public-domain free-exercise-db.
// Images are left out on purpose: their copyright status upstream is unclear.
import { writeFileSync } from 'node:fs';

const SOURCE =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`Download failed: ${res.status}`);

const out = (await res.json())
  .filter((e) => (e.category !== 'stretching' || e.id === 'Superman') && e.primaryMuscles.length > 0)
  .map((e) => ({
    id: e.id,
    name: e.name,
    category: e.category,
    level: e.level,
    mechanic: e.mechanic ?? null,
    equipment: e.equipment ?? 'other',
    primary: e.primaryMuscles,
    secondary: e.secondaryMuscles,
    instructions: e.instructions,
  }));
writeFileSync(new URL('../src/data/exercises.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`Wrote ${out.length} exercises`);
