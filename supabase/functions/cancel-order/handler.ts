import { z } from '../_shared/deps.ts';
import { HttpError, unwrap } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { refundPayment } from '../_shared/razorpay.ts';
import { STAFF } from '../_shared/staff.ts';

const schema = z.object({
  order_id: z.string({ required_error: 'Missing order.' }).uuid('Missing order.'),
  reason: z.string().trim().max(200, 'Keep the reason under 200 characters.').nullish(),
});

const STATUS_TEXT: Record<string, string> = {
  packed: 'packed', out_for_delivery: 'out for delivery', delivered: 'delivered', cancelled: 'cancelled',
};

/**
 * Cancels the person's own order while it is placed or confirmed: stock back, slot and coupon released, wallet money
 * credited back (once, in cancel_order_tx), reason saved, refund of the online part started if it was paid, and a
 * notification sent. Safe to repeat.
 */
export const handler = handle({
  schema,
  // Staff cancelling for a customer (any order, and a full refund) need order rights, as in update-order-status.
  staff: STAFF.orders,
  run: async ({ admin, user, body, deps }) => {
    // Customers can cancel only their own orders; staff with order rights (the admin Orders panel) can cancel any.
    let q = admin.from('orders')
      .select('id, public_id, status, payment_status, razorpay_payment_id, total_paise, wallet_paise')
      .eq('id', body.order_id);
    if (user.role !== 'admin') q = q.eq('user_id', user.id);
    const { data: order } = await q.maybeSingle();
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'We couldn’t find that order.');
    if (order.status === 'cancelled') return { order_id: order.id, status: 'cancelled', refund: 'none', already: true };
    if (!['placed', 'confirmed'].includes(order.status)) {
      throw new HttpError(409, 'NOT_CANCELLABLE', `${order.public_id} is already ${STATUS_TEXT[order.status] ?? order.status} and can’t be cancelled. Contact support for help.`);
    }

    const reason = body.reason || 'Cancelled by you';
    // An online order still waiting for its payment was never paid: record it as failed, not left 'pending'.
    const payStatus = order.payment_status === 'pending' ? 'failed' : null;
    const res = unwrap<{ changed: boolean; payment_status: string }>(await admin.rpc('cancel_order_tx', { p_order: order.id, p_reason: reason, p_payment_status: payStatus }));
    if (!res.changed) return { order_id: order.id, status: 'cancelled', refund: 'none', already: true };

    // Decide on the refund from the status the locked transaction left, not the read above: a payment captured while the
    // cancel ran is 'paid' there (cancel_order_tx keeps it), and its payment id is only on the row now.
    let refund: 'none' | 'started' | 'delayed' = 'none';
    if (res.payment_status === 'paid') {
      const { data: paid } = await admin.from('orders').select('razorpay_payment_id').eq('id', order.id).single();
      if (paid?.razorpay_payment_id) order.razorpay_payment_id = paid.razorpay_payment_id;
    }
    if (res.payment_status === 'paid' && order.razorpay_payment_id) {
      await admin.from('orders').update({ payment_status: 'refund_pending' }).eq('id', order.id);
      try {
        // Only the part paid online; cancel_order_tx has already put the wallet part back in the wallet.
        const rf = await refundPayment(deps.fetch, order.razorpay_payment_id, order.total_paise - (order.wallet_paise ?? 0), { order: order.public_id, reason: 'cancelled_by_customer' }, `o:${order.id}`);
        await admin.from('orders').update({ razorpay_refund_id: rf.id }).eq('id', order.id);
        refund = 'started';
      } catch (e) {
        // The order is cancelled either way; it stays 'refund_pending' with no refund id and refund-sweep retries it.
        console.error('refund failed', order.id, e);
        refund = 'delayed';
      }
    }

    // The customer is told by the orders_status_notify trigger, which also sends the push.
    return { order_id: order.id, status: 'cancelled', refund };
  },
});
