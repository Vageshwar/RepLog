import { useState } from 'react';
import { LIBRARY } from '@/data/library';
import { useStore } from '@/db/store';
import { isValidKey } from '@/domain/dates';
import { EQUIPMENT, GOALS, SPLITS } from '@/domain/options';
import { buildPlan } from '@/domain/plan';
import type { EquipmentId, GoalId, SplitId } from '@/domain/types';
import { pickBackup } from '@/ui/backup';
import { GoalNote } from '@/ui/GoalNote';
import { Body, Button, Choices, Field, H1, H2, Muted, Row, Screen, parseNumber } from '@/ui/kit';
import { C } from '@/ui/theme';

const options = <T extends string>(from: Record<T, { label: string; blurb?: string }>) =>
  (Object.keys(from) as T[]).map((id) => ({ id, label: from[id].label, blurb: from[id].blurb }));

export default function Welcome() {
  const { save, savePlan, setMetric, restore, today } = useStore();
  const [name, setName] = useState('');
  const [goal, setGoal] = useState<GoalId>('fatloss');
  const [split, setSplit] = useState<SplitId>('ppl');
  const [equipment, setEquipment] = useState<EquipmentId>('gym');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [target, setTarget] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const startWeightKg = parseNumber(weight);
    const goalWeightKg = target.trim() === '' ? null : parseNumber(target);
    const goalDate = date.trim() === '' ? null : date.trim();
    if (!startWeightKg || startWeightKg < 25 || startWeightKg > 350) return setError('Enter your weight in kg, like 72.5.');
    if (target.trim() !== '' && (!goalWeightKg || goalWeightKg < 25 || goalWeightKg > 350)) {
      return setError('Enter a goal weight in kg, or leave it empty.');
    }
    const heightCm = height.trim() === '' ? null : parseNumber(height);
    if (height.trim() !== '' && (!heightCm || heightCm < 100 || heightCm > 250)) {
      return setError('Enter your height in cm, like 170, or leave it empty.');
    }
    if (goalDate && (!isValidKey(goalDate) || goalDate <= today)) {
      return setError('Enter a future date like 2027-06-30, or leave it empty.');
    }
    setError(null);
    await setMetric('weight', startWeightKg);
    await savePlan(buildPlan(LIBRARY, { goal, split, equipment }));
    // Last, because a saved profile is what moves the app on from this screen.
    await save({ profile: { name: name.trim(), goal, split, equipment, heightCm, startWeightKg, goalWeightKg, goalDate } });
  };

  return (
    <Screen>
      <H1>Set up your training</H1>
      <Body>Pick a goal and a split and you get a full week to start from. You can change all of it later.</Body>
      <Row><Field label="Name (optional)" value={name} onChangeText={setName} autoComplete="given-name" /></Row>
      <H2>Goal</H2>
      <Choices value={goal} options={options(GOALS)} onChange={setGoal} />
      <H2>Split</H2>
      <Choices value={split} options={options(SPLITS)} onChange={setSplit} />
      <H2>Equipment</H2>
      <Choices value={equipment} options={options(EQUIPMENT)} onChange={setEquipment} />
      <H2>Body</H2>
      <Row><Field label="Height (optional)" suffix="cm" value={height} onChangeText={setHeight} keyboardType="decimal-pad" /></Row>
      <Row>
        <Field label="Weight now" suffix="kg" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
        <Field label="Goal weight (optional)" suffix="kg" value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
      </Row>
      <GoalNote height={parseNumber(height)} goal={parseNumber(target)} />
      <Row><Field label="Target date (optional)" placeholder="YYYY-MM-DD" value={date} onChangeText={setDate} /></Row>
      {error ? <Body accessibilityLiveRegion="polite" style={{ color: C.red }}>{error}</Body> : null}
      <Button label="Build my week" onPress={submit} />
      <Muted>Everything stays on this phone.</Muted>
      <Button
        kind="quiet"
        label="Restore a backup instead"
        onPress={() => pickBackup(restore).catch((e: Error) => setError(e.message))}
      />
    </Screen>
  );
}
