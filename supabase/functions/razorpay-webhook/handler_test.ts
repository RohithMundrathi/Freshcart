import { assertEquals } from 'jsr:@std/assert@1';
import { hmacHex } from '../_shared/razorpay.ts';
import { fakeDb, fakeFetch, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

Deno.env.set('RAZORPAY_KEY_ID', 'rzp_test_key');
Deno.env.set('RAZORPAY_KEY_SECRET', 'secret');
Deno.env.set('RAZORPAY_WEBHOOK_SECRET', 'hook_secret');

const hook = async (event: object, signature?: string) => {
  const raw = JSON.stringify(event);
  return new Request('http://x', { method: 'POST', headers: { 'x-razorpay-signature': signature ?? (await hmacHex('hook_secret', raw)) }, body: raw });
};
const captured = (amount = 11000) => ({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_rzp1', amount } } } });
const order = (o = {}) => ({ id: 'o1', razorpay_order_id: 'order_rzp1', total_paise: 11000, payment_status: 'pending', status: 'placed', ...o });

Deno.test('webhook rejects a bad or missing signature', async () => {
  const { db } = fakeDb();
  assertEquals((await handler(await hook(captured(), 'deadbeef'), testDeps(db))).status, 401);
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }), testDeps(db))).status, 401);
});

Deno.test('webhook ignores events it does not handle', async () => {
  const res = await handler(await hook({ event: 'order.paid', payload: {} }), testDeps(fakeDb().db));
  assertEquals([res.status, (await res.json()).ignored], [200, 'order.paid']);
});

Deno.test('payment.captured marks the order paid', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order()] }, { mark_order_paid: () => 'paid' });
  const res = await handler(await hook(captured()), testDeps(db));
  assertEquals([res.status, (await res.json()).result], [200, 'paid']);
  assertEquals(rpcCalls[0], { name: 'mark_order_paid', args: { p_order: 'o1', p_payment_id: 'pay_1' } });
});

Deno.test('payment.captured is idempotent: a repeat is accepted and changes nothing', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order({ payment_status: 'paid' })] }, { mark_order_paid: () => 'already_paid' });
  for (let i = 0; i < 2; i++) assertEquals((await (await handler(await hook(captured()), testDeps(db))).json()).result, 'already_paid');
  assertEquals(rpcCalls.length, 2);
});

Deno.test('payment.captured with the wrong amount is not trusted', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order()] }, { mark_order_paid: () => 'paid' });
  const res = await handler(await hook(captured(100)), testDeps(db));
  assertEquals((await res.json()).ignored, 'amount_mismatch');
  assertEquals(rpcCalls.length, 0);
});

Deno.test('payment.captured for an already-cancelled order is refunded', async () => {
  const { fetch, requests } = fakeFetch({ id: 'rfnd_1' });
  const t = { orders: [order({ status: 'cancelled' })] };
  const { db } = fakeDb(t, { mark_order_paid: () => 'cancelled' });
  await handler(await hook(captured()), testDeps(db, { fetch }));
  assertEquals(requests[0].url, 'https://api.razorpay.com/v1/payments/pay_1/refund');
  assertEquals(t.orders[0].payment_status, 'refund_pending');
});

Deno.test('payment.failed cancels a pending order and restores stock', async () => {
  const failed = { event: 'payment.failed', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_rzp1', amount: 11000 } } } };
  const { db, rpcCalls } = fakeDb({ orders: [order()] }, { cancel_order_tx: () => ({ changed: true }) });
  await handler(await hook(failed), testDeps(db));
  assertEquals(rpcCalls[0], { name: 'cancel_order_tx', args: { p_order: 'o1', p_reason: 'Payment failed', p_payment_status: 'failed' } });
});

Deno.test('payment.failed never touches an order that is already paid', async () => {
  const failed = { event: 'payment.failed', payload: { payment: { entity: { id: 'pay_2', order_id: 'order_rzp1', amount: 11000 } } } };
  const { db, rpcCalls } = fakeDb({ orders: [order({ payment_status: 'paid', status: 'confirmed' })] }, { cancel_order_tx: () => ({}) });
  assertEquals((await (await handler(await hook(failed), testDeps(db))).json()).ignored, 'not_pending');
  assertEquals(rpcCalls.length, 0);
});

Deno.test('refund.processed marks the order refunded', async () => {
  const ev = { event: 'refund.processed', payload: { refund: { entity: { payment_id: 'pay_1' } } } };
  const { db, rpcCalls } = fakeDb({}, { mark_order_refunded: () => 1 });
  const res = await handler(await hook(ev), testDeps(db));
  assertEquals((await res.json()).updated, 1);
  assertEquals(rpcCalls[0].args, { p_payment_id: 'pay_1' });
});

Deno.test('an unknown order gets a 200 so Razorpay stops retrying', async () => {
  const res = await handler(await hook(captured()), testDeps(fakeDb({ orders: [] }).db));
  assertEquals([res.status, (await res.json()).ignored], [200, 'unknown_order']);
});
