import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

export const RANGES = [
  { value: '1', label: 'Today', days: 1 },
  { value: '7', label: '7 days', days: 7 },
  { value: '30', label: '30 days', days: 30 },
  { value: '90', label: 'Quarter', days: 90 },
] as const;
export type RangeValue = (typeof RANGES)[number]['value'];

const DAY = 86_400_000;
const PAGE = 1000;
/** shortcut: browser-side aggregation over at most this many orders; move to a SQL view/RPC if volume outgrows it. */
export const ORDER_CAP = 5000;

const startOf = (days: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() - (days - 1) * DAY);
};

/** Today is hourly, a quarter is weekly, everything else daily. */
const bucketing = (days: number, start: Date) => {
  const fmt = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  if (days === 1) return { n: 24, idx: (d: Date) => d.getHours(), label: (i: number) => `${i % 12 || 12}${i < 12 ? 'a' : 'p'}` };
  const step = days === 90 ? 7 : 1;
  const idx = (d: Date) => Math.floor(Math.round((new Date(d).setHours(0, 0, 0, 0) - start.getTime()) / DAY) / step);
  return { n: Math.ceil(days / step), idx, label: (i: number) => fmt(new Date(start.getTime() + i * step * DAY)) };
};

type Row = { placed_at: string; total_paise: number; status: string; order_items: { product_id: string | null; qty: number; price_paise: number }[] };

async function load(days: number) {
  const db = createClient();
  const start = startOf(days);
  const rows: Row[] = [];
  while (rows.length < ORDER_CAP) {
    const { data, error } = await db
      .from('orders')
      .select('placed_at, total_paise, status, order_items(product_id, qty, price_paise)')
      .gte('placed_at', start.toISOString())
      .order('placed_at', { ascending: false })
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  const capped = rows.length >= ORDER_CAP;

  const [pc, cats] = await Promise.all([
    db.from('product_categories').select('product_id, category_id'),
    db.from('categories').select('id, label'),
  ]);
  if (pc.error) throw pc.error;
  if (cats.error) throw cats.error;
  const label = new Map(cats.data.map((c) => [c.id, c.label]));
  const catsOf = new Map<string, string[]>();
  for (const p of pc.data) catsOf.set(p.product_id, [...(catsOf.get(p.product_id) ?? []), p.category_id]);

  const b = bucketing(days, start);
  const buckets = Array.from({ length: b.n }, (_, i) => ({ label: b.label(i), value: 0 }));
  const byCat = new Map<string, number>();
  let revenue = 0, orders = 0, cancelled = 0;
  for (const o of rows) {
    if (o.status === 'cancelled') { cancelled += 1; continue; }
    orders += 1;
    revenue += o.total_paise;
    const i = b.idx(new Date(o.placed_at));
    if (buckets[i]) buckets[i].value += o.total_paise;
    for (const it of o.order_items) {
      for (const c of catsOf.get(it.product_id ?? '') ?? []) {
        const name = label.get(c) ?? 'Other';
        byCat.set(name, (byCat.get(name) ?? 0) + it.qty * it.price_paise);
      }
    }
  }
  const categories = [...byCat].map(([name, value]) => ({ name, value })).sort((a, z) => z.value - a.value);
  return { revenue, orders, cancelled, total: rows.length, aov: orders ? Math.round(revenue / orders) : null, buckets, categories, capped };
}

export const useReport = (range: RangeValue) =>
  useQuery({ queryKey: ['report', range], queryFn: () => load(RANGES.find((r) => r.value === range)!.days) });
