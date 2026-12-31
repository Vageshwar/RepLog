import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LIBRARY, getExercise } from '@/data/library';
import { useStore } from '@/db/store';
import { weekdayIndex } from '@/domain/dates';
import { GOALS } from '@/domain/options';
import { candidates, planOn, withSwaps } from '@/domain/plan';
import type { Exercise } from '@/domain/types';
import { Body, Button, Field, H1, Muted, Row } from '@/ui/kit';
import { C } from '@/ui/theme';

/**
 * Library picker, opened two ways:
 * - `day` (and `replace`) changes the plan: swap that slot, or add when it's absent.
 * - `date` and `planned` pick a stand-in for one day and leave the plan alone.
 */
export default function Exercises() {
  const params = useLocalSearchParams<{ day?: string; replace?: string; date?: string; planned?: string }>();
  const { plan, plans, profile, swaps, savePlan, swapFor } = useStore();
  const { top, bottom } = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const { date, planned } = params;
  const oneDay = date !== undefined && planned !== undefined;
  const dayIndex = oneDay ? weekdayIndex(date) : Number(params.day);
  const day = (oneDay ? planOn(plans, date) : plan)?.[dayIndex];
  const found = day?.kind === 'lift' ? day.exercises.findIndex((e) => e.exerciseId === planned) : -1;
  const slot = oneDay ? found : params.replace === undefined ? null : Number(params.replace);
  const current = day?.kind === 'lift' && slot !== null ? day.exercises[slot] : undefined;

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      // Before any search, a swap suggests the best alternatives for the same muscle.
      const muscle = current && getExercise(current.exerciseId)?.primary[0];
      return muscle && profile ? candidates(LIBRARY, muscle, profile.equipment) : LIBRARY;
    }
    return LIBRARY.filter((e) => {
      const text = `${e.name} ${e.primary.join(' ')} ${e.equipment}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [query, current, profile]);

  if (!plan || !profile || day?.kind !== 'lift') return null;
  const taken = new Set((oneDay ? withSwaps(day.exercises, swaps, date) : day.exercises).map((e) => e.exerciseId));

  const pick = async (exercise: Exercise) => {
    if (oneDay) {
      await swapFor(date, planned, exercise.id);
      return router.back();
    }
    const { sets, repMin, repMax } = current ?? GOALS[profile.goal];
    const next = { exerciseId: exercise.id, sets, repMin, repMax };
    const exercises = slot === null ? [...day.exercises, next] : day.exercises.map((e, i) => (i === slot ? next : e));
    await savePlan(plan.map((d, i) => (i === dayIndex ? { ...day, exercises } : d)));
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: top + 16, paddingHorizontal: 16, gap: 12 }}>
      <Row between>
        <H1 style={{ fontSize: 24, flex: 1 }}>{oneDay ? 'Swap for this day' : current ? 'Swap exercise' : 'Add exercise'}</H1>
        <Button kind="quiet" label="Close" onPress={() => router.back()} />
      </Row>
      <View style={{ height: 72 }}>
        <Field label="Search by name, muscle or equipment" placeholder="dumbbell shoulders" value={query} onChangeText={setQuery} autoCorrect={false} />
      </View>
      <FlatList
        data={results.filter((e) => !taken.has(e.id))}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: bottom + 24 }}
        ListEmptyComponent={<Muted>No match. Try a muscle, like “lats” or “chest”.</Muted>}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => pick(item)}
            style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <Body style={{ fontWeight: '600' }}>{item.name}</Body>
            <Muted>{item.primary.join(', ')} · {item.equipment}</Muted>
          </Pressable>
        )}
      />
    </View>
  );
}
