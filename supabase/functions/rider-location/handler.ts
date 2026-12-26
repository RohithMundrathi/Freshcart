import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { broadcast } from '../_shared/realtime.ts';

const schema = z.object({
  order_id: z.string({ required_error: 'Missing order.' }).uuid('Missing order.'),
  lat: z.number({ required_error: 'Missing location.', invalid_type_error: 'Missing location.' }).min(-90, 'That latitude isn’t valid.').max(90, 'That latitude isn’t valid.'),
  lng: z.number({ required_error: 'Missing location.', invalid_type_error: 'Missing location.' }).min(-180, 'That longitude isn’t valid.').max(180, 'That longitude isn’t valid.'),
  /** Degrees clockwise from north, and metres per second, when the phone knows them. */
  heading: z.number().min(0).max(360).nullish(),
  speed: z.number().min(0).max(100).nullish(),
  /** The rider's app sends `true` about every 30 s; older builds omit it and always checkpoint. */
  checkpoint: z.boolean().default(true),
});

/** How soon the rider should send the next fix. Watched orders are live; the rest only need a heartbeat. */
const NEXT_MS = { watched: 4_000, idle: 20_000 } as const;
/** Fixes accepted per order per minute: twice the watched rate, so a slow network that bunches fixes is never cut off. */
export const FIXES_PER_MINUTE = 2 * (60_000 / NEXT_MS.watched);

/**
 * A rider reports their position for the order they are delivering. The server steers the cost:
 * - If the customer is looking at the tracking screen (a recent `watch_order` heartbeat) the position is broadcast on the
 *   private topic `order:<id>` and the rider is told to report every few seconds. If nobody is looking, nothing is
 *   broadcast and the rider is told to slow down.
 * - On a checkpoint the position is saved (what a customer sees first, and after a reconnect) and the 50 m arrival check runs.
 * The answer's `nextMs` is the rate limit the rider's app follows, so the server can slow every rider down in one place.
 */
export const handler = handle({
  schema,
  roles: ['rider'],
  run: async ({ admin, user, body, deps }) => {
    const { data: rider } = await admin.from('riders').select('id').eq('user_id', user.id).maybeSingle();
    const { data: order } = rider
      ? await admin.from('orders').select('id, status, rider_id').eq('id', body.order_id).eq('rider_id', rider.id).maybeSingle()
      : { data: null };
    if (!order || order.status !== 'out_for_delivery') {
      throw new HttpError(403, 'NOT_YOUR_DELIVERY', 'That isn’t one of your active deliveries.');
    }

    const now = deps.now();
    // nextMs is only advice to the app: a modified app could ignore it. Past the limit a fix is dropped (no write, no
    // broadcast) and the app is told to slow down. A failed counter also drops it.
    const { data: allowed, error: limitError } = await admin.rpc('take_rate_token', { p_key: `rider-loc:${order.id}`, p_max: FIXES_PER_MINUTE, p_window_sec: 60 });
    if (limitError || allowed === false) return { ok: true, watched: false, arrived: false, nextMs: NEXT_MS.idle, dropped: true };

    const { data: watch } = await admin.from('order_watch').select('watched_until').eq('order_id', order.id).maybeSingle();
    const watched = !!watch && Date.parse(watch.watched_until) > now.getTime();

    let arrived = false;
    if (body.checkpoint) {
      const { data, error } = await admin.rpc('update_rider_checkpoint', { p_order: order.id, p_lat: body.lat, p_lng: body.lng });
      if (error) throw new Error(error.message);
      arrived = !!(data as { arrived?: boolean } | null)?.arrived;
    }

    if (watched) {
      await broadcast(deps.fetch, { url: Deno.env.get('SUPABASE_URL') ?? '', serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '' },
        `order:${order.id}`, 'loc', { lat: body.lat, lng: body.lng, heading: body.heading ?? null, speed: body.speed ?? null, at: now.toISOString() });
    }
    return { ok: true, watched, arrived, nextMs: watched ? NEXT_MS.watched : NEXT_MS.idle };
  },
});
