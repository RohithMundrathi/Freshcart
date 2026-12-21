import { useMutation, useQueryClient } from '@tanstack/react-query';
import { callFunction } from '@/lib/functions';
import type { InstantSettings } from './queries';

export type ServiceMode = 'normal' | 'rain' | 'closed';

/** Switching to rain also notifies customers, so this must go through the Edge Function and never a direct table write. */
export function useSetServiceMode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { mode: ServiceMode; message?: string }) => callFunction<{ mode: ServiceMode; notified?: number }>('service-status', v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['service'] }),
  });
}

/** Instant delivery goes through the admin-only instant-delivery Edge Function, which re-checks the role and the window. */
export function useSetInstantDelivery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: InstantSettings) => callFunction<InstantSettings>('instant-delivery', { ...v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['service'] }),
  });
}

export type Fees = { delivery_fee_paise: number; free_above_paise: number; handling_fee_paise: number; rain_fee_paise: number };

/** Fees go through the admin-only update-fees Edge Function, which re-checks the role and each fee's range. */
export function useSetFees() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: Fees) => callFunction<Fees>('update-fees', { ...v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fees'] }),
  });
}

export type StoreHours = { opens_at: string; last_order_at: string; closes_at: string };

/** Store hours go through the admin-only store-hours Edge Function, which re-checks the role and the order of the times. */
export function useSetStoreHours() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: StoreHours) => callFunction<StoreHours>('store-hours', { ...v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['service'] }),
  });
}
