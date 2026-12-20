import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { bearingDegrees, distanceMeters } from '../models/geo';

/**
 * Named numbers. A fix older than `staleMs` is stale (checkpoints arrive every ~30 s, live fixes every few seconds);
 * moves under `minMoveM` are ignored; `heartbeatMs` keeps the "someone is watching" flag fresh (the server holds it 45 s);
 * `turnMinM` is how far the rider must move before we trust a bearing worked out from two fixes.
 */
const SPEC = { staleMs: 90_000, minMoveM: 5, tickMs: 10_000, heartbeatMs: 30_000, turnMinM: 8 } as const;

export interface RiderPosition { lat: number; lng: number; recordedAt: number; heading: number | null }
type Row = { lat: number; lng: number; recorded_at: string };
type Live = { lat: number; lng: number; heading?: number | null; at?: string };

/**
 * The rider's position for an order, while the tracking screen is visible.
 * - First the last checkpoint (`rider_locations`, one row per order) so there is something on the map at once.
 * - Then the private Broadcast topic `order:<id>`: the rider only publishes live while the heartbeat below is fresh,
 *   so the cost of live updates follows what people are looking at, not how many riders are out.
 * - Everything stops when the app goes to the background or the screen unmounts, and resumes on return.
 */
export function useRiderLocation(orderId: string | undefined, enabled: boolean) {
  const [position, setPosition] = useState<RiderPosition | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!supabase || !orderId || !enabled) { setPosition(null); return; }
    const sb = supabase;
    let on = true;
    let channel: ReturnType<typeof sb.channel> | null = null;
    let beat: ReturnType<typeof setInterval> | null = null;

    // Keep the old object when the rider barely moved so nothing re-renders; a newer timestamp alone still refreshes "updated ... ago".
    const apply = (p: Omit<RiderPosition, 'heading'> & { heading?: number | null }) => {
      if (!on) return;
      setPosition((cur) => {
        if (cur && p.recordedAt <= cur.recordedAt) return cur;
        const moved = cur ? distanceMeters(cur, p) : Infinity;
        if (cur && moved < SPEC.minMoveM) return { ...cur, recordedAt: p.recordedAt };
        // Phones report no heading while slow; fall back to the direction between the last two fixes.
        const heading = p.heading ?? (cur && moved >= SPEC.turnMinM ? bearingDegrees(cur, p) : cur?.heading ?? null);
        return { lat: p.lat, lng: p.lng, recordedAt: p.recordedAt, heading };
      });
    };

    const load = () => {
      sb.from('rider_locations').select('lat,lng,recorded_at').eq('order_id', orderId).order('recorded_at', { ascending: false }).limit(1).maybeSingle()
        .then(({ data }) => { const r = data as Row | null; if (r) apply({ lat: r.lat, lng: r.lng, recordedAt: Date.parse(r.recorded_at) }); }, () => undefined);
    };
    const heartbeat = () => { api.orders.heartbeat(orderId).catch(() => undefined); };

    const start = () => {
      if (channel) return;
      load();
      heartbeat();
      beat = setInterval(heartbeat, SPEC.heartbeatMs);
      channel = sb.channel(`order:${orderId}`, { config: { private: true } })
        .on('broadcast', { event: 'loc' }, ({ payload }) => {
          const p = payload as Live;
          if (typeof p?.lat === 'number' && typeof p?.lng === 'number') apply({ lat: p.lat, lng: p.lng, heading: p.heading ?? null, recordedAt: p.at ? Date.parse(p.at) : Date.now() });
        })
        .subscribe();
    };
    const stop = () => {
      if (beat) { clearInterval(beat); beat = null; }
      if (channel) { sb.removeChannel(channel); channel = null; }
    };

    if (AppState.currentState === 'active') start();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { setNow(Date.now()); start(); } else stop(); });
    return () => { on = false; sub.remove(); stop(); };
  }, [orderId, enabled]);

  // Tick only while there is a fix to age.
  useEffect(() => {
    if (!position) return;
    const t = setInterval(() => setNow(Date.now()), SPEC.tickMs);
    return () => clearInterval(t);
  }, [!!position]); // eslint-disable-line react-hooks/exhaustive-deps

  return { position, stale: !!position && now - position.recordedAt > SPEC.staleMs, now };
}
