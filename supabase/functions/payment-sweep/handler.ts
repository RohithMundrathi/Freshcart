import { handleRaw } from '../_shared/http.ts';
import { requireInternalSecret } from '../_shared/internal.ts';
import { orderPayments, storedMethod } from '../_shared/razorpay.ts';

const WAIT_MS = 5 * 60_000; // the app's verify-payment and the webhook normally settle an order within seconds
const LOOKBACK_MS = 26 * 3_600_000; // Razorpay retries a webhook for 24 hours; past that only this sweep can notice
// Pauses between Razorpay calls so one run doesn't trip the rate limit; tests set 0.
export const PACE_MS = { value: 400 };

type Open = { id: string; public_id: string; razorpay_order_id: string | null; total_paise: number; wallet_paise: number | null; status: string };

/**
 * Internal, cron every 5 minutes (shared secret, no JWT). Razorpay's advice for money that matters: don't rely on the
 * webhook alone, ask the payments API. For each online order still waiting for payment, or cancelled as unpaid in the
 * last 26 hours, it asks Razorpay whether the order has a captured payment for the amount due:
 * - still waiting: mark it paid (the customer paid, but the app never verified and the webhook never arrived);
 * - already cancelled: the money must go back, so mark it refund_pending and refund-sweep refunds it.
 */
export const handler = handleRaw(async (req, _raw, deps) => {
  requireInternalSecret(req);
  const admin = deps.admin();
  const now = deps.now().getTime();
  const fields = 'id, public_id, razorpay_order_id, total_paise, wallet_paise, status';
  const [waiting, expired] = await Promise.all([
    admin.from('orders').select(fields).eq('payment_status', 'pending').eq('status', 'placed')
      .lte('placed_at', new Date(now - WAIT_MS).toISOString()).order('placed_at').limit(50),
    admin.from('orders').select(fields).eq('payment_status', 'failed').eq('status', 'cancelled')
      .is('razorpay_payment_id', null).gte('placed_at', new Date(now - LOOKBACK_MS).toISOString()).order('placed_at', { ascending: false }).limit(50),
  ]);
  if (waiting.error) throw new Error(waiting.error.message);
  if (expired.error) throw new Error(expired.error.message);

  const out = { checked: 0, paid: 0, refunding: 0, failed: 0 };
  for (const o of [...(waiting.data ?? []), ...(expired.data ?? [])] as Open[]) {
    if (!o.razorpay_order_id) continue; // place-order never reached Razorpay: nothing could have been paid
    if (out.checked++ > 0) await new Promise((r) => setTimeout(r, PACE_MS.value));
    try {
      const due = o.total_paise - (o.wallet_paise ?? 0); // the wallet part was never charged online
      const pay = (await orderPayments(deps.fetch, o.razorpay_order_id)).find((p) => p.status === 'captured' && p.amount === due);
      if (!pay) continue;
      let result = 'cancelled';
      if (o.status === 'placed') {
        const { data, error } = await admin.rpc('mark_order_paid', { p_order: o.id, p_payment_id: pay.id });
        if (error) throw new Error(error.message);
        result = data as string;
      }
      if (result === 'cancelled') {
        // Only an order still marked failed: the webhook or another run may have taken it over meanwhile.
        await admin.from('orders').update({ payment_status: 'refund_pending', razorpay_payment_id: pay.id })
          .eq('id', o.id).eq('payment_status', 'failed');
        out.refunding++;
      } else if (result === 'paid') {
        if (pay.method) await admin.from('orders').update({ payment_method: storedMethod(pay.method) }).eq('id', o.id);
        out.paid++;
      }
      console.log('payment-sweep', o.public_id, result, pay.id);
    } catch (e) {
      console.error('payment-sweep', o.public_id, e);
      out.failed++; // checked again on the next run
    }
  }
  return out;
});
