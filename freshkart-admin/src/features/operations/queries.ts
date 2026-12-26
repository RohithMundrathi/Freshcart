import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

/** Minutes an order may sit in a status before it needs someone. shortcut: fixed here, move to the delivery settings when ops want to tune them. */
export const STUCK_MIN: Record<string, number> = { placed: 10, confirmed: 30, packed: 45, out_for_delivery: 90 };
export const WINDOW_DAYS = 7;
export const ROW_CAP = 2000;

const mins = (a: string, b: string) => Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60_000));
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);

/** Live trouble spots plus the last week's delivery performance, from the orders the admin can already read. */
export const useOperations = () =>
  useQuery({
    queryKey: ['operations'],
    refetchInterval: 60_000,
    queryFn: async () => {
      const db = createClient();
      const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - (WINDOW_DAYS - 1));
      const { data, error } = await db.from('orders').select('id, public_id, status, placed_at, delivered_at, cancel_reason, rider_id, total_paise, slot_label')
        .gte('placed_at', since.toISOString()).order('placed_at', { ascending: false }).limit(ROW_CAP);
      if (error) throw error;
      const start = new Date().setHours(0, 0, 0, 0);
      const now = new Date().toISOString();

      const attention = data
        .filter((o) => STUCK_MIN[o.status] !== undefined && mins(o.placed_at, now) >= STUCK_MIN[o.status])
        .map((o) => ({ id: o.id, public_id: o.public_id, status: o.status, waiting: mins(o.placed_at, now), total_paise: o.total_paise }))
        .sort((a, b) => b.waiting - a.waiting);

      const today = data.filter((o) => new Date(o.placed_at).getTime() >= start);
      const deliveredToday = today.filter((o) => o.status === 'delivered' && o.delivered_at);
      const cancelledToday = today.filter((o) => o.status === 'cancelled').length;

      const byRider = new Map<string, number[]>();
      for (const o of data) if (o.status === 'delivered' && o.delivered_at && o.rider_id) byRider.set(o.rider_id, [...(byRider.get(o.rider_id) ?? []), mins(o.placed_at, o.delivered_at)]);
      const riders = [...byRider.entries()].map(([id, t]) => ({ id, delivered: t.length, avgMin: avg(t) })).sort((a, b) => b.delivered - a.delivered);

      const reasons = new Map<string, number>();
      for (const o of data) if (o.status === 'cancelled') { const r = o.cancel_reason?.trim() || 'No reason given'; reasons.set(r, (reasons.get(r) ?? 0) + 1); }

      const slots = new Map<string, number>();
      for (const o of today) if (o.status !== 'cancelled') slots.set(o.slot_label, (slots.get(o.slot_label) ?? 0) + 1);

      return {
        attention, ordersToday: today.length, deliveredToday: deliveredToday.length,
        avgMinToday: avg(deliveredToday.map((o) => mins(o.placed_at, o.delivered_at!))),
        cancelRateToday: today.length ? Math.round((cancelledToday / today.length) * 100) : null,
        riders, capped: data.length >= ROW_CAP,
        reasons: [...reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, value]) => ({ label, value })),
        slotsToday: [...slots.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })),
      };
    },
  });
