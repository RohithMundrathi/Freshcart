import { HttpError } from './errors.ts';
import { inr } from './pricing.ts';
import type { Db } from './supabase.ts';

export type Mode = 'normal' | 'rain' | 'closed';

/**
 * Sets the service mode. Switching to rain notifies active customers in the rain area; switching away from rain removes
 * those notifications. `source` records who did it: an admin (or the cron job) taking over clears the auto flags.
 */
export async function setServiceMode(admin: Db, o: { mode: Mode; message?: string | null; now: Date; source: 'admin' | 'weather' }) {
  const { data: cur, error } = await admin.from('service_status').select('mode, rain_area, rain_delay').single();
  if (error || !cur) throw new Error(error?.message ?? 'service_status is not configured');

  const startingRain = o.mode === 'rain' && cur.mode !== 'rain';
  if (startingRain && !cur.rain_area) throw new HttpError(400, 'RAIN_AREA_MISSING', 'Set the rain area before switching to rain mode.');

  const upd = await admin.from('service_status').update({
    mode: o.mode, message: o.message ?? null, updated_at: o.now.toISOString(),
    auto_rain: o.source === 'weather' && o.mode === 'rain', auto_closed: false,
  }).eq('id', true);
  if (upd.error) throw new Error(upd.error.message);

  let notified = 0;
  let cleared = 0;
  if (startingRain) {
    const { data: s } = await admin.from('app_settings').select('rain_fee_paise').single();
    const delay = cur.rain_delay ? `Deliveries may take ${cur.rain_delay} longer.` : 'Deliveries may take a little longer.';
    const fee = s?.rain_fee_paise ? ` A ${inr(s.rain_fee_paise)} rain fee goes to your delivery partner.` : '';
    const r = await admin.rpc('notify_rain', { p_area: cur.rain_area, p_title: `Rain in ${cur.rain_area}`, p_body: delay + fee });
    if (r.error) throw new Error(r.error.message);
    notified = r.data ?? 0;
  } else if (cur.mode === 'rain' && o.mode !== 'rain') {
    const r = await admin.rpc('clear_rain_notifications');
    if (r.error) throw new Error(r.error.message);
    cleared = r.data ?? 0;
  }
  return { mode: o.mode, message: o.message ?? null, notified, cleared };
}
