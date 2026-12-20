import { z } from '../_shared/deps.ts';
import { HttpError, unwrap } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { refundPayment } from '../_shared/razorpay.ts';

const schema = z.object({
  order_id: z.string({ required_error: 'Missing order.' }).uuid('Missing order.'),
  reason: z.string().trim().max(200, 'Keep the reason under 200 characters.').nullish(),
});

const STATUS_TEXT: Record<string, string> = {
  packed: 'packed', out_for_delivery: 'out for delivery', delivered: 'delivered', cancelled: 'cancelled',
};

/**
 * Cancels the person's own order while it is placed or confirmed: stock back, slot and coupon released, reason saved, refund
 * started if it was paid, and a notification sent. Safe to repeat.
 */
export const handler = handle({
  schema,
  run: async ({ admin, user, body, deps }) => {
    const { data: order } = await admin.from('orders')
      .select('id, public_id, status, payment_status, razorpay_payment_id, total_paise')
      .eq('id', body.order_id).eq('user_id', user.id).maybeSingle();
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'We couldn’t find that order.');
    if (order.status === 'cancelled') return { order_id: order.id, status: 'cancelled', refund: 'none', already: true };
    if (!['placed', 'confirmed'].includes(order.status)) {
      throw new HttpError(409, 'NOT_CANCELLABLE', `${order.public_id} is already ${STATUS_TEXT[order.status] ?? order.status} and can’t be cancelled. Contact support for help.`);
    }

    const reason = body.reason || 'Cancelled by you';
    const res = unwrap<{ changed: boolean }>(await admin.rpc('cancel_order_tx', { p_order: order.id, p_reason: reason, p_payment_status: null }));
    if (!res.changed) return { order_id: order.id, status: 'cancelled', refund: 'none', already: true };

    let refund: 'none' | 'started' | 'delayed' = 'none';
    if (order.payment_status === 'paid' && order.razorpay_payment_id) {
      await admin.from('orders').update({ payment_status: 'refund_pending' }).eq('id', order.id);
      try {
        await refundPayment(deps.fetch, order.razorpay_payment_id, order.total_paise, { order: order.public_id, reason: 'cancelled_by_customer' });
        refund = 'started';
      } catch (e) {
        // The order is cancelled either way; the refund stays 'refund_pending' for follow-up.
        console.error('refund failed', order.id, e);
        refund = 'delayed';
      }
    }

    // The customer is told by the orders_status_notify trigger, which also sends the push.
    return { order_id: order.id, status: 'cancelled', refund };
  },
});
