import { StyleSheet, View } from 'react-native';
import { getExercise } from '@/data/library';
import { useStore } from '@/db/store';
import { pretty } from '@/domain/dates';
import { getInsights, weekProgress, type Insight } from '@/domain/insights';
import { METRICS, METRIC_IDS } from '@/domain/reminders';
import type { MetricId } from '@/domain/types';
import { Body, Card, H1, H2, Muted, Row, Screen } from '@/ui/kit';
import { C } from '@/ui/theme';

const TONE: Record<Insight['tone'], string> = { good: C.green, nudge: C.yellow, warn: C.red };

function Trend({ id }: { id: MetricId }) {
  const points = useStore().metrics.filter((m) => m.metric === id).slice(-21);
  if (points.length === 0) return null;
  const { label, unit } = METRICS[id];
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo || 1;
  const last = points[points.length - 1];
  const change = Math.round((last.value - points[0].value) * 10) / 10;
  return (
    <Card>
      <Row between>
        <H2>{label}</H2>
        <H2>{last.value} {unit}</H2>
      </Row>
      {points.length > 1 ? (
        <>
          <View style={s.chart} accessible accessibilityLabel={`${label} from ${points[0].value} to ${last.value} ${unit}`}>
            {points.map((p) => (
              <View key={p.date} style={s.column}>
                <View style={[s.dot, { bottom: ((p.value - lo) / span) * 52 }]} />
              </View>
            ))}
          </View>
          <Muted>{change === 0 ? 'No change' : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)} ${unit}`} since {pretty(points[0].date)}</Muted>
        </>
      ) : (
        <Muted>Log it again to see a trend.</Muted>
      )}
    </Card>
  );
}

export default function Progress() {
  const { profile, plan, sets, cardio, metrics, today } = useStore();
  if (!profile || !plan) return null;
  const insights = getInsights({ today, profile, plan, sets, cardio, metrics, exercise: getExercise });
  const week = weekProgress({ today, plan, sets, cardio });
  return (
    <Screen>
      <H1>Progress</H1>
      <Body>{week.done} of {week.planned} sessions this week</Body>
      {insights.length > 0 ? (
        insights.map((i) => (
          <Card key={i.id} accent={TONE[i.tone]}>
            <H2>{i.title}</H2>
            <Muted>{i.body}</Muted>
          </Card>
        ))
      ) : (
        <Card><Muted>Insights show up after about two weeks of weigh-ins, or three sessions of the same lift.</Muted></Card>
      )}
      {METRIC_IDS.map((id) => <Trend key={id} id={id} />)}
    </Screen>
  );
}

const s = StyleSheet.create({
  chart: { flexDirection: 'row', height: 60, borderBottomWidth: 1, borderBottomColor: C.line },
  column: { flex: 1, alignItems: 'center' },
  dot: { position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: C.blue },
});
