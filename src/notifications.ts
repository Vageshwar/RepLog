import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { fromKey, toKey } from '@/domain/dates';
import { planReminders } from '@/domain/reminders';
import type { CardioLog, MealLog, MetricLog, MetricSchedule, PlanVersion, ReminderSettings, SetLog } from '@/domain/types';

const CHANNEL = 'daily-log';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function askPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Daily log reminder',
      // eslint-disable-next-line import/namespace -- a real export; the rule can't follow it
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  return (await Notifications.requestPermissionsAsync()).granted;
}

type Input = {
  plans: PlanVersion[];
  reminder: ReminderSettings;
  schedule: MetricSchedule;
  sets: SetLog[];
  cardio: CardioLog[];
  metrics: MetricLog[];
  meals: MealLog[];
};

async function replan({ reminder, ...logs }: Input) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (logs.plans.length === 0 || !reminder.enabled) return;
  const now = new Date();
  const upcoming = planReminders(
    { date: toKey(now), hour: now.getHours(), minute: now.getMinutes() },
    reminder,
    logs,
  );
  for (const { date, body } of upcoming) {
    const when = fromKey(date);
    when.setHours(reminder.hour, reminder.minute, 0, 0);
    await Notifications.scheduleNotificationAsync({
      content: { title: 'RepLog', body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
    });
  }
}

// Logging several sets quickly triggers several replans. Run them one at a time,
// so a cancel from one can't interleave with the scheduling of another.
let queue: Promise<void> = Promise.resolve();
export function syncReminders(input: Input): Promise<void> {
  if (Platform.OS === 'web') return Promise.resolve();
  const next = queue.then(() => replan(input));
  queue = next.catch(() => {});
  return next;
}
