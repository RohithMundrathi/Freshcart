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

Deno.test('an unhandled event gets a 200 even when its payload has a shape we do not expect', async () => {
  // A 400 would be retried for 24 hours and then Razorpay switches the webhook off.
  const res = await handler(await hook({ event: 'payment.dispute.created', payload: { payment: { entity: { id: 7 } } } }), testDeps(fakeDb().db));
  assertEquals([res.status, (await res.json()).ignored], [200, 'payment.dispute.created']);
});

Deno.test('payment.captured marks the order paid', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order()] }, { mark_order_paid: () => 'paid' });
  const res = await handler(await hook(captured()), testDeps(db));
  assertEquals([res.status, (await res.json()).result], [200, 'paid']);
  assertEquals(rpcCalls[0], { name: 'mark_order_paid', args: { p_order: 'o1', p_payment_id: 'pay_1' } });
});

Deno.test('payment.captured records the instrument actually used in Razorpay', async () => {
  const t: { orders: Record<string, unknown>[] } = { orders: [order({ payment_method: 'upi' })] };
  const { db } = fakeDb(t, { mark_order_paid: () => 'paid' });
  const ev = captured();
  (ev.payload.payment.entity as Record<string, unknown>).method = 'card';
  await handler(await hook(ev), testDeps(db));
  assertEquals(t.orders[0].payment_method, 'card');
  (ev.payload.payment.entity as Record<string, unknown>).method = 'wallet';
  await handler(await hook(ev), testDeps(db));
  assertEquals(t.orders[0].payment_method, 'mobile_wallet');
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
  assertEquals([t.orders[0].payment_status, (t.orders[0] as Record<string, unknown>).razorpay_refund_id], ['refund_pending', 'rfnd_1']);
});

Deno.test('a repeated or late payment.captured never refunds twice or reopens a finished refund', async () => {
  for (const payment_status of ['refund_pending', 'refunded']) {
    const { fetch, requests } = fakeFetch({ id: 'rfnd_2' });
    const t: { orders: Record<string, unknown>[] } = { orders: [order({ status: 'cancelled', payment_status, razorpay_refund_id: 'rfnd_1' })] };
    const { db } = fakeDb(t, { mark_order_paid: () => 'cancelled' });
    const res = await handler(await hook(captured()), testDeps(db, { fetch }));
    assertEquals([res.status, (await res.json()).ignored], [200, 'already_refunding']);
    assertEquals(requests.length, 0);
    assertEquals([t.orders[0].payment_status, t.orders[0].razorpay_refund_id], [payment_status, 'rfnd_1']);
  }
});

Deno.test('payment.failed leaves a pending order open so the customer can retry the payment', async () => {
  const failed = { event: 'payment.failed', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_rzp1', amount: 11000 } } } };
  const t = { orders: [order()] };
  const { db, rpcCalls } = fakeDb(t, { cancel_order_tx: () => ({ changed: true }) });
  const res = await handler(await hook(failed), testDeps(db));
  assertEquals([res.status, (await res.json()).ignored, rpcCalls.length, t.orders[0].status], [200, 'attempt_failed', 0, 'placed']);
});

Deno.test('payment.failed never touches an order that is already paid', async () => {
  const failed = { event: 'payment.failed', payload: { payment: { entity: { id: 'pay_2', order_id: 'order_rzp1', amount: 11000 } } } };
  const { db, rpcCalls } = fakeDb({ orders: [order({ payment_status: 'paid', status: 'confirmed' })] }, { cancel_order_tx: () => ({}) });
  assertEquals((await (await handler(await hook(failed), testDeps(db))).json()).ignored, 'attempt_failed');
  assertEquals(rpcCalls.length, 0);
});

Deno.test('refund.processed marks the order refunded', async () => {
  const ev = { event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'pay_1' } } } };
  const { db, rpcCalls } = fakeDb({}, { mark_order_refunded: () => 1 });
  const res = await handler(await hook(ev), testDeps(db));
  assertEquals((await res.json()).updated, 1);
  assertEquals(rpcCalls[0].args, { p_payment_id: 'pay_1' });
});

Deno.test('an unknown order gets a 200 so Razorpay stops retrying', async () => {
  const res = await handler(await hook(captured()), testDeps(fakeDb({ orders: [] }).db));
  assertEquals([res.status, (await res.json()).ignored], [200, 'unknown_order']);
});

Deno.test('payment.captured expects only the part not paid from the wallet', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order({ wallet_paise: 5000 })] }, { mark_order_paid: () => 'paid' });
  assertEquals((await (await handler(await hook(captured(11000)), testDeps(db))).json()).ignored, 'amount_mismatch');
  assertEquals((await (await handler(await hook(captured(6000)), testDeps(db))).json()).result, 'paid');
  assertEquals(rpcCalls.length, 1);
});

const refundEv = (name: string, notes: unknown = {}) => ({ event: name, payload: { refund: { entity: { id: 'rfnd_9', payment_id: 'pay_1', notes } } } });

Deno.test('refund.processed for an item refund marks only that refund processed, never the whole order', async () => {
  const t = { order_item_refunds: [{ id: 'r1', status: 'pending', razorpay_refund_id: 'rfnd_9' }] as Record<string, unknown>[] };
  const { db, rpcCalls } = fakeDb(t, { mark_order_refunded: () => 1 });
  for (let i = 0; i < 2; i++) await handler(await hook(refundEv('refund.processed')), testDeps(db)); // Razorpay retries
  assertEquals([t.order_item_refunds[0].status, typeof t.order_item_refunds[0].processed_at, rpcCalls.length], ['processed', 'string', 0]);
});

Deno.test('an item refund whose id was not stored yet is found by its notes', async () => {
  const t = { order_item_refunds: [{ id: 'r1', status: 'pending', razorpay_refund_id: null }] as Record<string, unknown>[] };
  const { db, rpcCalls } = fakeDb(t, { mark_order_refunded: () => 1 });
  const res = await handler(await hook(refundEv('refund.processed', { item_refund_id: 'r1' })), testDeps(db));
  assertEquals([(await res.json()).item_refund, t.order_item_refunds[0].razorpay_refund_id, rpcCalls.length], ['processed', 'rfnd_9', 0]);
});

Deno.test('refund.failed marks an item refund failed; for anything else it is ignored', async () => {
  const t = { order_item_refunds: [{ id: 'r1', status: 'pending', razorpay_refund_id: 'rfnd_9' }] as Record<string, unknown>[] };
  const { db, rpcCalls } = fakeDb(t, { mark_order_refunded: () => 1 });
  await handler(await hook(refundEv('refund.failed')), testDeps(db));
  assertEquals(t.order_item_refunds[0].status, 'failed');
  const other = await handler(await hook({ event: 'refund.failed', payload: { refund: { entity: { id: 'rfnd_x', payment_id: 'pay_2' } } } }), testDeps(db));
  assertEquals([(await other.json()).ignored, rpcCalls.length], ['refund.failed', 0]);
});
