import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

export const useRiderBoard = () =>
  useQuery({
    queryKey: ['rider-board'],
    queryFn: async () => {
      const db = createClient();
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const [riders, active, today] = await Promise.all([
        db.from('riders').select('id, name, vehicle, phone, rating, deliveries').order('name'),
        db.from('orders').select('rider_id, public_id').eq('status', 'out_for_delivery').not('rider_id', 'is', null),
        db.from('orders').select('rider_id').eq('status', 'delivered').not('rider_id', 'is', null).gte('delivered_at', start.toISOString()),
      ]);
      if (riders.error) throw riders.error;
      if (active.error) throw active.error;
      if (today.error) throw today.error;
      const now = new Map(active.data.map((o) => [o.rider_id!, o.public_id]));
      const done = new Map<string, number>();
      for (const o of today.data) done.set(o.rider_id!, (done.get(o.rider_id!) ?? 0) + 1);
      return riders.data.map((r) => ({ ...r, now: now.get(r.id) ?? null, today: done.get(r.id) ?? 0 }));
    },
  });
export type RiderRow = NonNullable<ReturnType<typeof useRiderBoard>['data']>[number];
