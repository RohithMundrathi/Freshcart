import { useEffect } from 'react';
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { useUIStore, useUserStore } from '../state';

/** Keeps the notifications in the UI store equal to the person's newest notifications on the server, live through Realtime, and empties them on sign-out. Mount once. No-op without Supabase (the sample list stays). */
export function useNotificationsSync() {
  const loggedIn = useUserStore((s) => s.loggedIn);
  useEffect(() => {
    if (!supabase) return;
    const { setNotifications } = useUIStore.getState();
    if (!loggedIn) { setNotifications([], 0); return; }
    let on = true;
    const load = () => { api.notifications.list().then((r) => { if (on) setNotifications(r.list, r.unread); }, () => undefined); };
    load();
    const stop = api.notifications.watch(load);
    return () => { on = false; stop(); };
  }, [loggedIn]);
}
