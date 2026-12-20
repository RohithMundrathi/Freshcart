import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, fakeFetch, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

Deno.env.set('RAZORPAY_KEY_ID', 'rzp_test_key');
Deno.env.set('RAZORPAY_KEY_SECRET', 'secret');

const order = (o = {}) => ({ id: ORDER_ID, user_id: USER_ID, public_id: 'FK-20482', status: 'placed', payment_status: 'cod_due', razorpay_payment_id: null, total_paise: 11000, ...o });
const rpcs = { cancel_order_tx: () => ({ changed: true }) };

Deno.test('cancel-order needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('cancel-order cancels an unpaid order and saves the reason (the database trigger notifies)', async () => {
  const t = { orders: [order()], notifications: [] };
  const { db, rpcCalls } = fakeDb(t, rpcs);
  const res = await handler(post({ order_id: ORDER_ID, reason: 'Ordered by mistake' }), testDeps(db));
  assertEquals(await res.json(), { order_id: ORDER_ID, status: 'cancelled', refund: 'none' });
  assertEquals(rpcCalls[0].args, { p_order: ORDER_ID, p_reason: 'Ordered by mistake', p_payment_status: null });
  assertEquals(t.notifications.length, 0);
});

Deno.test('cancel-order defaults the reason', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order()], notifications: [] }, rpcs);
  await handler(post({ order_id: ORDER_ID }), testDeps(db));
  assertEquals(rpcCalls[0].args.p_reason, 'Cancelled by you');
});

Deno.test('cancel-order refunds a paid order', async () => {
  const { fetch, requests } = fakeFetch({ id: 'rfnd_1' });
  const t = { orders: [order({ status: 'confirmed', payment_status: 'paid', razorpay_payment_id: 'pay_1' })], notifications: [] };
  const { db } = fakeDb(t, rpcs);
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db, { fetch }));
  assertEquals((await res.json()).refund, 'started');
  assertEquals(requests[0].url, 'https://api.razorpay.com/v1/payments/pay_1/refund');
  assertEquals(JSON.parse(String(requests[0].init?.body)).amount, 11000);
  assertEquals(t.orders[0].payment_status, 'refund_pending');
});

Deno.test('cancel-order still cancels when the refund call fails, and flags the refund as delayed', async () => {
  const { fetch } = fakeFetch({}, 500);
  const t = { orders: [order({ payment_status: 'paid', razorpay_payment_id: 'pay_1' })], notifications: [] };
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb(t, rpcs).db, { fetch }));
  assertEquals([res.status, (await res.json()).refund], [200, 'delayed']);
  assertEquals(t.orders[0].payment_status, 'refund_pending');
});

Deno.test('cancel-order refuses once the order is packed', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order({ status: 'packed' })] }, rpcs);
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db));
  assertEquals([res.status, (await res.json()).code], [409, 'NOT_CANCELLABLE']);
  assertEquals(rpcCalls.length, 0);
});

Deno.test('cancel-order is owner only', async () => {
  const { db } = fakeDb({ orders: [order({ user_id: 'someone-else' })] }, rpcs);
  assertEquals((await handler(post({ order_id: ORDER_ID }), testDeps(db))).status, 404);
});

Deno.test('cancel-order on an already cancelled order is a no-op', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order({ status: 'cancelled' })] }, rpcs);
  assertEquals((await (await handler(post({ order_id: ORDER_ID }), testDeps(db))).json()).already, true);
  assertEquals(rpcCalls.length, 0);
});
