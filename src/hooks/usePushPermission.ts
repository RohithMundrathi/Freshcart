import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { PUSH } from '../data/notifications';
import { useToast } from '../state';

export type PushStatus = 'unknown' | 'granted' | 'undetermined' | 'denied' | 'unavailable';

/**
 * Push permission state and the ask. `denied` means the OS will not ask again, so `request` opens the system settings instead.
 * `unavailable` covers builds where the module cannot run (a Toast explains). Re-checks when the app returns to the foreground.
 */
export function usePushPermission() {
  const toast = useToast();
  const [status, setStatus] = useState<PushStatus>('unknown');

  const read = useCallback(async () => {
    try {
      const p = await Notifications.getPermissionsAsync();
      setStatus(p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied');
    } catch {
      setStatus('unavailable');
    }
  }, []);

  useEffect(() => {
    read();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') read(); });
    return () => sub.remove();
  }, [read]);

  const request = useCallback(async () => {
    try {
      if (status === 'denied') { await Linking.openSettings(); return; }
      // Android 13+ only shows the prompt once a channel exists.
      if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: PUSH.channel, importance: Notifications.AndroidImportance.DEFAULT });
      const p = await Notifications.requestPermissionsAsync();
      setStatus(p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied');
      if (p.granted) toast.show({ type: 'success', message: PUSH.enabled });
    } catch {
      setStatus('unavailable');
      toast.show({ type: 'error', message: PUSH.failed });
    }
  }, [status, toast]);

  return { status, request };
}
