import { assertEquals } from 'jsr:@std/assert@1';
import { checkCoupon, computeQuote, inr, MAX_LINE_QTY, type CartLine, type CouponRule, type CouponUsage, type PriceSettings } from './pricing.ts';

const settings: PriceSettings = { delivery_fee_paise: 2500, free_above_paise: 29900, handling_fee_paise: 500, rain_fee_paise: 2000 };
const now = new Date('2026-12-14T05:30:00Z');
const noUse: CouponUsage = { total: 0, byUser: 0, userOrders: 0 };
const line = (o: Partial<CartLine> = {}): CartLine => ({ product_id: 'tomato', name: 'Tomato', unit: 'kg', qty: 2, price_paise: 4000, mrp_paise: 5200, stock: 42, is_active: true, ...o });
const coupon = (o: Partial<CouponRule> = {}): CouponRule => ({
  code: 'FRESH30', title: '30% off up to ₹100', detail: 'On orders above ₹199', type: 'pct', value: 30, cap_paise: 10000, min_paise: 19900,
  first_order_only: false, active: true, starts_at: null, expires_at: null, max_uses: null, per_user_limit: null, ...o,
});
const quote = (lines: CartLine[], c: CouponRule | null = null, mode: 'normal' | 'rain' | 'closed' = 'normal', code = 'FRESH30') =>
  computeQuote({ lines, coupon: code && (c || code) ? { code, rule: c, usage: noUse } : null, settings, mode, now });

Deno.test('inr groups digits the Indian way', () => {
  assertEquals(inr(124000), '₹1,240');
  assertEquals(inr(1234500), '₹12,345');
  assertEquals(inr(4900), '₹49');
});

Deno.test('quote adds delivery and handling below the free-delivery line', () => {
  const q = computeQuote({ lines: [line()], coupon: null, settings, mode: 'normal', now });
  assertEquals([q.subtotal_paise, q.delivery_paise, q.handling_paise, q.rain_paise, q.total_paise], [8000, 2500, 500, 0, 11000]);
  assertEquals(q.mrp_total_paise, 10400);
  assertEquals(q.savings_paise, 2400);
  assertEquals(q.amount_to_free_delivery_paise, 21900);
});

Deno.test('delivery is free at the threshold', () => {
  const q = computeQuote({ lines: [line({ qty: 8, price_paise: 4000 })], coupon: null, settings: { ...settings, free_above_paise: 32000 }, mode: 'normal', now });
  assertEquals([q.delivery_paise, q.free_delivery, q.amount_to_free_delivery_paise, q.delivery_waived_paise], [0, true, 0, 2500]);
});

Deno.test('rain fee applies only in rain mode and never to an empty cart', () => {
  assertEquals(quote([line()], null, 'rain', '').rain_paise, 2000);
  assertEquals(quote([line()], null, 'closed', '').rain_paise, 0);
  assertEquals(quote([], null, 'rain', '').total_paise, 0);
});

Deno.test('percentage coupon is capped', () => {
  const q = quote([line({ qty: 10, price_paise: 4000 })], coupon()); // 40000 * 30% = 12000 -> capped at 10000
  assertEquals(q.discount_paise, 10000);
  assertEquals(q.total_paise, 40000 - 10000 + 0 + 500);
  assertEquals(q.coupon?.code, 'FRESH30');
});

Deno.test('coupon below the minimum says how much to add', () => {
  const q = quote([line({ qty: 3, price_paise: 5000 })], coupon()); // 15000, needs 19900
  assertEquals(q.coupon_error, { code: 'COUPON_MIN_SUBTOTAL', message: 'Add ₹49 more to use FRESH30' });
  assertEquals(q.discount_paise, 0);
});

Deno.test('free-delivery coupon waives the fee', () => {
  const free = coupon({ code: 'FREEDEL', type: 'delivery', value: 0, cap_paise: null, min_paise: 0 });
  const q = quote([line()], free, 'normal', 'FREEDEL');
  assertEquals([q.delivery_paise, q.free_delivery, q.amount_to_free_delivery_paise], [0, true, 0]);
});

Deno.test('flat coupon never exceeds the subtotal', () => {
  const flat = coupon({ code: 'WELCOME50', type: 'flat', value: 5000, cap_paise: null, min_paise: 0 });
  assertEquals(quote([line({ qty: 1, price_paise: 3000 })], flat, 'normal', 'WELCOME50').discount_paise, 3000);
});

Deno.test('unknown coupon code is invalid', () => {
  assertEquals(quote([line()], null).coupon_error?.code, 'COUPON_INVALID');
});

Deno.test('out-of-stock and short-stock lines are warned about and left out of the totals', () => {
  const q = computeQuote({
    lines: [line(), line({ product_id: 'capsicum', name: 'Capsicum', stock: 0 }), line({ product_id: 'carrot', name: 'Carrot', qty: 5, stock: 3 }), line({ product_id: 'x', name: 'Gone', is_active: false })],
    coupon: null, settings, mode: 'normal', now,
  });
  assertEquals(q.subtotal_paise, 8000);
  assertEquals(q.warnings.map((w) => [w.name, w.code, w.available_qty]), [['Capsicum', 'OUT_OF_STOCK', 0], ['Carrot', 'LOW_STOCK', 3], ['Gone', 'UNAVAILABLE', 0]]);
  assertEquals(q.warnings[1].message, 'Only 3 Carrot left. Reduce the quantity to order it.');
  assertEquals(q.lines.map((l) => l.available), [true, false, false, false]);
});

Deno.test('coupon rules: dates, uses, per-user limit, first order', () => {
  const at = (c: CouponRule, u: Partial<CouponUsage> = {}) => checkCoupon(c, c.code, 50000, { ...noUse, ...u }, now);
  assertEquals(at(coupon({ expires_at: '2026-12-01T00:00:00Z' })), { ok: false, code: 'COUPON_EXPIRED', message: 'FRESH30 has expired' });
  assertEquals((at(coupon({ starts_at: '2027-01-01T00:00:00Z' })) as { code: string }).code, 'COUPON_NOT_STARTED');
  assertEquals((at(coupon({ max_uses: 10 }), { total: 10 }) as { code: string }).code, 'COUPON_EXHAUSTED');
  assertEquals(at(coupon({ per_user_limit: 1 }), { byUser: 1 }), { ok: false, code: 'COUPON_USER_LIMIT', message: 'You’ve already used FRESH30' });
  assertEquals((at(coupon({ first_order_only: true }), { userOrders: 1 }) as { code: string }).code, 'COUPON_FIRST_ORDER');
  assertEquals((at(coupon({ active: false })) as { code: string }).code, 'COUPON_INVALID');
  assertEquals(at(coupon({ max_uses: 10 }), { total: 9 }).ok, true);
});

// ---------------------------------------------------------------- edge cases around free delivery and coupons
// Free delivery is decided on the item total BEFORE the coupon: a coupon must never take free delivery away.

Deno.test('cart above the free-delivery line keeps free delivery when a coupon takes it below', () => {
  // 4 × ₹80 = ₹320 ≥ ₹299; FRESH30 takes ₹96 off → pays ₹224 of items, still no delivery fee.
  const q = quote([line({ qty: 4, price_paise: 8000, mrp_paise: 9000 })], coupon());
  assertEquals([q.subtotal_paise, q.discount_paise, q.delivery_paise, q.free_delivery], [32000, 9600, 0, true]);
  assertEquals(q.total_paise, 32000 - 9600 + 500);
  assertEquals(q.amount_to_free_delivery_paise, 0);
});

Deno.test('exactly at the line is free; one paisa under is not', () => {
  assertEquals(quote([line({ qty: 1, price_paise: 29900 })], null, 'normal', '').delivery_paise, 0);
  const under = quote([line({ qty: 1, price_paise: 29899 })], null, 'normal', '');
  assertEquals([under.delivery_paise, under.amount_to_free_delivery_paise], [2500, 1]);
});

Deno.test('flat coupon bigger than the cart: discount capped, total never negative, fees still charged', () => {
  const q = quote([line({ qty: 1, price_paise: 16000 })], coupon({ code: 'BIG', type: 'flat', value: 50000, min_paise: 0 }), 'normal', 'BIG');
  assertEquals([q.discount_paise, q.delivery_paise, q.handling_paise], [16000, 2500, 500]);
  assertEquals(q.total_paise, 3000);
});

Deno.test('sold-out line drops the cart below the line: the fee comes back and the coupon minimum is rechecked', () => {
  const lines = [line({ qty: 3, price_paise: 8000 }), line({ product_id: 'potato', name: 'Potato', qty: 2, price_paise: 5000, stock: 0 })];
  const q = quote(lines, coupon());
  // Only tomatoes count: ₹240 < ₹299 → delivery charged; ₹240 ≥ ₹199 → FRESH30 still valid (30% = ₹72).
  assertEquals([q.subtotal_paise, q.delivery_paise, q.discount_paise], [24000, 2500, 7200]);
  const tiny = quote([line({ qty: 1, price_paise: 10000 }), line({ product_id: 'potato', name: 'Potato', qty: 5, price_paise: 5000, stock: 0 })], coupon());
  assertEquals([tiny.subtotal_paise, tiny.discount_paise, tiny.coupon_error?.code], [10000, 0, 'COUPON_MIN_SUBTOTAL']);
});

Deno.test('rain fee is charged even when delivery is free', () => {
  const q = quote([line({ qty: 4, price_paise: 8000 })], null, 'rain', '');
  assertEquals([q.delivery_paise, q.rain_paise, q.total_paise], [0, 2000, 32000 + 500 + 2000]);
});

Deno.test('free-delivery coupon below the line: no fee and nothing more to add', () => {
  const q = quote([line({ qty: 1, price_paise: 5000 })], coupon({ code: 'FREEDEL', type: 'delivery', value: 0, min_paise: 0 }), 'normal', 'FREEDEL');
  assertEquals([q.delivery_paise, q.amount_to_free_delivery_paise, q.discount_paise], [0, 0, 0]);
});

Deno.test('more than MAX_LINE_QTY of one product is warned about and left out of the totals', () => {
  const q = computeQuote({
    lines: [line({ qty: MAX_LINE_QTY }), line({ product_id: 'onion', name: 'Onion', qty: MAX_LINE_QTY + 1, stock: 500 }), line({ product_id: 'rice', name: 'Rice', qty: 60, stock: 40 })],
    coupon: null, settings, mode: 'normal', now,
  });
  assertEquals(q.warnings.map((w) => [w.name, w.code, w.available_qty]), [['Onion', 'QTY_LIMIT', MAX_LINE_QTY], ['Rice', 'QTY_LIMIT', MAX_LINE_QTY]]);
  assertEquals(q.lines.map((l) => l.available), [true, false, false]);
});
