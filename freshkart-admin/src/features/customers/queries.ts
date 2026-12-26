import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/browser';

export const CUSTOMER_LIMIT = 200;

/**
 * Segment rule, first match wins. Orders count only when not cancelled.
 * At risk: ordered before but nothing in the last 30 days. VIP: 10+ orders or Rs 5,000+ lifetime.
 * Repeat: 2 to 9 orders. New: 0 or 1 order.
 */
export const SEGMENT_RULE = { atRiskDays: 30, vipOrders: 10, vipPaise: 500000, repeatOrders: 2 };
export const SEGMENT_TEXT = 'At risk: no order in 30 days. VIP: 10+ orders or ₹5,000+ spent. Repeat: 2 or more orders. New: 0 or 1 order.';
export type Segment = 'New' | 'Repeat' | 'VIP' | 'At risk';

export type CustomerOrder = { id: string; public_id: string; user_id: string; status: string; payment_status: string; total_paise: number; placed_at: string };
export type Customer = {
  user_id: string; name: string | null; phone: string | null; email: string | null; created_at: string;
  orders: number; spent: number; wallet: number; avg: number; refunds: number; last: string | null; segment: Segment; recent: CustomerOrder[];
};

export const segmentOf = (orders: number, spent: number, last: string | null, now = Date.now()): Segment => {
  const r = SEGMENT_RULE;
  if (last && now - new Date(last).getTime() > r.atRiskDays * 864e5) return 'At risk';
  if (orders >= r.vipOrders || spent >= r.vipPaise) return 'VIP';
  return orders >= r.repeatOrders ? 'Repeat' : 'New';
};

export const useCustomers = () =>
  useQuery({
    queryKey: ['customers'],
    queryFn: async () => {
      const db = createClient();
      // Every account has a profile, delivery partners included: leave out anyone with a rider record.
      const r = await db.from('riders').select('user_id').not('user_id', 'is', null);
      if (r.error) throw r.error;
      const riderIds = r.data.map((x) => x.user_id as string);
      let pq = db.from('profiles').select('user_id, name, phone, email, created_at', { count: 'exact' });
      if (riderIds.length) pq = pq.not('user_id', 'in', `(${riderIds.join(',')})`);
      const p = await pq.order('created_at', { ascending: false }).limit(CUSTOMER_LIMIT);
      if (p.error) throw p.error;
      const ids = p.data.map((x) => x.user_id);
      const o = ids.length
        ? await db.from('orders').select('id, public_id, user_id, status, payment_status, total_paise, placed_at').in('user_id', ids).order('placed_at', { ascending: false }).limit(1000)
        : { data: [] as CustomerOrder[], error: null };
      if (o.error) throw o.error;
      // shortcut: wallet_transactions is newer than src/types/database.types.ts; drop the cast after `npm run gen:types`.
      const w = ids.length
        ? await (db as unknown as SupabaseClient).from('wallet_transactions').select('user_id, amount_paise').in('user_id', ids).limit(5000)
        : { data: [], error: null };
      if (w.error) throw w.error;
      const wallet = new Map<string, number>();
      (w.data as { user_id: string; amount_paise: number }[]).forEach((x) => wallet.set(x.user_id, (wallet.get(x.user_id) ?? 0) + x.amount_paise));
      const by = new Map<string, CustomerOrder[]>();
      o.data.forEach((x) => by.set(x.user_id, [...(by.get(x.user_id) ?? []), x]));
      const now = Date.now();
      const customers: Customer[] = p.data.map((c) => {
        const all = by.get(c.user_id) ?? [];
        const live = all.filter((x) => x.status !== 'cancelled');
        const spent = live.reduce((s, x) => s + x.total_paise, 0);
        const last = live[0]?.placed_at ?? null; // newest first
        return { ...c, orders: live.length, spent, wallet: wallet.get(c.user_id) ?? 0, avg: live.length ? Math.round(spent / live.length) : 0, last,
          refunds: all.filter((x) => x.payment_status === 'refunded' || x.payment_status === 'refund_pending').length,
          segment: segmentOf(live.length, spent, last, now), recent: all.slice(0, 5) };
      });
      return { customers, total: p.count ?? customers.length, capped: (p.count ?? 0) > CUSTOMER_LIMIT, ordersCapped: o.data.length >= 1000 };
    },
  });
