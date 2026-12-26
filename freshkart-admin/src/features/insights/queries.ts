import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

export const RANGES = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }] as const;
export type RangeValue = (typeof RANGES)[number]['value'];
export const ORDER_CAP = 3000;
const PAGE = 1000;

type Row = { placed_at: string; total_paise: number; payment_method: string; slot_label: string; order_items: { name: string; qty: number; price_paise: number }[] };
const top = (m: Map<string, number>, n: number) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([label, value]) => ({ label, value }));
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Sales patterns over a range: best sellers, the busiest hours and days, how people pay, which slots fill. Cancelled orders are left out. */
export const useInsights = (range: RangeValue) =>
  useQuery({
    queryKey: ['insights', range],
    queryFn: async () => {
      const db = createClient();
      const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - (Number(range) - 1));
      const rows: Row[] = [];
      while (rows.length < ORDER_CAP) {
        const { data, error } = await db.from('orders').select('placed_at, total_paise, payment_method, slot_label, order_items(name, qty, price_paise)')
          .neq('status', 'cancelled').gte('placed_at', since.toISOString()).order('placed_at', { ascending: false }).range(rows.length, rows.length + PAGE - 1);
        if (error) throw error;
        rows.push(...data);
        if (data.length < PAGE) break;
      }
      const hours = Array.from({ length: 24 }, (_, h) => ({ label: `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`, value: 0 }));
      const days = WEEKDAYS.map((label) => ({ label, value: 0 }));
      const revenue = new Map<string, number>(); const units = new Map<string, number>();
      const pay = new Map<string, number>(); const slots = new Map<string, number>();
      let total = 0; let itemsTotal = 0;
      for (const o of rows) {
        const d = new Date(o.placed_at);
        hours[d.getHours()].value += 1; days[d.getDay()].value += 1;
        const method = o.payment_method.toUpperCase();
        pay.set(method, (pay.get(method) ?? 0) + 1);
        slots.set(o.slot_label, (slots.get(o.slot_label) ?? 0) + 1);
        total += o.total_paise;
        for (const i of o.order_items) {
          revenue.set(i.name, (revenue.get(i.name) ?? 0) + i.qty * i.price_paise);
          units.set(i.name, (units.get(i.name) ?? 0) + i.qty);
          itemsTotal += i.qty;
        }
      }
      const peak = (xs: { label: string; value: number }[]) => xs.reduce((a, b) => (b.value > a.value ? b : a), xs[0]);
      return {
        orders: rows.length, revenue: total, capped: rows.length >= ORDER_CAP,
        aov: rows.length ? Math.round(total / rows.length) : null, itemsPerOrder: rows.length ? itemsTotal / rows.length : null,
        hours, days, peakHour: rows.length ? peak(hours).label : null, peakDay: rows.length ? peak(days).label : null,
        byRevenue: top(revenue, 10), byUnits: top(units, 10), payments: top(pay, 6), slots: top(slots, 6),
      };
    },
  });
