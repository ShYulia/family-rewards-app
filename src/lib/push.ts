import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { t } from '@/i18n';
import { removeDevice, saveDevice } from './data';

/**
 * Push reminders from the server through FCM; expo-notifications (already in the app) receives
 * them and shows them, also when the app is closed:
 *  - parent phones: their to-do tasks (D90), on the "parent-tasks" channel;
 *  - the girls' tablets: one-time task reminders (D95), on the same "tidy-reminders" channel as
 *    the local chore reminders. Always friendly, never negative.
 * The server sends a reminder only to its recipient's registered devices.
 */
export const PARENT_TASKS_CHANNEL = 'parent-tasks'; // must match functions/src/parentTaskReminders.ts
export const TABLET_CHANNEL = 'tidy-reminders'; // must match CHILD_PUSH_CHANNEL_ID and src/lib/reminders.ts

type Role = 'parent' | 'child';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let registered: { familyId: string; token: string } | null = null;

async function register(familyId: string, uid: string, role: Role): Promise<void> {
  if (Platform.OS !== 'android') return;
  // The channel must exist before Android 13 asks for permission, and before messages arrive.
  if (role === 'parent') {
    await Notifications.setNotificationChannelAsync(PARENT_TASKS_CHANNEL, {
      name: t('parentTasksChannel'),
      importance: AndroidImportance.HIGH, // heads-up: these can be time-sensitive
      sound: 'default',
      vibrationPattern: [0, 250, 150, 250],
    });
  } else {
    // Same settings as the local chore reminders (src/lib/reminders.ts): Android keeps a channel's first settings.
    await Notifications.setNotificationChannelAsync(TABLET_CHANNEL, {
      name: t('reminderChannel'),
      importance: AndroidImportance.DEFAULT,
      sound: 'default',
      vibrationPattern: [0, 150],
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return;
  const token = await Notifications.getDevicePushTokenAsync();
  if (typeof token.data !== 'string' || !token.data) return;
  await saveDevice(familyId, uid, token.data, 'android');
  registered = { familyId, token: token.data };
}

/** Registers this parent phone while a parent is signed in, and again if FCM rolls the token. */
export function useParentPushRegistration(familyId: string, uid: string) {
  usePushRegistration(familyId, uid, 'parent');
}

/** Registers a girl's tablet for her one-time task reminders (D95). */
export function useTabletPushRegistration(familyId: string, uid: string) {
  usePushRegistration(familyId, uid, 'child');
}

function usePushRegistration(familyId: string, uid: string, role: Role) {
  useEffect(() => {
    register(familyId, uid, role).catch((err) => console.warn('push registration failed', err));
    const sub = Notifications.addPushTokenListener((token) => {
      if (typeof token.data !== 'string') return;
      const old = registered;
      saveDevice(familyId, uid, token.data, 'android')
        .then(() => {
          registered = { familyId, token: token.data as string };
          if (old && old.token !== token.data) return removeDevice(old.familyId, old.token);
        })
        .catch((err) => console.warn('push token update failed', err));
    });
    return () => sub.remove();
  }, [familyId, uid, role]);
}

/** Before signing out: this device stops receiving its reminders. */
export async function unregisterThisDevice(): Promise<void> {
  if (!registered) return;
  const { familyId, token } = registered;
  registered = null;
  await removeDevice(familyId, token);
}
