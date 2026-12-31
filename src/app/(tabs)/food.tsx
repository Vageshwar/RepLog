import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { useStore } from '@/db/store';
import { UNITS, dayTotals, formatAmount, portion } from '@/domain/food';
import type { DailyId, Food, FoodUnit } from '@/domain/types';
import { DateBar } from '@/ui/DateBar';
import { Body, Button, Card, Chips, Field, H1, H2, Muted, Row, Screen, parseNumber } from '@/ui/kit';
import { C } from '@/ui/theme';

const UNIT_OPTIONS = (Object.keys(UNITS) as FoodUnit[]).map((id) => ({ id, label: UNITS[id].label }));

function useDaily(id: DailyId) {
  const { metrics, date } = useStore();
  return metrics.find((m) => m.metric === id && m.date === date)?.value;
}

function Bar({ value, target }: { value: number; target: number }) {
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: C.line, overflow: 'hidden' }}>
      <View style={{ height: 8, width: `${Math.min(100, (value / target) * 100)}%`, backgroundColor: value >= target ? C.green : C.blue }} />
    </View>
  );
}

function Water() {
  const { addWater, targets } = useStore();
  const ml = useDaily('water') ?? 0;
  return (
    <Card>
      <Row between><H2>Water</H2><Muted>{ml} of {targets.water} ml</Muted></Row>
      <Bar value={ml} target={targets.water} />
      <Row>
        <Button label="+250 ml" onPress={() => addWater(250)} />
        <Button label="+500 ml" onPress={() => addWater(500)} />
        <Button kind="quiet" label="−250" a11y="Take off 250 ml" disabled={ml === 0} onPress={() => addWater(-250)} />
      </Row>
    </Card>
  );
}

function Steps() {
  const { setMetric, targets } = useStore();
  const steps = useDaily('steps');
  const [text, setText] = useState('');
  const value = parseNumber(text);
  return (
    <Card>
      <Row between><H2>Steps</H2><Muted>{steps ?? 0} of {targets.steps}</Muted></Row>
      <Bar value={steps ?? 0} target={targets.steps} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
        <Field label="Total so far" value={text} onChangeText={setText} keyboardType="number-pad" />
        <Button
          label="Save"
          a11y="Save steps"
          disabled={value === null || !Number.isInteger(value) || value > 200000}
          onPress={async () => {
            if (value === null) return;
            await setMetric('steps', value);
            setText('');
          }}
        />
      </View>
    </Card>
  );
}

function SavedFood({ food }: { food: Food }) {
  const { addMeal, removeFood, meals } = useStore();
  const last = meals.findLast((m) => m.foodId === food.id)?.amount;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(String(last ?? food.per));
  const amount = parseNumber(text);
  const ok = !!amount && amount <= 5000;
  const now = ok ? portion(food, amount) : null;
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 4 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 48, justifyContent: 'center' }}>
        <Body style={{ fontWeight: '600' }}>{food.name}</Body>
        <Muted>{formatAmount(food.per, food.unit)}: {food.protein} g protein, {food.kcal} kcal</Muted>
      </Pressable>
      {open ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <Field label="How much" suffix={food.unit} value={text} onChangeText={setText} keyboardType="decimal-pad" />
            <Button
              label="Log"
              a11y={`Log ${food.name}`}
              disabled={!ok}
              onPress={async () => {
                if (!ok || !now) return;
                await addMeal({ foodId: food.id, name: food.name, amount, unit: food.unit, ...now });
                setOpen(false);
              }}
            />
          </View>
          <Row between>
            <Muted>{now ? `${now.protein} g protein, ${now.kcal} kcal` : 'Enter an amount'}</Muted>
            <Button kind="danger" label="Delete food" a11y={`Delete ${food.name} from your foods`} onPress={() => removeFood(food.id)} />
          </Row>
        </>
      ) : null}
    </View>
  );
}

function NewFood() {
  const { addFood, addMeal } = useStore();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<FoodUnit>('g');
  const [amountText, setAmount] = useState('100');
  const [kcalText, setKcal] = useState('');
  const [proteinText, setProtein] = useState('');
  const [keep, setKeep] = useState(true);

  const amount = parseNumber(amountText);
  const kcal = parseNumber(kcalText);
  const protein = proteinText.trim() === '' ? 0 : parseNumber(proteinText);
  const ok = name.trim() !== '' && !!amount && amount <= 5000 && kcal !== null && kcal <= 10000 && protein !== null && protein <= 1000;

  const submit = async (log: boolean) => {
    if (!ok) return;
    const label = name.trim();
    const foodId = keep || !log ? await addFood({ name: label, unit, per: amount, kcal, protein }) : null;
    if (log) await addMeal({ foodId, name: label, amount, unit, kcal, protein });
    setName('');
    setKcal('');
    setProtein('');
  };

  return (
    <Card>
      <H2>Something else</H2>
      <Row><Field label="Food name" placeholder="Rice and dal" value={name} onChangeText={setName} /></Row>
      <Chips value={unit} options={UNIT_OPTIONS} onChange={(u) => { setUnit(u); setAmount(String(UNITS[u].per)); }} />
      <Row>
        <Field label="Amount" suffix={unit} value={amountText} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Field label="Calories" value={kcalText} onChangeText={setKcal} keyboardType="decimal-pad" />
        <Field label="Protein, g" value={proteinText} onChangeText={setProtein} keyboardType="decimal-pad" />
      </Row>
      <Muted>Give the numbers for the amount above. A saved food scales to any amount.</Muted>
      <Row between>
        <Body>Add to my foods</Body>
        <Switch accessibilityLabel="Add to my foods" value={keep} onValueChange={setKeep} trackColor={{ true: C.blue }} />
      </Row>
      <Row>
        <Button label="Log it" disabled={!ok} onPress={() => submit(true)} />
        <Button kind="quiet" label="Save without logging" disabled={!ok} onPress={() => submit(false)} />
      </Row>
    </Card>
  );
}

export default function FoodScreen() {
  const { date, meals, foods, targets, removeMeal } = useStore();
  const eaten = meals.filter((m) => m.date === date);
  const total = dayTotals(eaten);
  return (
    <Screen>
      <View>
        <DateBar />
        <H1>Food and water</H1>
      </View>
      <Card>
        <Row between><H2>Protein</H2><Muted>{total.protein} of {targets.protein} g</Muted></Row>
        <Bar value={total.protein} target={targets.protein} />
        <Muted>{eaten.length === 0 ? 'Nothing logged yet.' : `${total.kcal} kcal logged`}</Muted>
        {eaten.map((m) => (
          <Row key={m.id} between>
            <View style={{ flex: 1 }}>
              <Body>{m.name}{m.amount !== null && m.unit !== null ? `, ${formatAmount(m.amount, m.unit)}` : ''}</Body>
              <Muted>{m.protein} g protein, {m.kcal} kcal</Muted>
            </View>
            <Button kind="danger" label="Remove" a11y={`Remove ${m.name}`} onPress={() => removeMeal(m.id)} />
          </Row>
        ))}
      </Card>
      <Water />
      <Steps key={`steps-${date}`} />
      {foods.length > 0 ? (
        <Card>
          <H2>My foods</H2>
          {foods.map((f) => <SavedFood key={f.id} food={f} />)}
        </Card>
      ) : null}
      <NewFood />
    </Screen>
  );
}
