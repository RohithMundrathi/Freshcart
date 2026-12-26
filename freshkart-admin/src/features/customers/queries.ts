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

const mode = (xs: string[]) => {
  const n = new Map<string, number>();
  xs.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1));
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
};

/** What one customer actually buys: most-ordered items, usual payment method and slot, first order. Read when a customer is opened. */
export const useCustomerInsights = (userId: string | null) =>
  useQuery({
    queryKey: ['customer-insights', userId],
    enabled: !!userId,
    queryFn: async () => {
      const db = createClient();
      const o = await db.from('orders').select('id, payment_method, slot_label, placed_at').eq('user_id', userId!).neq('status', 'cancelled').order('placed_at', { ascending: false }).limit(200);
      if (o.error) throw o.error;
      const ids = o.data.map((x) => x.id);
      const it = ids.length ? await db.from('order_items').select('name, qty').in('order_id', ids) : { data: [] as { name: string; qty: number }[], error: null };
      if (it.error) throw it.error;
      const qty = new Map<string, number>();
      it.data.forEach((x) => qty.set(x.name, (qty.get(x.name) ?? 0) + x.qty));
      return {
        topItems: [...qty.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, n]) => ({ name, qty: n })),
        payment: mode(o.data.map((x) => x.payment_method)),
        slot: mode(o.data.map((x) => x.slot_label)),
        first: o.data[o.data.length - 1]?.placed_at ?? null,
        orders: o.data.length,
      };
    },
  });
