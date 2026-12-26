import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handleRaw, parseJson } from '../_shared/http.ts';
import { refundPayment, storedMethod, verifyWebhookSignature } from '../_shared/razorpay.ts';
import type { Db } from '../_shared/supabase.ts';

const event = z.object({
  event: z.string(),
  payload: z.object({
    payment: z.object({ entity: z.object({ id: z.string(), order_id: z.string().nullish(), amount: z.number(), method: z.string().nullish() }) }).optional(),
    refund: z.object({ entity: z.object({ id: z.string(), payment_id: z.string(), notes: z.unknown().optional() }) }).optional(),
  }).default({}),
});

const HANDLED = new Set(['payment.captured', 'payment.failed', 'refund.processed', 'refund.failed']);

const orderByRazorpayId =async (admin: Db, rzpOrderId: string) => {
  const { data } = await admin.from('orders').select('id, total_paise, wallet_paise, payment_status, status').eq('razorpay_order_id', rzpOrderId).maybeSingle();
  return data as { id: string; total_paise: number; wallet_paise?: number; payment_status: string; status: string } | null;
};

/**
 * Razorpay webhook (no JWT; the HMAC signature is the authentication). Every branch is safe to repeat, because Razorpay
 * retries: captured -> paid and confirmed, failed attempt -> left open for a retry, refund processed -> refunded.
 * Unknown events and unknown orders get a 200 so they are not retried forever.
 */
export const handler = handleRaw(async (req, raw, deps) => {
  const sig = req.headers.get('x-razorpay-signature') ?? '';
  if (!(await verifyWebhookSignature(raw, sig))) throw new HttpError(401, 'BAD_SIGNATURE', 'Signature check failed.');

  // Any non-2xx is retried for 24 hours and then the webhook is switched off, so an event we don't handle gets its 200
  // before its payload is checked against a shape it might not have.
  const { event: kind } = parseJson(raw, z.object({ event: z.string() }));
  if (!HANDLED.has(kind)) return { ok: true, ignored: kind };
  const { event: name, payload } = parseJson(raw, event);
  const admin = deps.admin();

  if (name === 'payment.captured' && payload.payment) {
    const pay = payload.payment.entity;
    const order = pay.order_id ? await orderByRazorpayId(admin, pay.order_id) : null;
    if (!order) return { ok: true, ignored: 'unknown_order' };
    const due = order.total_paise - (order.wallet_paise ?? 0); // the wallet part was never charged online
    if (pay.amount !== due) {
      console.error('razorpay amount mismatch', { order: order.id, paid: pay.amount, expected: due });
      return { ok: true, ignored: 'amount_mismatch' };
    }
    const { data, error } = await admin.rpc('mark_order_paid', { p_order: order.id, p_payment_id: pay.id });
    if (error) throw new Error(error.message);
    if (data === 'cancelled') {
      // Razorpay re-delivers and reorders events: a repeat must not refund twice or turn 'refunded' back into 'refund_pending'.
      if (order.payment_status === 'refund_pending' || order.payment_status === 'refunded') return { ok: true, ignored: 'already_refunding' };
      // Money arrived for an order that was already cancelled (e.g. payment.failed raced a retry): give it back.
      await admin.from('orders').update({ razorpay_payment_id: pay.id, payment_status: 'refund_pending' }).eq('id', order.id).neq('payment_status', 'refunded'); // a late replay must not reopen a settled refund
      try {
        const rf = await refundPayment(deps.fetch, pay.id, pay.amount, { reason: 'order_cancelled' }, `o:${order.id}`);
        await admin.from('orders').update({ razorpay_refund_id: rf.id }).eq('id', order.id);
      } catch (e) {
        console.error('refund failed, refund-sweep will retry', order.id, e); // refund_pending without a refund id
      }
    } else if (pay.method) {
      // Record what the customer actually paid with in Razorpay (they can switch from UPI to card there).
      await admin.from('orders').update({ payment_method: storedMethod(pay.method) }).eq('id', order.id);
    }
    return { ok: true, result: data };
  }

  // A failed attempt is not the end: Razorpay's sheet offers "Retry" on the same Razorpay order, and cancelling here made
  // that retry take money for an order that no longer existed. The app cancels when the customer leaves the payment
  // screen, and expire_unpaid_orders releases anything still unpaid after 30 minutes.
  if (name === 'payment.failed') {
    console.log('razorpay payment attempt failed', payload.payment?.entity.order_id);
    return { ok: true, ignored: 'attempt_failed' };
  }

  // Item refunds (refund-item) first: found by the refund id, or by our notes if the id wasn't stored yet. Only a refund
  // that isn't one of those may mark the whole order refunded (mark_order_refunded also needs refund_pending).
  if ((name === 'refund.processed' || name === 'refund.failed') && payload.refund) {
    const rf = payload.refund.entity;
    const noteId = (rf.notes as { item_refund_id?: unknown } | null | undefined)?.item_refund_id;
    let { data: item } = await admin.from('order_item_refunds').select('id, status').eq('razorpay_refund_id', rf.id).maybeSingle();
    if (!item && typeof noteId === 'string') ({ data: item } = await admin.from('order_item_refunds').select('id, status').eq('id', noteId).maybeSingle());
    if (item) {
      const done = name === 'refund.processed'
        ? { status: 'processed', processed_at: deps.now().toISOString(), razorpay_refund_id: rf.id }
        : { status: 'failed', razorpay_refund_id: rf.id };
      if (item.status === 'pending') await admin.from('order_item_refunds').update(done).eq('id', item.id).eq('status', 'pending');
      return { ok: true, item_refund: item.status === 'pending' ? done.status : item.status };
    }
    if (name === 'refund.failed') return { ok: true, ignored: name };
    const { data, error } = await admin.rpc('mark_order_refunded', { p_payment_id: rf.payment_id });
    if (error) throw new Error(error.message);
    return { ok: true, updated: data };
  }

  return { ok: true, ignored: name };
});
