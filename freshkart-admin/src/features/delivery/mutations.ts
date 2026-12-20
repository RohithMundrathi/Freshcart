import { useMutation, useQueryClient } from '@tanstack/react-query';
import { callFunction } from '@/lib/functions';

export type ServiceMode = 'normal' | 'rain' | 'closed';

/** Switching to rain also notifies customers, so this must go through the Edge Function and never a direct table write. */
export function useSetServiceMode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { mode: ServiceMode; message?: string }) => callFunction<{ mode: ServiceMode; notified?: number }>('service-status', v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['service'] }),
  });
}
