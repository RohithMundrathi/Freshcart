import { useEffect } from 'react';
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { useOrdersStore, useUserStore } from '../state';

/** Keeps the orders store equal to the person's orders on the server, live through Realtime, and empties it on sign-out. Mount once. No-op without Supabase. */
export function useOrdersSync() {
  const loggedIn = useUserStore((s) => s.loggedIn);
  useEffect(() => {
    if (!supabase) return;
    if (!loggedIn) { useOrdersStore.getState().setList([]); return; }
    let on = true;
    const load = () => { api.orders.list().then((l) => { if (on) useOrdersStore.getState().setList(l); }, () => undefined); };
    load();
    const stop = api.orders.watch(load);
    return () => { on = false; stop(); };
  }, [loggedIn]);
}
