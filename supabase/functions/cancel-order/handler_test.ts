import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, fakeFetch, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { RETRY_MS } from '../_shared/razorpay.ts';
import { handler } from './handler.ts';

RETRY_MS.splice(0, RETRY_MS.length, 0, 0);

Deno.env.set('RAZORPAY_KEY_ID', 'rzp_test_key');
Deno.env.set('RAZORPAY_KEY_SECRET', 'secret');

const order = (o = {}) => ({ id: ORDER_ID, user_id: USER_ID, public_id: 'FK-20482', status: 'placed', payment_status: 'cod_due', razorpay_payment_id: null, total_paise: 11000, ...o });
const rpcs = { cancel_order_tx: () => ({ changed: true }) };
/** cancel_order_tx as the database runs it on `t`'s order: the passed status applies only while the order is still pending. */
// deno-lint-ignore no-explicit-any
const cancelAs = (t: { orders: any[] }) => ({
  cancel_order_tx: (a: Record<string, any>) => {
    const o = t.orders[0];
    const payment_status = a.p_payment_status && o.payment_status === 'pending' ? a.p_payment_status : o.payment_method === 'wallet' ? 'refunded' : o.payment_status;
    return { changed: true, payment_status };
  },
});

Deno.test('cancel-order needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('cancel-order cancels an unpaid order and saves the reason (the database trigger notifies)', async () => {
  const t = { orders: [order()], notifications: [] };
  const { db, rpcCalls } = fakeDb(t, cancelAs(t));
  const res = await handler(post({ order_id: ORDER_ID, reason: 'Ordered by mistake' }), testDeps(db));
  assertEquals(await res.json(), { order_id: ORDER_ID, status: 'cancelled', refund: 'none' });
  assertEquals(rpcCalls[0].args, { p_order: ORDER_ID, p_reason: 'Ordered by mistake', p_payment_status: null });
  assertEquals(t.notifications.length, 0);
});

Deno.test('cancel-order marks an online order whose payment never completed as failed', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order({ payment_status: 'pending' })], notifications: [] }, rpcs);
  await handler(post({ order_id: ORDER_ID, reason: 'Payment cancelled' }), testDeps(db));
  assertEquals(rpcCalls[0].args.p_payment_status, 'failed');
});

Deno.test('cancel-order defaults the reason', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order()], notifications: [] }, rpcs);
  await handler(post({ order_id: ORDER_ID }), testDeps(db));
  assertEquals(rpcCalls[0].args.p_reason, 'Cancelled by you');
});

Deno.test('cancel-order refunds a paid order', async () => {
  const { fetch, requests } = fakeFetch({ id: 'rfnd_1' });
  const t = { orders: [order({ status: 'confirmed', payment_status: 'paid', razorpay_payment_id: 'pay_1' })], notifications: [] };
  const { db } = fakeDb(t, cancelAs(t));
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db, { fetch }));
  assertEquals((await res.json()).refund, 'started');
  assertEquals(requests[0].url, 'https://api.razorpay.com/v1/payments/pay_1/refund');
  assertEquals(JSON.parse(String(requests[0].init?.body)).amount, 11000);
  assertEquals(JSON.parse(String(requests[0].init?.body)).receipt, `o:${ORDER_ID}`);
  assertEquals([t.orders[0].payment_status, (t.orders[0] as Record<string, unknown>).razorpay_refund_id], ['refund_pending', 'rfnd_1']);
});

Deno.test('cancel-order still cancels when the refund call fails, and flags the refund as delayed', async () => {
  const { fetch } = fakeFetch({}, 500);
  const t = { orders: [order({ payment_status: 'paid', razorpay_payment_id: 'pay_1' })], notifications: [] };
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb(t, cancelAs(t)).db, { fetch }));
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

Deno.test('cancel-order refunds only the online part of a wallet + UPI order (the wallet part is credited in the database)', async () => {
  const { fetch, requests } = fakeFetch({ id: 'rfnd_2' });
  const t = { orders: [order({ status: 'confirmed', payment_status: 'paid', razorpay_payment_id: 'pay_2', wallet_paise: 5000 })], notifications: [] };
  const { db, rpcCalls } = fakeDb(t, cancelAs(t));
  await handler(post({ order_id: ORDER_ID }), testDeps(db, { fetch }));
  assertEquals(rpcCalls[0].name, 'cancel_order_tx');
  assertEquals(JSON.parse(String(requests[0].init?.body)).amount, 6000);
});

Deno.test('cancel-order on a wallet-only order calls no payment provider', async () => {
  const t = { orders: [order({ payment_method: 'wallet', payment_status: 'paid', wallet_paise: 11000 })], notifications: [] };
  const { db } = fakeDb(t, cancelAs(t));
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db)); // testDeps' fetch rejects any call
  assertEquals((await res.json()).refund, 'none');
});

Deno.test('an admin can cancel any customer’s order (admin Orders panel)', async () => {
  const { db } = fakeDb({ orders: [order({ user_id: 'someone-else' })] }, rpcs);
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db, { role: 'admin' }));
  assertEquals([res.status, (await res.json()).status], [200, 'cancelled']);
});

Deno.test('staff without order rights cannot cancel or refund an order', async () => {
  for (const staffRole of ['inventory', 'support', 'finance']) {
    const { db, rpcCalls } = fakeDb({ orders: [order({ user_id: 'someone-else', payment_status: 'paid', razorpay_payment_id: 'pay_1' })] }, rpcs);
    const res = await handler(post({ order_id: ORDER_ID }), testDeps(db, { role: 'admin', staffRole }));
    assertEquals(res.status, 403, staffRole);
    assertEquals(rpcCalls.length, 0, staffRole);
  }
});

Deno.test('operations staff can cancel any customer’s order', async () => {
  const { db } = fakeDb({ orders: [order({ user_id: 'someone-else' })] }, rpcs);
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db, { role: 'admin', staffRole: 'operations' }));
  assertEquals([res.status, (await res.json()).status], [200, 'cancelled']);
});

Deno.test('a payment captured while the cancel runs is refunded, not marked failed', async () => {
  const { fetch, requests } = fakeFetch({ id: 'rfnd_9' });
  // The handler reads 'pending'; the webhook marks the order paid before cancel_order_tx takes its lock.
  const t = { orders: [order({ payment_status: 'pending' })], notifications: [] };
  const { db } = fakeDb(t, { cancel_order_tx: () => { Object.assign(t.orders[0], { payment_status: 'paid', razorpay_payment_id: 'pay_9' }); return { changed: true, payment_status: 'paid' }; } });
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db, { fetch }));
  assertEquals((await res.json()).refund, 'started');
  assertEquals(requests[0].url, 'https://api.razorpay.com/v1/payments/pay_9/refund');
});
