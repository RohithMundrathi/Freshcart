import { z } from '../_shared/deps.ts';
import { HttpError, unwrap } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { inr } from '../_shared/pricing.ts';
import { REFUND_CEILING_PAISE } from '../_shared/staff.ts';
import { ProviderError, refundPayment, type RazorpayRefund } from '../_shared/razorpay.ts';
import { STAFF } from '../_shared/staff.ts';

const schema = z.object({
  order_item_id: z.string({ required_error: 'Missing item.' }).uuid('Missing item.'),
  qty: z.number({ required_error: 'Enter a quantity.', invalid_type_error: 'Enter a quantity.' }).int('Enter whole units.').min(1, 'Refund at least 1.'),
  reason: z.string({ required_error: 'Enter a reason.' }).trim().min(1, 'Enter a reason.').max(200, 'Keep the reason under 200 characters.'),
});

type Refund = {
  id: string; order_id: string; qty: number; amount_paise: number; destination: 'original' | 'wallet'; status: string;
  item_name: string; public_id: string; user_id: string; payment_id: string | null; razorpay_refund_id: string | null;
};

/**
 * Refunds one item (or part of its quantity) on a delivered order (admins only). refund_order_item_tx decides the
 * amount and where it goes under the order lock; the wallet is credited there. For 'original' this asks Razorpay to
 * refund the amount; if Razorpay refuses outright, the row is marked failed (nothing moved) and the admin can try again. An unclear result stays pending.
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.refunds,
  run: async ({ admin, user, body, deps }) => {
    // The role's ceiling, checked before any money moves (the same limits the Team & roles screen shows).
    const ceiling = REFUND_CEILING_PAISE[user.staffRole ?? ''];
    if (ceiling !== undefined) {
      const { data: item } = await admin.from('order_items').select('price_paise').eq('id', body.order_item_id).maybeSingle();
      if (item && item.price_paise * body.qty > ceiling) throw new HttpError(403, 'REFUND_LIMIT', `Your role can refund up to ${inr(ceiling)} at a time. Ask a finance or super admin.`);
    }
    const r = unwrap<Refund>(await admin.rpc('refund_order_item_tx', { p_item: body.order_item_id, p_qty: body.qty, p_reason: body.reason, p_admin: user.id }));
    if (r.destination === 'wallet') return r;

    let rf: RazorpayRefund;
    try {
      rf = await refundPayment(deps.fetch, r.payment_id!, r.amount_paise, { item_refund_id: r.id, order: r.public_id }, `i:${r.id}`);
    } catch (e) {
      console.error('item refund failed', r.id, e);
      // Only a definite refusal (4xx) frees the quantity. After a timeout or 5xx Razorpay may have accepted it: leave the row
      // pending so a retry can't refund twice; the webhook settles it (refund.processed) or finance checks Razorpay.
      if (e instanceof ProviderError && !e.retryable) await admin.from('order_item_refunds').update({ status: 'failed' }).eq('id', r.id);
      else throw new HttpError(502, 'PAYMENT_PROVIDER', 'We couldn’t confirm this refund with the payment provider. Don’t retry yet: it may still go through. Check the refund status in a few minutes.');
      throw new HttpError(502, 'PAYMENT_PROVIDER', 'The payment provider didn’t accept this refund. No money moved; try again in a moment.');
    }
    await admin.from('order_item_refunds').update({ razorpay_refund_id: rf.id }).eq('id', r.id);
    await admin.from('notifications').insert({
      user_id: r.user_id, kind: 'order', title: 'Refund started', data: { order_id: r.order_id },
      body: `Refund of ${inr(r.amount_paise)} for ${r.item_name} (${r.public_id}) is on its way to your original payment method in 5–7 days.`,
    });
    return { ...r, razorpay_refund_id: rf.id };
  },
});
