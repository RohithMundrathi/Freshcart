import { HttpError } from '../_shared/errors.ts';
import { handleRaw } from '../_shared/http.ts';
import { requireInternalSecret } from '../_shared/internal.ts';
import { setServiceMode } from '../_shared/service.ts';

/** Current precipitation (mm in the last hour) at a point, from Open-Meteo (free, no key). */
async function precipitationMm(fetchFn: typeof fetch, lat: number, lng: number): Promise<number> {
  let res: Response;
  try {
    res = await fetchFn(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=precipitation`);
  } catch {
    throw new HttpError(502, 'WEATHER_UNAVAILABLE', 'The weather service couldn’t be reached.');
  }
  const mm = res.ok ? ((await res.json()) as { current?: { precipitation?: number } }).current?.precipitation : undefined;
  if (typeof mm !== 'number') throw new HttpError(502, 'WEATHER_UNAVAILABLE', 'The weather service returned nothing usable.');
  return mm;
}

/**
 * Internal, called by cron every 15 minutes (shared secret, no JWT). Reads the weather for the service area and, when it is
 * raining while the shop is in normal mode, writes a pending rain_suggestions row for an admin to confirm in service-status.
 * With WEATHER_AUTO=true it switches rain mode on itself, and switches it off again when the rain stops (only if it
 * was the one that switched it on). WEATHER_RAIN_MM sets the threshold (default 1 mm).
 */
export const handler = handleRaw(async (req, _raw, deps) => {
  requireInternalSecret(req);
  const admin = deps.admin();
  const { data: s, error } = await admin.from('service_status').select('mode, rain_area, latitude, longitude, auto_rain').single();
  if (error || !s) throw new Error(error?.message ?? 'service_status is not configured');
  if (s.latitude == null || s.longitude == null) return { action: 'disabled', reason: 'no_location' };

  const mm = await precipitationMm(deps.fetch, s.latitude, s.longitude);
  const raining = mm >= Number(Deno.env.get('WEATHER_RAIN_MM') ?? '1');
  const auto = Deno.env.get('WEATHER_AUTO') === 'true';
  const now = deps.now();

  if (raining) {
    if (s.mode !== 'normal') return { action: 'none', rain_mm: mm };
    const { data: pending } = await admin.from('rain_suggestions').select('id').eq('status', 'pending').maybeSingle();
    if (pending) return { action: 'pending_exists', rain_mm: mm };
    if (auto) {
      await setServiceMode(admin, { mode: 'rain', message: 'Rain in your area. Deliveries may be slower.', now, source: 'weather' });
      await admin.from('rain_suggestions').insert({ status: 'auto', area: s.rain_area, precipitation_mm: mm, resolved_at: now.toISOString() });
      return { action: 'auto_enabled', rain_mm: mm };
    }
    await admin.from('rain_suggestions').insert({ status: 'pending', area: s.rain_area, precipitation_mm: mm });
    return { action: 'suggested', rain_mm: mm };
  }

  await admin.from('rain_suggestions').update({ status: 'expired', resolved_at: now.toISOString() }).eq('status', 'pending');
  if (auto && s.mode === 'rain' && s.auto_rain) {
    await setServiceMode(admin, { mode: 'normal', message: null, now, source: 'weather' });
    return { action: 'auto_cleared', rain_mm: mm };
  }
  return { action: 'none', rain_mm: mm };
});
