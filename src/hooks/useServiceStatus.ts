import { useEffect } from 'react';
import { api } from '../api/client';
import { useUIStore } from '../state';

/** Keeps the app's service mode (normal, rain, closed) the instant-delivery window, the store's location and its hours in step with `service_status`, live through Realtime. Mount once. No-op without Supabase. */
export function useServiceStatus() {
  useEffect(() => api.service.watch((mode, instant, store, hours, message) => {
    useUIStore.getState().setService(mode);
    useUIStore.getState().setInstant(instant);
    useUIStore.getState().setStore(store);
    useUIStore.getState().setHours(hours);
    useUIStore.getState().setServiceMessage(message);
  }), []);
}
