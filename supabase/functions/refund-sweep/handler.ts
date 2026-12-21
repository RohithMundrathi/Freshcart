import { handleRaw } from '../_shared/http.ts';
import { requireInternalSecret } from '../_shared/internal.ts';
import { listRefunds, ProviderError, refundPayment } from '../_shared/razorpay.ts';

const WAIT_MS = 5 * 60_000; // leave cancel-order and the webhook time to finish their own attempt
// Pauses between orders (and longer after a 429) so one run doesn't trip Razorpay's rate limit; tests set 0.
export const PACE_MS = { value: 400, afterLimit: 2000 };

type Stuck = { id: string; public_id: string; total_paise: number; wallet_paise: number; razorpay_payment_id: string | null; status_history: { status?: string; at?: string }[] | null };

/**
 * Internal, cron every 10 minutes (shared secret, no JWT). Finds whole-order refunds that never started (cancelled,
 * 'refund_pending', paid online, no razorpay_refund_id) and starts them. Razorpay's refunds for the payment are read
 * first: if one already exists (a call that timed out but went through, or one made before refund ids were stored), its
 * id is stored instead of refunding twice. The webhook's refund.processed then marks the order refunded.
 */
export const handler = handleRaw(async (req, _raw, deps) => {
  requireInternalSecret(req);
  const admin = deps.admin();
  const { data, error } = await admin.from('orders')
    .select('id, public_id, total_paise, wallet_paise, razorpay_payment_id, status_history')
    .eq('payment_status', 'refund_pending').is('razorpay_refund_id', null).is('refund_error', null)
    .order('placed_at', { ascending: false }).limit(50); // newest first: fresh refunds aren't stuck behind old ones
  if (error) throw new Error(error.message);

  const cutoff = deps.now().getTime() - WAIT_MS;
  const out = { checked: 0, started: 0, found: 0, failed: 0, parked: 0 };
  for (const o of (data ?? []) as Stuck[]) {
    const cancelledAt = [...(o.status_history ?? [])].reverse().find((h) => h.status === 'cancelled')?.at;
    if (!o.razorpay_payment_id || !cancelledAt || new Date(cancelledAt).getTime() > cutoff) continue;
    if (out.checked++ > 0) await new Promise((r) => setTimeout(r, PACE_MS.value));
    try {
      const existing = (await listRefunds(deps.fetch, o.razorpay_payment_id)).find((r) => r.status !== 'failed');
      let id = existing?.id;
      if (id) out.found++;
      else {
        const { data: items } = await admin.from('order_item_refunds').select('amount_paise, status').eq('order_id', o.id).eq('destination', 'original');
        const itemPaise = ((items ?? []) as { amount_paise: number; status: string }[]).filter((r) => r.status !== 'failed').reduce((s, r) => s + r.amount_paise, 0);
        const amount = o.total_paise - (o.wallet_paise ?? 0) - itemPaise;
        if (amount <= 0) continue;
        id = (await refundPayment(deps.fetch, o.razorpay_payment_id, amount, { order: o.public_id, reason: 'refund_retry' }, `o:${o.id}`)).id;
        out.started++;
      }
      await admin.from('orders').update({ razorpay_refund_id: id }).eq('id', o.id);
    } catch (e) {
      console.error('refund-sweep', o.public_id, e);
      if (e instanceof ProviderError && !e.retryable) {
        // Razorpay refused (a 4xx): retrying can't help and would use up the rate limit real refunds need. Park it for staff.
        await admin.from('orders').update({ refund_error: `Razorpay refused the refund: ${e.detail ?? e.message} Refund it from the Razorpay dashboard.` }).eq('id', o.id);
        out.parked++;
        continue;
      }
      out.failed++; // tried again on the next run
      // Skip it, not stop: one order Razorpay keeps rate-limiting must not block every refund behind it.
      if (e instanceof ProviderError && e.rateLimited) await new Promise((r) => setTimeout(r, PACE_MS.afterLimit));
    }
  }
  return out;
});
