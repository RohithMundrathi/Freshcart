import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handleRaw, parseJson } from '../_shared/http.ts';
import { refundPayment, verifyWebhookSignature } from '../_shared/razorpay.ts';
import type { Db } from '../_shared/supabase.ts';

const event = z.object({
  event: z.string(),
  payload: z.object({
    payment: z.object({ entity: z.object({ id: z.string(), order_id: z.string().nullish(), amount: z.number() }) }).optional(),
    refund: z.object({ entity: z.object({ payment_id: z.string() }) }).optional(),
  }).default({}),
});

const orderByRazorpayId = async (admin: Db, rzpOrderId: string) => {
  const { data } = await admin.from('orders').select('id, total_paise, payment_status, status').eq('razorpay_order_id', rzpOrderId).maybeSingle();
  return data as { id: string; total_paise: number; payment_status: string; status: string } | null;
};

/**
 * Razorpay webhook (no JWT; the HMAC signature is the authentication). Every branch is safe to repeat, because Razorpay
 * retries: captured -> paid and confirmed, failed -> cancelled with stock restored, refund processed -> refunded.
 * Unknown events and unknown orders get a 200 so they are not retried forever.
 */
export const handler = handleRaw(async (req, raw, deps) => {
  const sig = req.headers.get('x-razorpay-signature') ?? '';
  if (!(await verifyWebhookSignature(raw, sig))) throw new HttpError(401, 'BAD_SIGNATURE', 'Signature check failed.');

  const { event: name, payload } = parseJson(raw, event);
  const admin = deps.admin();

  if (name === 'payment.captured' && payload.payment) {
    const pay = payload.payment.entity;
    const order = pay.order_id ? await orderByRazorpayId(admin, pay.order_id) : null;
    if (!order) return { ok: true, ignored: 'unknown_order' };
    if (pay.amount !== order.total_paise) {
      console.error('razorpay amount mismatch', { order: order.id, paid: pay.amount, expected: order.total_paise });
      return { ok: true, ignored: 'amount_mismatch' };
    }
    const { data, error } = await admin.rpc('mark_order_paid', { p_order: order.id, p_payment_id: pay.id });
    if (error) throw new Error(error.message);
    if (data === 'cancelled') {
      // Money arrived for an order that was already cancelled (e.g. payment.failed raced a retry): give it back.
      await admin.from('orders').update({ razorpay_payment_id: pay.id, payment_status: 'refund_pending' }).eq('id', order.id);
      await refundPayment(deps.fetch, pay.id, pay.amount, { reason: 'order_cancelled' });
    }
    return { ok: true, result: data };
  }

  if (name === 'payment.failed' && payload.payment?.entity.order_id) {
    const order = await orderByRazorpayId(admin, payload.payment.entity.order_id);
    // Only an order still waiting for its first payment is cancelled; a paid order is never touched by a failed attempt.
    if (!order || order.payment_status !== 'pending') return { ok: true, ignored: 'not_pending' };
    const { error } = await admin.rpc('cancel_order_tx', { p_order: order.id, p_reason: 'Payment failed', p_payment_status: 'failed' });
    if (error && !error.message.startsWith('NOT_CANCELLABLE')) throw new Error(error.message);
    return { ok: true };
  }

  if (name === 'refund.processed' && payload.refund) {
    const { data, error } = await admin.rpc('mark_order_refunded', { p_payment_id: payload.refund.entity.payment_id });
    if (error) throw new Error(error.message);
    return { ok: true, updated: data };
  }

  return { ok: true, ignored: name };
});
