import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { t } from '@/i18n';
import { removeDevice, saveDevice } from './data';

/**
 * Push reminders for parents' tasks (D90). The server sends them through FCM; expo-notifications
 * (already in the app) receives them and shows them on the "parent-tasks" channel, also when the
 * app is closed. Only parent phones register; the server sends a task's reminder only to its
 * assignee's phones.
 */
export const PARENT_TASKS_CHANNEL = 'parent-tasks'; // must match functions/src/parentTaskReminders.ts

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let registered: { familyId: string; token: string } | null = null;

async function register(familyId: string, uid: string): Promise<void> {
  if (Platform.OS !== 'android') return;
  // The channel must exist before Android 13 asks for permission, and before messages arrive.
  await Notifications.setNotificationChannelAsync(PARENT_TASKS_CHANNEL, {
    name: t('parentTasksChannel'),
    importance: AndroidImportance.HIGH, // heads-up: these can be time-sensitive
    sound: 'default',
    vibrationPattern: [0, 250, 150, 250],
  });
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
  useEffect(() => {
    register(familyId, uid).catch((err) => console.warn('push registration failed', err));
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
  }, [familyId, uid]);
}

/** Before signing out: this phone stops receiving the parent's task reminders. */
export async function unregisterThisDevice(): Promise<void> {
  if (!registered) return;
  const { familyId, token } = registered;
  registered = null;
  await removeDevice(familyId, token);
}
