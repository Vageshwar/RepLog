import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { getExercise } from '@/data/library';
import { useStore } from '@/db/store';
import { weekdayIndex } from '@/domain/dates';
import { planOn, withSwaps } from '@/domain/plan';
import { METRICS, dueMetrics } from '@/domain/reminders';
import type { MetricId, PlannedExercise, SetLog } from '@/domain/types';
import { DateBar } from '@/ui/DateBar';
import { Body, Button, Card, Field, H1, H2, Muted, Row, Screen, parseNumber } from '@/ui/kit';
import { C } from '@/ui/theme';

/** One plate per set. It fills in when the set is logged; tap a filled plate to undo it. */
function Plates({ sets, planned }: { sets: SetLog[]; planned: number }) {
  const { removeSet } = useStore();
  const empty = Math.max(0, planned - sets.length);
  return (
    <View style={s.plates}>
      {sets.map((x) => (
        <Pressable
          key={x.id}
          accessibilityRole="button"
          accessibilityLabel={`${x.weightKg} kilos for ${x.reps} reps. Remove this set`}
          onPress={() => removeSet(x.id)}
          style={[s.plate, s.plateDone]}>
          <Text style={s.plateReps}>{x.reps}</Text>
          <Text style={s.plateKg}>{x.weightKg > 0 ? `${x.weightKg} kg` : 'reps'}</Text>
        </Pressable>
      ))}
      {Array.from({ length: empty }, (_, i) => <View key={`e${i}`} style={s.plate} />)}
    </View>
  );
}

/** The dataset's photos have unclear rights, so we send people to an image search instead. */
const showMe = (name: string) =>
  Linking.openURL(`https://www.google.com/search?udm=2&q=${encodeURIComponent(`${name} gym exercise`)}`);

function Lift({ item }: { item: PlannedExercise & { plannedId: string } }) {
  const { sets, date, addSet, swapFor } = useStore();
  const exercise = getExercise(item.exerciseId);
  const mine = sets.filter((x) => x.exerciseId === item.exerciseId);
  const done = mine.filter((x) => x.date === date);
  const previous = mine.filter((x) => x.date < date);
  const lastDate = previous.at(-1)?.date;
  const last = previous.filter((x) => x.date === lastDate);
  const swapped = item.exerciseId !== item.plannedId;
  const bodyweight = exercise?.equipment === 'body only';

  const [weight, setWeight] = useState(() => String((done.at(-1) ?? last.at(-1))?.weightKg || ''));
  const [reps, setReps] = useState('');
  const [open, setOpen] = useState(false);
  const kg = weight.trim() === '' && bodyweight ? 0 : parseNumber(weight);
  const count = parseNumber(reps);
  const valid = kg !== null && kg <= 1000 && count !== null && Number.isInteger(count) && count > 0 && count <= 200;

  return (
    <Card>
      <View>
          <H2>{exercise?.name ?? item.exerciseId}</H2>
          {swapped ? <Muted>Instead of {getExercise(item.plannedId)?.name}, this day only</Muted> : null}
          <Muted>
            {item.sets} sets of {item.repMin}–{item.repMax}
            {last.length > 0 ? `. Last time ${last.map((x) => (x.weightKg > 0 ? `${x.weightKg}×${x.reps}` : x.reps)).join(', ')}` : ''}
          </Muted>
      </View>
      <View style={s.actions}>
        <Button kind="quiet" label={open ? 'Hide steps' : 'Steps'} a11y={`Steps for ${exercise?.name}`} onPress={() => setOpen(!open)} />
        <Button kind="quiet" label="Show me" a11y={`Show me photos of ${exercise?.name}`} onPress={() => showMe(exercise?.name ?? '')} />
        {swapped ? (
          <Button kind="quiet" label="Undo swap" onPress={() => swapFor(date, item.plannedId, item.plannedId)} />
        ) : (
          <Button kind="quiet" label="Swap" a11y={`Swap ${exercise?.name} for this day`} onPress={() => router.push({ pathname: '/exercises', params: { date, planned: item.plannedId } })} />
        )}
      </View>
      {open ? exercise?.instructions.map((line, i) => <Muted key={i}>{i + 1}. {line}</Muted>) : null}
      <Plates sets={done} planned={item.sets} />
      <View style={s.entry}>
        <Field label={bodyweight ? 'Added kg' : 'Weight, kg'} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
        <Field label="Reps" value={reps} onChangeText={setReps} keyboardType="number-pad" />
        <Button
          label="Log set"
          disabled={!valid}
          onPress={async () => {
            if (kg === null || count === null) return;
            await addSet(item.exerciseId, kg, count);
            setReps('');
          }}
        />
      </View>
    </Card>
  );
}

function Metric({ id }: { id: MetricId }) {
  const { setMetric } = useStore();
  const [text, setText] = useState('');
  const value = parseNumber(text);
  return (
    <View style={s.entry}>
      <Field label={METRICS[id].label} suffix={METRICS[id].unit} value={text} onChangeText={setText} keyboardType="decimal-pad" />
      <Button label="Save" a11y={`Save ${METRICS[id].label}`} disabled={!value || value > 400} onPress={() => value && setMetric(id, value)} />
    </View>
  );
}

function Cardio({ target }: { target: number }) {
  const { cardio, date, setCardio } = useStore();
  const logged = cardio.find((c) => c.date === date)?.minutes;
  const [text, setText] = useState(String(target));
  const value = parseNumber(text);
  if (logged) {
    return (
      <Card accent={C.green}>
        <Row between>
          <Body>{logged} minutes of cardio done</Body>
          <Button kind="quiet" label="Undo" onPress={() => setCardio(0)} />
        </Row>
      </Card>
    );
  }
  return (
    <Card>
      <Body>Aim for {target} minutes. Incline walking, cycling and rowing all count.</Body>
      <View style={s.entry}>
        <Field label="Minutes" value={text} onChangeText={setText} keyboardType="number-pad" />
        <Button label="Log cardio" disabled={!value || !Number.isInteger(value) || value > 600} onPress={() => value && setCardio(value)} />
      </View>
    </Card>
  );
}

export default function Today() {
  const { plans, swaps, date, schedule, metrics } = useStore();
  const day = planOn(plans, date)?.[weekdayIndex(date)];
  const due = dueMetrics(date, { schedule, metrics });
  return (
    <Screen>
      <View>
        <DateBar />
        <H1>{day?.name ?? 'Rest'}</H1>
      </View>
      {due.length > 0 ? (
        <Card accent={C.yellow}>
          <H2>Time to measure</H2>
          {due.map((id) => <Metric key={`${date}-${id}`} id={id} />)}
        </Card>
      ) : null}
      {day?.kind === 'lift' ? withSwaps(day.exercises, swaps, date).map((e) => <Lift key={`${date}-${e.exerciseId}`} item={e} />) : null}
      {day?.kind === 'cardio' ? <Cardio key={date} target={day.minutes} /> : null}
      {day?.kind === 'rest' ? <Card><Body>Nothing to lift. A walk is plenty.</Body></Card> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -14 },
  entry: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  plates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  plate: { width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderStyle: 'dashed', borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  plateDone: { backgroundColor: C.blue, borderColor: C.blue, borderStyle: 'solid' },
  plateReps: { color: '#FFF', fontSize: 18, lineHeight: 20, fontWeight: '800' },
  plateKg: { color: '#FFF', fontSize: 11 },
});
