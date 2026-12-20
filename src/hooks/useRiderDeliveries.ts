import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from '../api/client';
import type { Delivery } from '../models/types';

/** Riders cannot subscribe to `orders` (RLS), so the list is polled, and only while the screen is open and the app is active. */
const POLL_MS = 30_000;

export type DeliveriesStatus = 'loading' | 'ready' | 'error';

export function useRiderDeliveries() {
  const [status, setStatus] = useState<DeliveriesStatus>('loading');
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const load = useCallback(async () => {
    try {
      const list = await api.rider.deliveries();
      if (!mounted.current) return;
      setDeliveries(list);
      setStatus('ready');
    } catch {
      // A failed refresh keeps what is on screen; only the first load shows the error state.
      if (mounted.current) setStatus((s) => (s === 'loading' ? 'error' : s));
    }
  }, []);

  useFocusEffect(useCallback(() => {
    load();
    const tick = setInterval(() => { if (AppState.currentState === 'active') load(); }, POLL_MS);
    return () => clearInterval(tick);
  }, [load]));

  return { status, deliveries, reload: load };
}
