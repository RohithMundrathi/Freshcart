import { assertEquals } from 'jsr:@std/assert@1';
import { hmacHex } from '../_shared/razorpay.ts';
import { fakeDb, fakeFetch, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

Deno.env.set('RAZORPAY_KEY_SECRET', 'secret');

const order = (o = {}) => ({ id: ORDER_ID, user_id: USER_ID, razorpay_order_id: 'order_rzp1', payment_status: 'pending', status: 'placed', ...o });
const body = async (o = {}) => ({ order_id: ORDER_ID, razorpay_payment_id: 'pay_1', razorpay_signature: await hmacHex('secret', 'order_rzp1|pay_1'), ...o });

Deno.test('verify-payment needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('verify-payment validates input', async () => {
  const res = await handler(post({ order_id: 'x' }), testDeps(fakeDb().db));
  assertEquals([res.status, (await res.json()).code], [400, 'VALIDATION']);
});

Deno.test('verify-payment marks the order paid when the signature is right', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order()] }, { mark_order_paid: () => 'paid' });
  const res = await handler(post(await body()), testDeps(db));
  assertEquals([res.status, (await res.json()).payment_status], [200, 'paid']);
  assertEquals(rpcCalls[0].args, { p_order: ORDER_ID, p_payment_id: 'pay_1' });
});

Deno.test('verify-payment records the method used inside Razorpay', async () => {
  const t: { orders: Record<string, unknown>[] } = { orders: [order({ payment_method: 'card' })] };
  const { db } = fakeDb(t, { mark_order_paid: () => 'paid' });
  const { fetch, requests } = fakeFetch({ id: 'pay_1', method: 'wallet' });
  const res = await handler(post(await body()), testDeps(db, { fetch }));
  assertEquals([res.status, (await res.json()).payment_method], [200, 'mobile_wallet']);
  assertEquals(t.orders[0].payment_method, 'mobile_wallet');
  assertEquals(requests[0].url.endsWith('/payments/pay_1'), true);
});

Deno.test('verify-payment still succeeds when the method lookup fails', async () => {
  const t: { orders: Record<string, unknown>[] } = { orders: [order({ payment_method: 'card' })] };
  const { db } = fakeDb(t, { mark_order_paid: () => 'paid' });
  const res = await handler(post(await body()), testDeps(db, { fetch: fakeFetch({}, 500).fetch }));
  assertEquals([res.status, (await res.json()).payment_method], [200, null]);
  assertEquals(t.orders[0].payment_method, 'card');
});

Deno.test('verify-payment refuses a forged signature', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order()] }, { mark_order_paid: () => 'paid' });
  const res = await handler(post(await body({ razorpay_signature: 'forged' })), testDeps(db));
  assertEquals([res.status, (await res.json()).code], [400, 'BAD_SIGNATURE']);
  assertEquals(rpcCalls.length, 0);
});

Deno.test('verify-payment will not touch someone else\'s order', async () => {
  const { db } = fakeDb({ orders: [order({ user_id: 'someone-else' })] }, { mark_order_paid: () => 'paid' });
  assertEquals((await handler(post(await body()), testDeps(db))).status, 404);
});

Deno.test('verify-payment on a cash-on-delivery order', async () => {
  const { db } = fakeDb({ orders: [order({ razorpay_order_id: null })] });
  assertEquals((await (await handler(post(await body()), testDeps(db))).json()).code, 'NOT_ONLINE');
});

Deno.test('verify-payment on a cancelled order says it will be refunded', async () => {
  const { db } = fakeDb({ orders: [order()] }, { mark_order_paid: () => 'cancelled' });
  const res = await handler(post(await body()), testDeps(db));
  assertEquals([res.status, (await res.json()).code], [409, 'ORDER_CANCELLED']);
});
