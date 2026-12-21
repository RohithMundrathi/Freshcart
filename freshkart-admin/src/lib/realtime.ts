import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId } from 'react';
import { createClient } from '@/lib/supabase/browser';

/**
 * Refetch these queries whenever the table changes. Only tables in the supabase_realtime publication emit events:
 * orders, rider_locations, notifications, support_messages, support_threads, service_status, rain_suggestions. RLS still applies.
 */
export function useRealtimeInvalidate(table: 'orders' | 'service_status' | 'support_messages' | 'support_threads', keys: string[][]) {
  const qc = useQueryClient();
  const id = useId();
  const dep = keys.map((k) => k.join('.')).join('|');
  useEffect(() => {
    const db = createClient();
    const ch = db.channel(`rt-${table}-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => keys.forEach((queryKey) => qc.invalidateQueries({ queryKey })))
      .subscribe();
    return () => { db.removeChannel(ch); };
  }, [qc, table, id, dep]); // eslint-disable-line react-hooks/exhaustive-deps
}
