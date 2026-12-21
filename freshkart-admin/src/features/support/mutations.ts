import { useMutation, useQueryClient } from '@tanstack/react-query';
import { callFunction } from '@/lib/functions';

type SupportAction = { action: 'reply'; thread_id: string; body: string } | { action: 'close' | 'assign'; thread_id: string };

/** Reply, close and assign-to-me go through the admin-support Edge Function, which re-checks the admin role. */
export function useSupportAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: SupportAction) => callFunction<{ thread_id: string; status?: string }>('admin-support', { ...v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['support'] }),
  });
}
