import { assertEquals } from 'jsr:@std/assert@1';
import { baseTables, fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const tomato = { qty: 2, products: { id: 'tomato', name: 'Tomato', unit: 'kg', price_paise: 4000, mrp_paise: 5200, stock: 42, is_active: true } };
const capsicum = { qty: 1, products: { id: 'capsicum', name: 'Capsicum', unit: 'kg', price_paise: 6000, mrp_paise: 7000, stock: 0, is_active: true } };
// deno-lint-ignore no-explicit-any
const tables = (): Record<string, any[]> => ({
  ...baseTables(),
  cart_items: [{ user_id: '11111111-1111-4111-8111-111111111111', ...tomato }, { user_id: '11111111-1111-4111-8111-111111111111', ...capsicum }],
  coupons: [{ code: 'FRESH30', title: '30% off up to ₹100', detail: 'On orders above ₹199', type: 'pct', value: 30, cap_paise: 10000, min_paise: 19900, first_order_only: false, active: true, starts_at: null, expires_at: null, max_uses: null, per_user_limit: null }],
});

Deno.test('cart-quote rejects a request without a token', async () => {
  const res = await handler(new Request('http://x', { method: 'POST', body: '{}' }));
  assertEquals(res.status, 401);
  assertEquals((await res.json()).code, 'UNAUTHORIZED');
});

Deno.test('cart-quote answers CORS preflight', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'OPTIONS' }))).status, 204);
});

Deno.test('cart-quote prices the cart on the server and warns about out-of-stock items', async () => {
  const { db } = fakeDb(tables());
  const res = await handler(post({}), testDeps(db));
  const q = await res.json();
  assertEquals(res.status, 200);
  assertEquals([q.subtotal_paise, q.delivery_paise, q.handling_paise, q.total_paise], [8000, 2500, 500, 11000]);
  assertEquals(q.warnings[0].code, 'OUT_OF_STOCK');
  assertEquals(q.amount_to_free_delivery_paise, 21900);
});

Deno.test('cart-quote reports a coupon problem next to the quote, not as an HTTP error', async () => {
  const { db } = fakeDb(tables());
  const q = await (await handler(post({ coupon_code: 'fresh30' }), testDeps(db))).json();
  assertEquals(q.coupon_error.message, 'Add ₹119 more to use FRESH30');
  assertEquals(q.total_paise, 11000);
});

Deno.test('cart-quote adds the rain fee in rain mode', async () => {
  const t = tables();
  t.service_status[0].mode = 'rain';
  const q = await (await handler(post({}), testDeps(fakeDb(t).db))).json();
  assertEquals([q.rain_paise, q.total_paise], [2000, 13000]);
});

Deno.test('cart-quote validates input', async () => {
  const res = await handler(post({ coupon_code: 'x'.repeat(40) }), testDeps(fakeDb(tables()).db));
  assertEquals([res.status, (await res.json()).code], [400, 'VALIDATION']);
});

Deno.test('cart-quote limits unknown coupon codes (guessing) but not a code that works', async () => {
  const limited = fakeDb(tables(), { take_rate_token: () => false });
  assertEquals((await handler(post({ coupon_code: 'GUESS1' }), testDeps(limited.db))).status, 429);
  const ok = fakeDb(tables(), { take_rate_token: () => false });
  assertEquals((await handler(post({ coupon_code: 'FRESH30' }), testDeps(ok.db))).status, 200);
  assertEquals(ok.rpcCalls.filter((c) => c.name === 'take_rate_token').length, 0);
});
