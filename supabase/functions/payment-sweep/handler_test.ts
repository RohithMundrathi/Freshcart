import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, testDeps } from '../_shared/testing.ts';
import { handler, PACE_MS } from './handler.ts';

Deno.env.set('INTERNAL_WEBHOOK_SECRET', 'internal-secret');
Deno.env.set('RAZORPAY_KEY_ID', 'rzp_test_key');
Deno.env.set('RAZORPAY_KEY_SECRET', 'secret');
PACE_MS.value = 0;

const NOW = new Date('2026-12-24T12:00:00Z');
const call = () => new Request('http://x', { method: 'POST', headers: { 'x-internal-secret': 'internal-secret' }, body: '{}' });
const order = (o = {}) => ({
  id: 'o1', public_id: 'FK-1', razorpay_order_id: 'order_rzp1', razorpay_payment_id: null, total_paise: 11000, wallet_paise: 1000,
  payment_status: 'pending', status: 'placed', payment_method: 'card', placed_at: '2026-12-24T11:40:00Z', ...o,
});
/** Razorpay's /orders/:id/payments answer, recording which orders were asked about. */
const razorpay = (items: unknown[], status = 200) => {
  const asked: string[] = [];
  const fetch = ((url: string) => {
    asked.push(String(url));
    return Promise.resolve(new Response(JSON.stringify({ items }), { status }));
  }) as typeof globalThis.fetch;
  return { fetch, asked };
};
const captured = (o = {}) => ({ id: 'pay_1', status: 'captured', amount: 10000, method: 'upi', ...o }); // 11000 - 1000 wallet
const run = async (orders: Record<string, unknown>[], rp: ReturnType<typeof razorpay>, mark: () => string = () => 'paid') => {
  const t = { orders };
  const { db, rpcCalls } = fakeDb(t, { mark_order_paid: mark });
  const out = await (await handler(call(), testDeps(db, { fetch: rp.fetch, now: NOW }))).json();
  return { out, t, rpcCalls };
};

Deno.test('payment-sweep rejects calls without the shared secret', async () => {
  const res = await handler(new Request('http://x', { method: 'POST', body: '{}' }), testDeps(fakeDb({ orders: [order()] }).db));
  assertEquals(res.status, 401);
});

Deno.test('a waiting order Razorpay captured is marked paid with the method used', async () => {
  const rp = razorpay([{ id: 'pay_0', status: 'failed', amount: 10000 }, captured()]);
  const { out, t, rpcCalls } = await run([order()], rp);
  assertEquals(rp.asked, ['https://api.razorpay.com/v1/orders/order_rzp1/payments']);
  assertEquals(rpcCalls[0].args, { p_order: 'o1', p_payment_id: 'pay_1' });
  assertEquals([out.paid, t.orders[0].payment_method], [1, 'upi']);
});

Deno.test('a waiting order with no captured payment, or the wrong amount, is left alone', async () => {
  for (const items of [[], [captured({ status: 'authorized' })], [captured({ amount: 11000 })]]) {
    const { out, rpcCalls } = await run([order()], razorpay(items));
    assertEquals([out.checked, out.paid, rpcCalls.length], [1, 0, 0]);
  }
});

Deno.test('a fresh order is not asked about yet: the app and the webhook get their 5 minutes', async () => {
  const rp = razorpay([captured()]);
  await run([order({ placed_at: '2026-12-24T11:57:00Z' })], rp);
  assertEquals(rp.asked.length, 0);
});

Deno.test('an order cancelled as unpaid that Razorpay did capture is queued for refund', async () => {
  const { out, t, rpcCalls } = await run([order({ status: 'cancelled', payment_status: 'failed' })], razorpay([captured()]));
  assertEquals(rpcCalls.length, 0);
  assertEquals([out.refunding, t.orders[0].payment_status, t.orders[0].razorpay_payment_id], [1, 'refund_pending', 'pay_1']);
});

Deno.test('a waiting order that expired while being checked is queued for refund, not marked paid', async () => {
  const o: Record<string, unknown> = order();
  // The 30-minute expiry cancels it between the read and mark_order_paid.
  const expire = () => { Object.assign(o, { status: 'cancelled', payment_status: 'failed' }); return 'cancelled'; };
  const { out } = await run([o], razorpay([captured()]), expire);
  assertEquals([out.paid, out.refunding, o.payment_status, o.razorpay_payment_id], [0, 1, 'refund_pending', 'pay_1']);
});

Deno.test('cancelled orders older than Razorpay\'s retry window, or with a payment already recorded, are skipped', async () => {
  const rp = razorpay([captured()]);
  await run([
    order({ status: 'cancelled', payment_status: 'failed', placed_at: '2026-12-23T09:00:00Z' }),
    order({ id: 'o2', status: 'cancelled', payment_status: 'failed', razorpay_payment_id: 'pay_x' }),
    order({ id: 'o3', razorpay_order_id: null }),
  ], rp);
  assertEquals(rp.asked.length, 0);
});

Deno.test('a Razorpay error on one order is counted and the run carries on', async () => {
  const { out } = await run([order()], razorpay([], 500));
  assertEquals([out.checked, out.failed], [1, 1]);
});
