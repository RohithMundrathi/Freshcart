import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/browser';

const KEY = ['nav-status'];

/** Sidebar badges and the store pill. Counts only, so it stays cheap. */
export const useNavStatus = () => {
  const qc = useQueryClient();

  // Live: orders and service_status are in the realtime publication. Low stock is not (products are not published),
  // so it refreshes whenever an order changes (orders reserve stock) and on the 60 s poll below.
  useEffect(() => {
    const db = createClient();
    const refresh = () => qc.invalidateQueries({ queryKey: KEY });
    const ch = db.channel('nav-status')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_status' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_threads' }, refresh)
      .subscribe();
    return () => { db.removeChannel(ch); };
  }, [qc]);

  return useQuery({
    queryKey: KEY,
    refetchInterval: 60_000,
    queryFn: async () => {
      const db = createClient();
      const count = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);
      const [openOrders, awaiting, refunds, lowStock, svc, waitingChats] = await Promise.all([
        count(db.from('orders').select('id', { count: 'exact', head: true }).in('status', ['placed', 'confirmed', 'packed'])),
        // Placed, waiting for staff to confirm: shown in the browser tab title.
        count(db.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'placed')),
        count(db.from('orders').select('id', { count: 'exact', head: true }).eq('payment_status', 'refund_pending')),
        count(db.from('products').select('id', { count: 'exact', head: true }).eq('is_active', true).lt('stock', 10)),
        db.from('service_status').select('mode, opens_at, closes_at').single(),
        count(db.from('support_threads').select('id', { count: 'exact', head: true }).eq('status', 'waiting')),
      ]);
      return { openOrders, awaiting, refunds, lowStock, waitingChats, mode: (svc.data?.mode ?? 'normal') as 'normal' | 'rain' | 'closed', opens: svc.data?.opens_at, closes: svc.data?.closes_at };
    },
  });
};
