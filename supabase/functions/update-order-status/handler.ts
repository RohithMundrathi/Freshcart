import { z } from '../_shared/deps.ts';
import { HttpError, unwrap } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { STAFF } from '../_shared/staff.ts';

const schema = z.object({
  order_id: z.string({ required_error: 'Missing order.' }).uuid('Missing order.'),
  /** Needed when sending an order out for delivery, unless one is already assigned. */
  rider_id: z.string().uuid('Choose a valid rider.').nullish(),
});

const NEXT: Record<string, string> = { placed: 'confirmed', confirmed: 'packed', packed: 'out_for_delivery', out_for_delivery: 'delivered' };

/**
 * Moves an order to its next status (placed, confirmed, packed, out for delivery, delivered), appends to status_history and
 * notifies the customer. Admins can move any order; a rider can only mark their own out-for-delivery order delivered.
 */
export const handler = handle({
  schema,
  roles: ['admin', 'rider'],
  staff: STAFF.orders,
  run: async ({ admin, user, body }) => {
    const { data: order } = await admin.from('orders')
      .select('id, public_id, status, payment_status, payment_method, rider_id').eq('id', body.order_id).maybeSingle();
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'We couldn’t find that order.');

    const next = NEXT[order.status];
    if (!next) throw new HttpError(409, 'NO_NEXT_STATUS', `${order.public_id} is already ${order.status.replace(/_/g, ' ')}.`);
    if (order.payment_status === 'pending') throw new HttpError(409, 'PAYMENT_PENDING', `${order.public_id} is still waiting for payment.`);

    if (user.role === 'rider') {
      const { data: rider } = await admin.from('riders').select('id').eq('user_id', user.id).maybeSingle();
      if (next !== 'delivered' || !rider || rider.id !== order.rider_id) {
        throw new HttpError(403, 'FORBIDDEN', 'Only the assigned rider or an admin can do that.');
      }
    }

    let riderId: string | null = null;
    if (next === 'out_for_delivery') {
      riderId = body.rider_id ?? order.rider_id;
      if (!riderId) throw new HttpError(400, 'RIDER_REQUIRED', 'Choose a rider before sending this order out.');
      const { data: rider } = await admin.from('riders').select('id').eq('id', riderId).maybeSingle();
      if (!rider) throw new HttpError(404, 'RIDER_NOT_FOUND', 'We couldn’t find that rider.');
    }

    const res = unwrap<{ status: string; public_id: string }>(
      await admin.rpc('advance_order', { p_order: order.id, p_from: order.status, p_to: next, p_rider: riderId, p_actor: user.id }),
    );
    return { order_id: order.id, public_id: res.public_id, status: res.status, rider_id: riderId ?? order.rider_id };
  },
});
