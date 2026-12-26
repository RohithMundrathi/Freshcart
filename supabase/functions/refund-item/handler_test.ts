import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, fakeFetch, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { RETRY_MS } from '../_shared/razorpay.ts';
import { handler } from './handler.ts';

RETRY_MS.splice(0, RETRY_MS.length, 0, 0);

Deno.env.set('RAZORPAY_KEY_ID', 'rzp_test_key');
Deno.env.set('RAZORPAY_KEY_SECRET', 'secret');

const ITEM = '33333333-3333-4333-8333-333333333333';
const REFUND = '44444444-4444-4444-8444-444444444444';
const body = (o = {}) => ({ order_item_id: ITEM, qty: 1, reason: 'Damaged on arrival', ...o });
// What refund_order_item_tx returns; the SQL itself is tested against Postgres (see BACKEND.md).
const row = (destination: 'original' | 'wallet') => ({
  id: REFUND, order_id: ORDER_ID, order_item_id: ITEM, qty: 1, amount_paise: 4000, destination, status: destination === 'wallet' ? 'processed' : 'pending',
  razorpay_refund_id: null, item_name: 'Tomato', public_id: 'FK-20482', user_id: USER_ID, payment_id: destination === 'original' ? 'pay_1' : null,
});
const setup = (destination: 'original' | 'wallet' | Error) => {
  const t = { order_item_refunds: [row(destination instanceof Error ? 'wallet' : destination)], notifications: [] as Record<string, unknown>[] };
  const db = fakeDb(t, { refund_order_item_tx: () => { if (destination instanceof Error) throw destination; return row(destination); } });
  return { t, ...db };
};

Deno.test('refund-item is closed to customers', async () => {
  const { db, rpcCalls } = setup('wallet');
  const res = await handler(post(body()), testDeps(db, { role: 'user' }));
  assertEquals([res.status, (await res.json()).code, rpcCalls.length], [403, 'FORBIDDEN', 0]);
});

Deno.test('refund-item validates qty and reason', async () => {
  const { db, rpcCalls } = setup('wallet');
  for (const b of [body({ qty: 0 }), body({ qty: 1.5 }), body({ reason: '  ' }), body({ reason: 'x'.repeat(201) }), body({ order_item_id: 'nope' })]) {
    const res = await handler(post(b), testDeps(db, { role: 'admin' }));
    assertEquals([res.status, (await res.json()).code], [400, 'VALIDATION']);
  }
  assertEquals(rpcCalls.length, 0);
});

Deno.test('refund-item passes the item, qty, reason and admin to the database', async () => {
  const { db, rpcCalls } = setup('wallet');
  await handler(post(body({ qty: 2 })), testDeps(db, { role: 'admin' }));
  assertEquals(rpcCalls[0], { name: 'refund_order_item_tx', args: { p_item: ITEM, p_qty: 2, p_reason: 'Damaged on arrival', p_admin: USER_ID } });
});

Deno.test('refund-item refuses an order that is not delivered, and too high a quantity', async () => {
  for (const [err, code] of [['NOT_REFUNDABLE', 'NOT_REFUNDABLE'], ['QTY_TOO_HIGH:1', 'QTY_TOO_HIGH'], ['REFUND_TOO_HIGH', 'REFUND_TOO_HIGH']]) {
    const res = await handler(post(body()), testDeps(setup(new Error(err)).db, { role: 'admin' }));
    assertEquals([res.status, (await res.json()).code], [409, code]);
  }
});

Deno.test('a wallet refund calls no payment provider (credited in the database)', async () => {
  const { db, t } = setup('wallet');
  const res = await handler(post(body()), testDeps(db, { role: 'admin' })); // testDeps' fetch rejects any call
  const out = await res.json();
  assertEquals([res.status, out.destination, out.status, t.notifications.length], [200, 'wallet', 'processed', 0]);
});

Deno.test('an original-method refund asks Razorpay, stores the refund id and tells the customer', async () => {
  const { fetch, requests } = fakeFetch({ id: 'rfnd_9' });
  const { db, t } = setup('original');
  t.order_item_refunds[0].destination = 'original';
  const res = await handler(post(body()), testDeps(db, { role: 'admin', fetch }));
  assertEquals([res.status, (await res.json()).razorpay_refund_id], [200, 'rfnd_9']);
  assertEquals(requests[0].url, 'https://api.razorpay.com/v1/payments/pay_1/refund');
  const sent = JSON.parse(String(requests[0].init?.body));
  assertEquals([sent.amount, sent.notes.item_refund_id], [4000, REFUND]);
  assertEquals(t.order_item_refunds[0].razorpay_refund_id, 'rfnd_9');
  assertEquals(t.notifications.length, 1);
  assertEquals(String(t.notifications[0].body).includes('₹40 for Tomato'), true);
});

Deno.test('Razorpay refusing marks the refund failed and returns 502 (nothing moved, can retry)', async () => {
  const { fetch } = fakeFetch({}, 400);
  const { db, t } = setup('original');
  const res = await handler(post(body()), testDeps(db, { role: 'admin', fetch }));
  assertEquals([res.status, (await res.json()).code], [502, 'PAYMENT_PROVIDER']);
  assertEquals([t.order_item_refunds[0].status, t.notifications.length], ['failed', 0]);
});

Deno.test('a timeout or 5xx leaves the refund pending, so a retry cannot refund twice', async () => {
  const { fetch } = fakeFetch({}, 500);
  const { db, t } = setup('original');
  const res = await handler(post(body()), testDeps(db, { role: 'admin', fetch }));
  assertEquals([res.status, (await res.json()).code, t.order_item_refunds[0].status], [502, 'PAYMENT_PROVIDER', 'pending']);
});

Deno.test('a role with a refund ceiling cannot refund above it, and a role without the permission is refused', async () => {
  const t = { order_item_refunds: [row('wallet')], order_items: [{ id: ITEM, price_paise: 4000 }] };
  const { db, rpcCalls } = (() => { const d = fakeDb(t, { refund_order_item_tx: () => row('wallet') }); return d; })();
  const over = await handler(post(body({ qty: 6 })), testDeps(db, { role: 'admin', staffRole: 'support' })); // 24000 > 20000
  assertEquals([over.status, (await over.json()).code, rpcCalls.length], [403, 'REFUND_LIMIT', 0]);
  assertEquals((await handler(post(body({ qty: 5 })), testDeps(db, { role: 'admin', staffRole: 'support' }))).status, 200); // 20000
  assertEquals((await handler(post(body({ qty: 6 })), testDeps(db, { role: 'admin', staffRole: 'finance' }))).status, 200);
  assertEquals((await handler(post(body()), testDeps(db, { role: 'admin', staffRole: 'inventory' }))).status, 403);
});
