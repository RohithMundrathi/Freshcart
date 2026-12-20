import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

const DAY = 86_400_000;
export const LOW_STOCK = 10;
const OPEN = ['placed', 'confirmed', 'packed'];

export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const db = createClient();
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const since = new Date(start.getTime() - 27 * DAY); // 14 days shown + 14 days before for the comparison
      const [orders, low, lowCount, items, riders] = await Promise.all([
        db.from('orders').select('placed_at, total_paise, status').gte('placed_at', since.toISOString()),
        db.from('products').select('id, name, unit, stock').eq('is_active', true).lt('stock', LOW_STOCK).order('stock').limit(5),
        db.from('products').select('id', { count: 'exact', head: true }).eq('is_active', true).lt('stock', LOW_STOCK),
        db.from('order_items').select('name, unit, qty, price_paise, orders!inner(placed_at, status)').gte('orders.placed_at', start.toISOString()).neq('orders.status', 'cancelled'),
        db.from('riders').select('id, name, vehicle, deliveries').order('name').limit(4),
      ]);
      if (orders.error) throw orders.error;
      if (low.error) throw low.error;
      if (lowCount.error) throw lowCount.error;
      if (items.error) throw items.error;
      if (riders.error) throw riders.error;

      const days = Array.from({ length: 28 }, (_, i) => {
        const d = new Date(since.getTime() + i * DAY);
        return { key: d.toDateString(), label: i === 27 ? 'Today' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), revenue: 0, orders: 0 };
      });
      const pipeline: Record<string, number> = { placed: 0, confirmed: 0, packed: 0, out_for_delivery: 0, delivered: 0, cancelled: 0 };
      let open = 0;
      for (const o of orders.data) {
        const placed = new Date(o.placed_at);
        if (placed >= start && o.status in pipeline) pipeline[o.status] += 1;
        if (o.status === 'cancelled') continue;
        const day = days.find((d) => d.key === placed.toDateString());
        if (day) { day.revenue += o.total_paise; day.orders += 1; }
        if (OPEN.includes(o.status)) open += 1;
      }
      const sold = new Map<string, { name: string; unit: string; qty: number; revenue: number }>();
      for (const i of items.data) {
        const s = sold.get(i.name) ?? { name: i.name, unit: i.unit, qty: 0, revenue: 0 };
        s.qty += i.qty;
        s.revenue += i.qty * i.price_paise;
        sold.set(i.name, s);
      }
      const last = days.slice(14);
      const prev = days.slice(0, 14).reduce((a, d) => a + d.revenue, 0);
      const total = last.reduce((a, d) => a + d.revenue, 0);
      return {
        days: last, total, change: prev > 0 ? ((total - prev) / prev) * 100 : null,
        today: days[27], open, pipeline,
        lowStock: lowCount.count ?? 0, lowItems: low.data,
        topSellers: [...sold.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 4),
        riders: riders.data,
      };
    },
  });
