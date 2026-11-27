import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { PlannedReminder } from '@shared/week';
import { t } from '@/i18n';

/**
 * Local, on-device task reminders for the children's tablets.
 *
 * The app plans the next 28 days (`planReminders`): only Sunday–Thursday, only tasks with a
 * reminder time, never on excused days. Each reminder is a one-off notification at that date
 * and time on the tablet's clock, so they work without internet. The plan is rebuilt whenever
 * the child's app is open and tasks or excused days change. Never used for anything negative.
 */
export const REMINDER_DAYS_AHEAD = 28;
const CHANNEL_ID = 'tidy-reminders';
const EXACT_ASKED_KEY = 'exact-alarm-permission-asked';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** "YYYY-MM-DD" + "HH:MM" on the device's local clock (the tablets use Israel time). */
function localDateTime(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

/**
 * Asks once (on first setup, when a parent is holding the tablet) for "Alarms & reminders",
 * so Android delivers reminders on the minute. Without it they can arrive a few minutes late.
 */
async function askExactAlarmsOnce() {
  if (Platform.OS !== 'android') return;
  try {
    const status = await Notifications.getExactAlarmPermissionsAsync();
    if (status.granted || (await AsyncStorage.getItem(EXACT_ASKED_KEY))) return;
    await AsyncStorage.setItem(EXACT_ASKED_KEY, '1');
    await Notifications.requestExactAlarmPermissionsAsync();
  } catch {
    // Older Android versions don't need it; reminders still work.
  }
}

/** Replaces all scheduled reminders with `plan`. Idempotent. */
export async function scheduleReminderPlan(plan: PlannedReminder[]): Promise<'scheduled' | 'no-permission' | 'nothing-to-remind'> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = Date.now();
  const upcoming = plan.filter((r) => localDateTime(r.date, r.time).getTime() > now + 30_000);
  if (upcoming.length === 0) return 'nothing-to-remind';

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t('reminderChannel'),
      importance: AndroidImportance.DEFAULT, // sound, no intrusive heads-up
      sound: 'default',
      vibrationPattern: [0, 150],
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return 'no-permission';
  await askExactAlarmsOnce();

  for (const reminder of upcoming) {
    await Notifications.scheduleNotificationAsync({
      content: { title: t('reminderTitle'), body: reminder.titles.join(' · '), sound: 'default' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: localDateTime(reminder.date, reminder.time),
        channelId: CHANNEL_ID,
      },
    });
  }
  return 'scheduled';
}

export async function cancelTidyReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
