import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { api } from '../api/client';
import { PUSH } from '../data/notifications';
import { supabase } from '../api/supabase';
import { useUserStore } from '../state';

/**
 * Ends this phone's push registration, so no account's notifications reach it while nobody is signed in. Clearing
 * profiles.push_token alone is not enough: that write can fail at sign-out, and a session that expires on its own can't
 * make it. A new sign-in registers again (usePushRegistration). Never throws.
 */
export async function releasePushRegistration() {
  try { await Notifications.unregisterForNotificationsAsync(); } catch { /* no push in this build */ }
}

/**
 * Registers this phone for push once the person is signed in and has allowed notifications: gets the Expo push token and
 * saves it on their profile (send-push reads `profiles.push_token`). Re-checks when the app comes back to the foreground,
 * so allowing notifications in Settings later still registers. Mount once.
 * Needs an EAS project id (app.json extra.eas.projectId, from `eas init`) and, on Android, FCM credentials in the build;
 * without them it does nothing.
 */
export function usePushRegistration() {
  const loggedIn = useUserStore((s) => s.loggedIn);
  useEffect(() => {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!supabase || !loggedIn || !projectId) return;
    let last = '';
    const register = async () => {
      try {
        if (!(await Notifications.getPermissionsAsync()).granted) return;
        if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: PUSH.channel, importance: Notifications.AndroidImportance.DEFAULT });
        const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
        if (token && token !== last) { await api.push.save(token); last = token; }
      } catch { /* no FCM config in this build, or offline: retried on the next foreground */ }
    };
    register();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') register(); });
    return () => sub.remove();
  }, [loggedIn]);
}
