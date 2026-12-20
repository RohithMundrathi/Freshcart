import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';

const schema = z.object({
  order_id: z.string({ required_error: 'Missing order.' }).uuid('Missing order.'),
  lat: z.number({ required_error: 'Missing location.', invalid_type_error: 'Missing location.' }).min(-90, 'That latitude isn’t valid.').max(90, 'That latitude isn’t valid.'),
  lng: z.number({ required_error: 'Missing location.', invalid_type_error: 'Missing location.' }).min(-180, 'That longitude isn’t valid.').max(180, 'That longitude isn’t valid.'),
});

/** A rider reports their position for the order they are delivering. Only the latest position per order is kept. */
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
    const { error } = await admin.from('rider_locations')
      .upsert({ order_id: order.id, lat: body.lat, lng: body.lng, recorded_at: deps.now().toISOString() }, { onConflict: 'order_id' });
    if (error) throw new Error(error.message);
    return { ok: true };
  },
});
