import { useState } from 'react';
import { Switch, View } from 'react-native';
import { useStore } from '@/db/store';
import { isValidKey } from '@/domain/dates';
import { METRICS, METRIC_IDS } from '@/domain/reminders';
import type { Targets } from '@/domain/types';
import { askPermission } from '@/notifications';
import { pickBackup, shareBackup } from '@/ui/backup';
import { GoalNote } from '@/ui/GoalNote';
import { Body, Button, Card, Field, H1, H2, Muted, Row, Screen, parseNumber } from '@/ui/kit';
import { C } from '@/ui/theme';

const FREQUENCY = [
  { days: 1, label: 'Daily' },
  { days: 7, label: 'Weekly' },
  { days: 14, label: 'Every 2 weeks' },
  { days: 0, label: 'Off' },
];

const clock = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

function ProfileCard() {
  const { profile, save, today } = useStore();
  const [height, setHeight] = useState(String(profile?.heightCm ?? ''));
  const [goal, setGoal] = useState(String(profile?.goalWeightKg ?? ''));
  const [date, setDate] = useState(profile?.goalDate ?? '');
  if (!profile) return null;
  const optional = (text: string, min: number, max: number) => {
    if (text.trim() === '') return null;
    const n = parseNumber(text);
    return n !== null && n >= min && n <= max ? n : undefined;
  };
  const heightCm = optional(height, 100, 250);
  const goalWeightKg = optional(goal, 25, 350);
  const goalDate = date.trim() === '' ? null : isValidKey(date.trim()) && date.trim() > today ? date.trim() : undefined;
  const ok = heightCm !== undefined && goalWeightKg !== undefined && goalDate !== undefined;
  return (
    <Card>
      <H2>You</H2>
      <Row>
        <Field label="Height" suffix="cm" value={height} onChangeText={setHeight} keyboardType="decimal-pad" />
        <Field label="Goal weight" suffix="kg" value={goal} onChangeText={setGoal} keyboardType="decimal-pad" />
      </Row>
      <GoalNote height={heightCm ?? null} goal={goalWeightKg ?? null} />
      <Row><Field label="Target date" placeholder="YYYY-MM-DD" value={date} onChangeText={setDate} /></Row>
      <Button label="Save details" disabled={!ok} onPress={() => ok && save({ profile: { ...profile, heightCm, goalWeightKg, goalDate } })} />
    </Card>
  );
}

function TargetsCard() {
  const { targets, save } = useStore();
  const [protein, setProtein] = useState(String(targets.protein));
  const [water, setWater] = useState(String(targets.water));
  const [steps, setSteps] = useState(String(targets.steps));
  const next = { protein: parseNumber(protein), water: parseNumber(water), steps: parseNumber(steps) };
  const ok = !!next.protein && next.protein <= 400 && !!next.water && next.water <= 10000 && !!next.steps && next.steps <= 100000;
  return (
    <Card>
      <H2>Daily targets</H2>
      <Row>
        <Field label="Protein, g" value={protein} onChangeText={setProtein} keyboardType="number-pad" />
        <Field label="Water, ml" value={water} onChangeText={setWater} keyboardType="number-pad" />
        <Field label="Steps" value={steps} onChangeText={setSteps} keyboardType="number-pad" />
      </Row>
      <Button label="Save targets" disabled={!ok} onPress={() => ok && save({ targets: next as Targets })} />
    </Card>
  );
}

export default function Settings() {
  const { reminder, schedule, save, eraseAll, backup, restore } = useStore();
  const [note, setNote] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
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
      <ProfileCard />
      <TargetsCard />
      <Card>
        <Row between>
          <H2>Evening reminder</H2>
          <Switch testID="reminder-switch" accessibilityLabel="Evening reminder" value={reminder.enabled} onValueChange={toggle} trackColor={{ true: C.blue }} />
        </Row>
        <Muted>You only hear about what is missing that day. No message if everything is logged. Your phone may deliver it up to an hour late to save battery.</Muted>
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
        <H2>Backup</H2>
        <Muted>Your logs are only on this phone. Save a copy to Drive or send it to yourself now and then.</Muted>
        <Button
          label="Save a backup"
          onPress={() => {
            setNote(null);
            backup().then(shareBackup).catch((e: Error) => setNote(e.message));
          }}
        />
        {restoring ? (
          <>
            <Body>Restoring replaces everything in the app now.</Body>
            <Row>
              <Button
                kind="danger"
                label="Choose file"
                onPress={() =>
                  pickBackup(restore)
                    .then((done) => {
                      setRestoring(false);
                      if (done) setNote('Backup restored.');
                    })
                    .catch((e: Error) => setNote(e.message))
                }
              />
              <Button kind="quiet" label="Cancel" onPress={() => setRestoring(false)} />
            </Row>
          </>
        ) : (
          <Button kind="quiet" label="Restore a backup" onPress={() => setRestoring(true)} />
        )}
        {note ? <Body accessibilityLiveRegion="polite">{note}</Body> : null}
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
