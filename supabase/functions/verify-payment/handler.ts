import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { getPayment, storedMethod, verifyCheckoutSignature } from '../_shared/razorpay.ts';

const schema = z.object({
  order_id: z.string({ required_error: 'Missing order.' }).uuid('Missing order.'),
  razorpay_payment_id: z.string({ required_error: 'Missing payment details.' }).min(1, 'Missing payment details.'),
  razorpay_signature: z.string({ required_error: 'Missing payment details.' }).min(1, 'Missing payment details.'),
});

/** Verifies the checkout signature the app received from Razorpay and marks the person's own order paid (the webhook does the same, whichever arrives first wins). */
export const handler = handle({
  schema,
  run: async ({ admin, user, body, deps }) => {
    const { data: order } = await admin.from('orders').select('id, razorpay_order_id, payment_status, status')
      .eq('id', body.order_id).eq('user_id', user.id).maybeSingle();
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'We couldn’t find that order.');
    if (!order.razorpay_order_id) throw new HttpError(400, 'NOT_ONLINE', 'This order is paid on delivery.');

    if (!(await verifyCheckoutSignature(order.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature))) {
      throw new HttpError(400, 'BAD_SIGNATURE', 'We couldn’t verify that payment. If money was taken, it will be refunded — contact support with your order number.');
    }

    const { data, error } = await admin.rpc('mark_order_paid', { p_order: order.id, p_payment_id: body.razorpay_payment_id });
    if (error) throw new Error(error.message);
    if (data === 'cancelled') throw new HttpError(409, 'ORDER_CANCELLED', 'This order was cancelled, so your payment will be refunded.');
    // This call can beat the webhook, so record the method used inside Razorpay here too; the payment is already settled, so a lookup failure only costs the label.
    let paymentMethod: string | null = null;
    try {
      const pay = await getPayment(deps.fetch, body.razorpay_payment_id);
      if (pay.method) {
        paymentMethod = storedMethod(pay.method);
        await admin.from('orders').update({ payment_method: paymentMethod }).eq('id', order.id);
      }
    } catch (e) {
      console.error('verify-payment: payment method lookup failed', order.id, e);
    }
    return { order_id: order.id, payment_status: 'paid', payment_method: paymentMethod, result: data };
  },
});
