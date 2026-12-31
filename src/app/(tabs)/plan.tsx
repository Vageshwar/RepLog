import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { getExercise } from '@/data/library';
import { useStore } from '@/db/store';
import { WEEKDAYS, weekdayIndex } from '@/domain/dates';
import type { PlanDay } from '@/domain/types';
import { Body, Button, Card, H1, H2, Muted, Row, Screen } from '@/ui/kit';
import { C } from '@/ui/theme';

const ACCENT: Record<PlanDay['kind'], string> = { lift: C.blue, cardio: C.green, rest: C.line };

export default function PlanScreen() {
  const { plan, today, save } = useStore();
  const [editing, setEditing] = useState<number | null>(null);
  if (!plan) return null;

  const update = (index: number, day: PlanDay) => save({ plan: plan.map((d, i) => (i === index ? day : d)) });
  const change = (index: number, kind: PlanDay['kind']) =>
    update(
      index,
      kind === 'lift' ? { kind, name: 'Workout', exercises: [] }
        : kind === 'cardio' ? { kind, name: 'Cardio', minutes: 30 }
          : { kind, name: 'Rest' },
    );

  return (
    <Screen>
      <H1>Your week</H1>
      {plan.map((day, i) => (
        <Card key={i} accent={ACCENT[day.kind]}>
          <Row between>
            <View style={{ flex: 1 }}>
              <Muted>{WEEKDAYS[i]}{i === weekdayIndex(today) ? ', today' : ''}</Muted>
              <H2>{day.name}</H2>
            </View>
            <Button kind="quiet" label={editing === i ? 'Done' : 'Edit'} a11y={`${editing === i ? 'Finish editing' : 'Edit'} ${WEEKDAYS[i]}`} onPress={() => setEditing(editing === i ? null : i)} />
          </Row>
          {day.kind === 'cardio' ? <Muted>{day.minutes} minutes</Muted> : null}
          {day.kind === 'lift' ? day.exercises.map((e, j) => (
            <View key={e.exerciseId}>
              <Body>{getExercise(e.exerciseId)?.name ?? e.exerciseId}</Body>
              <Muted>{e.sets} × {e.repMin}–{e.repMax}</Muted>
              {editing === i ? (
                <Row>
                  <Button kind="quiet" label="Swap" a11y={`Swap ${getExercise(e.exerciseId)?.name}`} onPress={() => router.push({ pathname: '/exercises', params: { day: i, replace: j } })} />
                  <Button kind="danger" label="Remove" a11y={`Remove ${getExercise(e.exerciseId)?.name}`} onPress={() => update(i, { ...day, exercises: day.exercises.filter((_, k) => k !== j) })} />
                </Row>
              ) : null}
            </View>
          )) : null}
          {editing === i ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {day.kind === 'lift' ? <Button label="Add exercise" onPress={() => router.push({ pathname: '/exercises', params: { day: i } })} /> : null}
              {(['lift', 'cardio', 'rest'] as const).filter((k) => k !== day.kind).map((k) => (
                <Button key={k} kind="quiet" label={`Make ${k}`} onPress={() => change(i, k)} />
              ))}
            </View>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
