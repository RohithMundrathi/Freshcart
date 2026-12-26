import { z } from '../_shared/deps.ts';
import { HttpError, unwrap } from '../_shared/errors.ts';
import { handle, type Deps } from '../_shared/http.ts';
import { loadQuote, loadSlotDays, requireNonEmpty } from '../_shared/loaders.ts';
import { couponGuessLimit, rateLimit } from '../_shared/rate.ts';
import { createRazorpayOrder, razorpayKeyId } from '../_shared/razorpay.ts';
import { INSTANT_ID, instantOption, istNow } from '../_shared/slots.ts';
import type { Db } from '../_shared/supabase.ts';

const schema = z.object({
  address_id: z.string({ required_error: 'Choose a delivery address to continue.' }).uuid('Choose a delivery address to continue.'),
  slot_id: z.string({ required_error: 'Pick a delivery slot to continue.' }).min(1, 'Pick a delivery slot to continue.'),
  slot_date: z.string({ required_error: 'Pick a delivery date to continue.' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a delivery date to continue.'),
  payment_method: z.enum(['upi', 'gpay', 'phonepe', 'card', 'cod'], { errorMap: () => ({ message: 'Choose a payment method to continue.' }) }),
  coupon_code: z.string().trim().max(32, 'That coupon code is too long.').nullish(),
  // Only a yes/no: the amount is decided by place_order (min of balance and total), never by the app.
  use_wallet: z.boolean({ invalid_type_error: 'Choose whether to use your wallet.' }).optional(),
  // The total the customer was shown. Never used as the amount: only compared, so nobody pays a price they didn't see.
  // Optional so app versions that don't send it keep working.
  expected_total_paise: z.number().int().nonnegative().optional(),
});

/**
 * Orders one customer may have in progress at once (placed, confirmed, packed or on the way). COD orders never expire, so
 * without a cap one account could hold stock and slot capacity for everyone else.
 */
export const MAX_OPEN_ORDERS = 3;
const OPEN_STATUSES = ['placed', 'confirmed', 'packed', 'out_for_delivery'];
/** New checkouts per customer: far above real use, low enough that a script can't book every slot. */
const PLACE_LIMIT = { max: 10, windowSec: 600 } as const;

const SLOT_MESSAGE = {
  passed: 'That slot has passed. Pick a later slot.',
  full: 'That delivery slot is full. Pick another slot.',
  closed: 'We’re closed for today’s deliveries. Pick a slot from tomorrow.',
} as const;

interface PlacedOrder {
  order_id: string;
  public_id: string;
  total_paise: number;
  wallet_paise: number;
  payment_method: string;
  payment_status: string;
  is_preorder: boolean;
  razorpay_order_id: string | null;
}

/**
 * The response for a placed order. Online orders also get a Razorpay order, for what is left after the wallet, so the
 * app can open checkout. `wallet` orders (fully covered) and COD orders have nothing to pay online.
 */
async function finish(o: PlacedOrder, admin: Db, deps: Deps) {
  const out = {
    order_id: o.order_id, public_id: o.public_id, status: 'placed', payment_status: o.payment_status, payment_method: o.payment_method,
    total_paise: o.total_paise, wallet_paise: o.wallet_paise, is_preorder: o.is_preorder,
    razorpay_order_id: null as string | null, key_id: null as string | null, amount_paise: o.total_paise - o.wallet_paise, currency: 'INR',
  };
  if (o.payment_method === 'cod' || o.payment_method === 'wallet') return out;

  let rzp = o.razorpay_order_id;
  if (!rzp) {
    try {
      rzp = (await createRazorpayOrder(deps.fetch, out.amount_paise, o.public_id, { order_id: o.order_id })).id;
    } catch (e) {
      // No payment to wait for: give the stock, the slot and any wallet money back.
      await admin.rpc('cancel_order_tx', { p_order: o.order_id, p_reason: 'Payment could not be started', p_payment_status: 'failed' });
      throw e;
    }
    // Concurrent retries each create a Razorpay order; only the first one saved counts, and everyone gets that one,
    // so the app can never pay an order that verify-payment and the webhook would not find.
    const { data: saved } = await admin.from('orders').update({ razorpay_order_id: rzp })
      .eq('id', o.order_id).is('razorpay_order_id', null).select('razorpay_order_id');
    if (!saved?.length) {
      const { data: cur } = await admin.from('orders').select('razorpay_order_id').eq('id', o.order_id).single();
      rzp = cur?.razorpay_order_id ?? rzp;
    }
  }
  return { ...out, razorpay_order_id: rzp, key_id: razorpayKeyId() };
}

/**
 * Places an order. The cart is re-quoted here (never trust amounts from the app), then the `place_order` SQL function
 * locks stock, books the slot, records the coupon, snapshots address and items, clears the cart and inserts the order
 * in one transaction. Send an `Idempotency-Key` header and a retry returns the same order instead of a second one.
 * `slot_id: 'instant'` places an instant order for today (no slot booked) with `promised_by` = now + the max minutes.
 */
export const handler = handle({
  schema,
  run: async ({ admin, user, body, req, deps }) => {
    const key = req.headers.get('Idempotency-Key')?.trim() || null;
    if (key && key.length > 80) throw new HttpError(400, 'VALIDATION', 'The Idempotency-Key header is too long.');
    const now = deps.now();

    // A retry of a request that already worked: answer from the stored order (the cart is empty by now).
    if (key) {
      const { data: prev } = await admin.from('orders')
        .select('id, public_id, total_paise, wallet_paise, payment_method, payment_status, status, is_preorder, razorpay_order_id')
        .eq('user_id', user.id).eq('idempotency_key', key).maybeSingle();
      if (prev) {
        if (prev.status === 'cancelled') throw new HttpError(409, 'ORDER_CANCELLED', 'That order was cancelled. Start a new checkout.');
        return finish({ ...prev, order_id: prev.id }, admin, deps);
      }
    }

    // After the retry check: a retry of an order that worked is never limited.
    await rateLimit(admin, `place-order:${user.id}`, PLACE_LIMIT.max, PLACE_LIMIT.windowSec);
    const { count: open } = await admin.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', user.id).in('status', OPEN_STATUSES);
    if ((open ?? 0) >= MAX_OPEN_ORDERS) {
      throw new HttpError(409, 'TOO_MANY_OPEN_ORDERS', `You already have ${MAX_OPEN_ORDERS} orders on the way. Wait for one to be delivered, or cancel one, to place another.`);
    }

    const slots = await loadSlotDays(admin, now);
    // Instant: re-checked here (the admin may have switched it off, or the shop closed, since the slots were shown).
    const instant = body.slot_id === INSTANT_ID ? instantOption(slots.status, now) : null;
    if (body.slot_id === INSTANT_ID) {
      if (!instant) throw new HttpError(409, 'INSTANT_UNAVAILABLE', 'Instant delivery isn’t available right now. Pick a delivery slot.');
    } else {
      const slot = slots.days.find((d) => d.date === body.slot_date)?.slots.find((s) => s.id === body.slot_id);
      if (!slot) throw new HttpError(400, 'SLOT_UNAVAILABLE', 'Pick a delivery slot within the next 5 days.');
      if (!slot.available) throw new HttpError(409, 'SLOT_UNAVAILABLE', SLOT_MESSAGE[slot.reason!]);
    }

    const { quote, cart } = await loadQuote(admin, user.id, body.coupon_code, now);
    requireNonEmpty(cart);
    if (quote.warnings[0]) throw new HttpError(409, 'CART_UNAVAILABLE', quote.warnings[0].message);
    if (quote.coupon_error?.code === 'COUPON_INVALID') await couponGuessLimit(admin, user.id);
    if (quote.coupon_error) throw new HttpError(400, quote.coupon_error.code, quote.coupon_error.message);
    // A cart left open (or in the background) shows old prices or fees: charge only what the customer saw.
    if (body.expected_total_paise !== undefined && body.expected_total_paise !== quote.total_paise) {
      throw new HttpError(409, 'PRICE_CHANGED', 'Prices changed since you opened your cart. Check the new total and try again.');
    }

    const placed = unwrap<{ order_id: string; public_id: string; total_paise: number; wallet_paise?: number; payment_method: string; payment_status?: string; razorpay_order_id: string | null; existing: boolean }>(
      await admin.rpc('place_order', {
        p: {
          user_id: user.id,
          idempotency_key: key,
          address_id: body.address_id,
          ...(instant
            ? { slot_id: null, slot_label: instant.label, slot_date: istNow(now).date, promised_by: new Date(now.getTime() + instant.max_minutes * 60_000).toISOString() }
            : { slot_id: body.slot_id, slot_date: body.slot_date }),
          payment_method: body.payment_method,
          is_preorder: !slots.shop_open,
          coupon_code: quote.coupon?.code ?? null,
          use_wallet: body.use_wallet ?? false,
          quote: {
            subtotal_paise: quote.subtotal_paise, discount_paise: quote.discount_paise, delivery_paise: quote.delivery_paise,
            handling_paise: quote.handling_paise, rain_paise: quote.rain_paise, total_paise: quote.total_paise, mrp_total_paise: quote.mrp_total_paise,
          },
          lines: quote.lines.map((l) => ({ product_id: l.product_id, qty: l.qty, price_paise: l.price_paise })),
        },
      }),
    );
    // Saved for the order summary's struck-through fee. Not in place_order's transaction: if it fails the bill just shows FREE.
    if (!placed.existing && quote.delivery_waived_paise > 0) {
      await admin.from('orders').update({ delivery_fee_waived_paise: quote.delivery_waived_paise }).eq('id', placed.order_id);
    }
    return finish(
      {
        ...placed, wallet_paise: placed.wallet_paise ?? 0, is_preorder: !slots.shop_open,
        payment_status: placed.payment_status ?? (placed.payment_method === 'cod' ? 'cod_due' : 'pending'),
      },
      admin, deps,
    );
  },
});
