import { useEffect } from 'react';
import { api } from '../api/client';
import { useUIStore } from '../state';

/** Keeps the app's service mode (normal, rain, closed) in step with `service_status`, live through Realtime. Mount once. No-op without Supabase. */
export function useServiceStatus() {
  useEffect(() => api.service.watch((mode) => useUIStore.getState().setService(mode)), []);
}
