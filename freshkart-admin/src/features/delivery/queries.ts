import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

export const useServiceStatus = () =>
  useQuery({
    queryKey: ['service'],
    queryFn: async () => {
      const { data, error } = await createClient().from('service_status').select('mode, message, rain_area, rain_eta, rain_delay, auto_rain, opens_at, closes_at, last_order_at, updated_at').single();
      if (error) throw error;
      return data;
    },
  });

export interface InstantSettings { enabled: boolean; min_minutes: number; max_minutes: number }

/** Instant delivery switch and window. Under ['service'] so the service_status Realtime invalidation refreshes it too. */
export const useInstantDelivery = () =>
  useQuery({
    queryKey: ['service', 'instant'],
    queryFn: async (): Promise<InstantSettings> => {
      // `*` because the generated types predate the instant-delivery migration (regenerate with npm run gen:types).
      const { data, error } = await createClient().from('service_status').select('*').single();
      if (error) throw error;
      const r = data as { instant_enabled?: boolean; instant_min_minutes?: number; instant_max_minutes?: number };
      return { enabled: !!r.instant_enabled, min_minutes: r.instant_min_minutes ?? 5, max_minutes: r.instant_max_minutes ?? 10 };
    },
  });

export const useFees = () =>
  useQuery({
    queryKey: ['fees'],
    queryFn: async () => {
      const { data, error } = await createClient().from('app_settings').select('delivery_fee_paise, free_above_paise, handling_fee_paise, rain_fee_paise').single();
      if (error) throw error;
      return data;
    },
  });

export const SLOT_DAYS = 6;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Booked orders per slot and day for today and the next five days (cancelled orders do not count). */
export const useSlotLoad = () =>
  useQuery({
    queryKey: ['slot-load'],
    queryFn: async () => {
      const db = createClient();
      const days = Array.from({ length: SLOT_DAYS }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
      const keys = days.map(ymd);
      const [s, o] = await Promise.all([
        db.from('delivery_slots').select('id, label, capacity, cutoff_hour, note, sort').order('sort'),
        db.from('orders').select('slot_id, slot_date').neq('status', 'cancelled').gte('slot_date', keys[0]).lte('slot_date', keys[SLOT_DAYS - 1]).limit(5000),
      ]);
      if (s.error) throw s.error;
      if (o.error) throw o.error;
      const booked: Record<string, number> = {};
      o.data.forEach((x) => { const k = `${x.slot_id}|${x.slot_date}`; booked[k] = (booked[k] ?? 0) + 1; });
      return { slots: s.data, days: days.map((d, i) => ({ key: keys[i], label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }) })), booked };
    },
  });
