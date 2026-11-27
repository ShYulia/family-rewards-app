import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { TASK_WEEKDAYS } from '@shared/week';
import { t } from '@/i18n';

/**
 * Local, on-device 19:30 reminders for the children's tablets (decisions D28, Q4: Sunday–Friday).
 * Scheduled with the device's clock, so they work without internet. The tablets must use the
 * Israel time zone (automatic date & time). Never used for anything negative (D50).
 */
const CHANNEL_ID = 'tidy-reminders';
const REMINDER_HOUR = 19;
const REMINDER_MINUTE = 30;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * (Re)schedules the weekly reminders. Idempotent: clears this app's scheduled reminders first.
 * `body` names the room(s) to check; nothing is scheduled when it is empty.
 */
export async function scheduleTidyReminders(body: string): Promise<'scheduled' | 'no-permission' | 'nothing-to-remind'> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!body) return 'nothing-to-remind';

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

  for (const weekday of TASK_WEEKDAYS) {
    await Notifications.scheduleNotificationAsync({
      content: { title: t('reminderTitle'), body, sound: 'default' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        channelId: CHANNEL_ID,
        weekday: weekday + 1, // expo: 1 = Sunday
        hour: REMINDER_HOUR,
        minute: REMINDER_MINUTE,
      },
    });
  }
  return 'scheduled';
}

export async function cancelTidyReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
