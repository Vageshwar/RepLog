import { useState } from 'react';
import { Switch, View } from 'react-native';
import { useStore } from '@/db/store';
import { METRICS, METRIC_IDS } from '@/domain/reminders';
import { askPermission } from '@/notifications';
import { Body, Button, Card, Field, H1, H2, Muted, Row, Screen } from '@/ui/kit';
import { C } from '@/ui/theme';

const FREQUENCY = [
  { days: 1, label: 'Daily' },
  { days: 7, label: 'Weekly' },
  { days: 14, label: 'Every 2 weeks' },
  { days: 0, label: 'Off' },
];

const clock = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

export default function Settings() {
  const { reminder, schedule, save, eraseAll } = useStore();
  const [time, setTime] = useState(clock(reminder.hour, reminder.minute));
  const [blocked, setBlocked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time.trim());

  const toggle = async (enabled: boolean) => {
    const allowed = !enabled || (await askPermission());
    setBlocked(!allowed);
    if (allowed) await save({ reminder: { ...reminder, enabled } });
  };

  return (
    <Screen>
      <H1>Settings</H1>
      <Card>
        <Row between>
          <H2>Evening reminder</H2>
          <Switch testID="reminder-switch" accessibilityLabel="Evening reminder" value={reminder.enabled} onValueChange={toggle} trackColor={{ true: C.blue }} />
        </Row>
        <Muted>You only hear about what is missing that day. No message if everything is logged.</Muted>
        {blocked ? <Body style={{ color: C.red }}>Notifications are blocked. Allow them for RepLog in your phone settings.</Body> : null}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <Field label="Time, 24 hour" value={time} onChangeText={setTime} placeholder="21:00" />
          <Button
            label="Save time"
            disabled={!match}
            onPress={() => match && save({ reminder: { ...reminder, hour: Number(match[1]), minute: Number(match[2]) } })}
          />
        </View>
      </Card>
      <Card>
        <H2>How often to measure</H2>
        {METRIC_IDS.map((id) => {
          const at = FREQUENCY.findIndex((f) => f.days === schedule[id]);
          const next = FREQUENCY[(at + 1) % FREQUENCY.length];
          return (
            <Row key={id} between>
              <Body>{METRICS[id].label}</Body>
              <Button
                kind="quiet"
                label={FREQUENCY[at]?.label ?? `Every ${schedule[id]} days`}
                a11y={`${METRICS[id].label}: ${FREQUENCY[at]?.label}. Change to ${next.label}`}
                onPress={() => save({ schedule: { ...schedule, [id]: next.days } })}
              />
            </Row>
          );
        })}
      </Card>
      <Card>
        <H2>Start over</H2>
        <Muted>Erases your plan and every log on this phone. This can&apos;t be undone.</Muted>
        {confirming ? (
          <Row>
            <Button kind="danger" label="Erase everything" onPress={eraseAll} />
            <Button kind="quiet" label="Keep my data" onPress={() => setConfirming(false)} />
          </Row>
        ) : (
          <Button kind="danger" label="Erase and set up again" onPress={() => setConfirming(true)} />
        )}
      </Card>
    </Screen>
  );
}
