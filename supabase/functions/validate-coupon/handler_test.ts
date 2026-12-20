import { assertEquals } from 'jsr:@std/assert@1';
import { baseTables, fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const U = '11111111-1111-4111-8111-111111111111';
const rule = (o = {}) => ({ code: 'FRESH30', title: '30% off up to ₹100', detail: 'On orders above ₹199', type: 'pct', value: 30, cap_paise: 10000, min_paise: 19900, first_order_only: false, active: true, starts_at: null, expires_at: null, max_uses: null, per_user_limit: null, ...o });
const cart = (qty: number) => [{ user_id: U, qty, products: { id: 'tomato', name: 'Tomato', unit: 'kg', price_paise: 4000, mrp_paise: 5200, stock: 100, is_active: true } }];
const run = (code: string, qty: number, coupons = [rule()], extra = {}) =>
  handler(post({ code }), testDeps(fakeDb({ ...baseTables(), cart_items: cart(qty), coupons, ...extra }).db));

Deno.test('validate-coupon needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('validate-coupon asks for a code', async () => {
  const res = await run('', 10);
  assertEquals([res.status, (await res.json()).message], [400, 'Enter a coupon code.']);
});

Deno.test('validate-coupon returns the discount for a valid code', async () => {
  const res = await run('fresh30', 10); // subtotal 40000
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { code: 'FRESH30', title: '30% off up to ₹100', detail: 'On orders above ₹199', type: 'pct', discount_paise: 10000, free_delivery: false, subtotal_paise: 40000 });
});

Deno.test('validate-coupon says how much more to add', async () => {
  const res = await run('FRESH30', 3); // subtotal 12000, needs 19900
  assertEquals([res.status, await res.json()], [400, { code: 'COUPON_MIN_SUBTOTAL', message: 'Add ₹79 more to use FRESH30' }]);
});

Deno.test('validate-coupon rejects an unknown, expired or used-up code', async () => {
  assertEquals((await (await run('NOPE', 10, [])).json()).code, 'COUPON_INVALID');
  assertEquals((await (await run('FRESH30', 10, [rule({ expires_at: '2026-01-01T00:00:00Z' })])).json()).code, 'COUPON_EXPIRED');
  assertEquals((await (await run('FRESH30', 10, [rule({ max_uses: 1 })], { coupon_redemptions: [{ coupon_code: 'FRESH30', user_id: 'someone', released_at: null }] })).json()).code, 'COUPON_EXHAUSTED');
  const mine = [{ coupon_code: 'FRESH30', user_id: U, released_at: null }];
  assertEquals((await (await run('FRESH30', 10, [rule({ per_user_limit: 1 })], { coupon_redemptions: mine })).json()).message, 'You’ve already used FRESH30');
});

Deno.test('validate-coupon: first-order coupons are refused once the person has ordered', async () => {
  const res = await run('WELCOME50', 10, [rule({ code: 'WELCOME50', first_order_only: true, min_paise: 0 })], { orders: [{ user_id: U, status: 'delivered' }] });
  assertEquals((await res.json()).code, 'COUPON_FIRST_ORDER');
});
