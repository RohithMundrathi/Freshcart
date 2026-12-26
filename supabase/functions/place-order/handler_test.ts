import { assertEquals } from 'jsr:@std/assert@1';
import { baseTables, fakeDb, fakeFetch, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

Deno.env.set('RAZORPAY_KEY_ID', 'rzp_test_key');
Deno.env.set('RAZORPAY_KEY_SECRET', 'secret');

const U = '11111111-1111-4111-8111-111111111111';
const ADDRESS = '33333333-3333-4333-8333-333333333333';
const cartRow = (o = {}) => ({ user_id: U, qty: 2, products: { id: 'tomato', name: 'Tomato', unit: 'kg', price_paise: 4000, mrp_paise: 5200, stock: 42, is_active: true, ...o } });
const order = { slot_id: 's3', slot_date: '2026-12-14', address_id: ADDRESS, payment_method: 'cod' };
const placed = (o = {}) => ({ order_id: 'o1', public_id: 'FK-20482', total_paise: 11000, payment_method: 'cod', razorpay_order_id: null, existing: false, ...o });
const tables = (extra = {}) => ({ ...baseTables(), cart_items: [cartRow()], ...extra });
// Only the place_order transaction (the rate limit is an rpc too).
const placeCalls = (calls: { name: string; args: Record<string, any> }[]) => calls.filter((c) => c.name === 'place_order');

Deno.test('place-order needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('place-order validates the body with friendly messages', async () => {
  const bad = (o: object) => handler(post({ ...order, ...o }), testDeps(fakeDb(tables()).db));
  assertEquals((await (await bad({ address_id: 'nope' })).json()).message, 'Choose a delivery address to continue.');
  assertEquals((await (await bad({ payment_method: 'bitcoin' })).json()).message, 'Choose a payment method to continue.');
  assertEquals((await (await bad({ slot_date: 'tomorrow' })).json()).message, 'Pick a delivery date to continue.');
});

Deno.test('place-order prices on the server: amounts sent by the app are ignored', async () => {
  const { db, rpcCalls } = fakeDb(tables(), { place_order: () => placed() });
  const res = await handler(post({ ...order, total_paise: 1, subtotal_paise: 1 }), testDeps(db));
  const out = await res.json();
  assertEquals(res.status, 200);
  assertEquals([out.payment_status, out.status, out.razorpay_order_id, out.is_preorder], ['cod_due', 'placed', null, false]);
  const p = placeCalls(rpcCalls)[0].args.p;
  assertEquals([p.quote.subtotal_paise, p.quote.delivery_paise, p.quote.handling_paise, p.quote.total_paise], [8000, 2500, 500, 11000]);
  assertEquals(p.lines, [{ product_id: 'tomato', qty: 2, price_paise: 4000 }]);
  assertEquals(p.user_id, U);
});

Deno.test('place-order saves the waived delivery fee on a free-delivery order', async () => {
  const t = tables({ cart_items: [{ ...cartRow(), qty: 8 }], orders: [{ id: 'o1', user_id: U, delivery_fee_waived_paise: 0 }] });
  const { db } = fakeDb(t, { place_order: () => placed() });
  assertEquals((await handler(post(order), testDeps(db))).status, 200);
  assertEquals(t.orders[0].delivery_fee_waived_paise, 2500);
});

Deno.test('place-order marks a pre-order when the shop is closed', async () => {
  const t = tables({ service_status: [{ mode: 'closed', opens_at: '06:00:00', closes_at: '23:00:00', last_order_at: '21:30:00' }] });
  const { db, rpcCalls } = fakeDb(t, { place_order: () => placed() });
  const res = await handler(post({ ...order, slot_date: '2026-12-15', slot_id: 's1' }), testDeps(db));
  assertEquals((await res.json()).is_preorder, true);
  assertEquals(placeCalls(rpcCalls)[0].args.p.is_preorder, true);
});

Deno.test('place-order refuses a slot that has passed, is full, or is closed', async () => {
  const run = (t: object, o: object = {}) => handler(post({ ...order, ...o }), testDeps(fakeDb(t as never, { place_order: () => placed() }).db));
  assertEquals((await (await run(tables(), { slot_id: 's1' })).json()).message, 'That slot has passed. Pick a later slot.');
  const full = tables({ orders: [{ slot_id: 's3', slot_date: '2026-12-14', status: 'placed' }, { slot_id: 's3', slot_date: '2026-12-14', status: 'placed' }] });
  assertEquals((await run(full)).status, 409);
  const closed = tables({ service_status: [{ mode: 'closed', opens_at: '06:00:00', closes_at: '23:00:00', last_order_at: '21:30:00' }] });
  assertEquals((await (await run(closed)).json()).message, 'We’re closed for today’s deliveries. Pick a slot from tomorrow.');
});

Deno.test('place-order rejects an empty cart, sold-out items and a bad coupon', async () => {
  const run = (t: object, o: object = {}) => handler(post({ ...order, ...o }), testDeps(fakeDb(t as never, { place_order: () => placed() }).db));
  assertEquals((await (await run(tables({ cart_items: [] }))).json()).code, 'CART_EMPTY');
  const soldOut = await run(tables({ cart_items: [cartRow({ stock: 0 })] }));
  assertEquals([soldOut.status, (await soldOut.json()).code], [409, 'CART_UNAVAILABLE']);
  const coupon = await run(tables({ coupons: [] }), { coupon_code: 'NOPE' });
  assertEquals((await coupon.json()).code, 'COUPON_INVALID');
});

Deno.test('place-order refuses when the total changed since the customer saw it, and places nothing', async () => {
  const { db, rpcCalls } = fakeDb(tables(), { place_order: () => placed() });
  const res = await handler(post({ ...order, expected_total_paise: 9000 }), testDeps(db)); // saw ₹90, now ₹110
  assertEquals([res.status, (await res.json()).code, placeCalls(rpcCalls).length], [409, 'PRICE_CHANGED', 0]);
});

Deno.test('place-order goes ahead when the total matches what the customer saw, or the app does not send it', async () => {
  for (const extra of [{ expected_total_paise: 11000 }, {}]) {
    const { db, rpcCalls } = fakeDb(tables(), { place_order: () => placed() });
    const res = await handler(post({ ...order, ...extra }), testDeps(db));
    assertEquals([res.status, placeCalls(rpcCalls).length, placeCalls(rpcCalls)[0].args.p.quote.total_paise], [200, 1, 11000]);
  }
});

Deno.test('place-order turns a stock race lost in the database into a friendly error', async () => {
  const { db } = fakeDb(tables(), { place_order: () => { throw new Error('OUT_OF_STOCK:tomato'); } });
  const res = await handler(post(order), testDeps(db));
  assertEquals([res.status, (await res.json()).code], [409, 'OUT_OF_STOCK']);
});

Deno.test('place-order creates a Razorpay order for online payment', async () => {
  const { fetch, requests } = fakeFetch({ id: 'order_rzp1' });
  const { db, tables: t } = fakeDb(tables({ orders: [] }), { place_order: () => placed({ payment_method: 'upi' }) });
  t.orders.push({ id: 'o1' });
  const res = await handler(post({ ...order, payment_method: 'upi' }), testDeps(db, { fetch }));
  const out = await res.json();
  assertEquals([out.razorpay_order_id, out.key_id, out.amount_paise, out.payment_status], ['order_rzp1', 'rzp_test_key', 11000, 'pending']);
  assertEquals(JSON.parse(String(requests[0].init?.body)).amount, 11000);
  assertEquals(t.orders[0].razorpay_order_id, 'order_rzp1');
});

Deno.test('place-order: a concurrent retry that lost the race returns the Razorpay order already saved, not its own', async () => {
  const { fetch } = fakeFetch({ id: 'order_rzp_late' });
  const { db, tables: t } = fakeDb(tables({ orders: [] }), { place_order: () => placed({ payment_method: 'upi' }) });
  t.orders.push({ id: 'o1', razorpay_order_id: 'order_rzp_first' }); // the twin request saved its order first
  const out = await (await handler(post({ ...order, payment_method: 'upi' }), testDeps(db, { fetch }))).json();
  assertEquals([out.razorpay_order_id, t.orders[0].razorpay_order_id], ['order_rzp_first', 'order_rzp_first']);
});

Deno.test('place-order gives stock back when Razorpay is down', async () => {
  const { fetch } = fakeFetch({}, 500);
  const { db, rpcCalls } = fakeDb(tables(), { place_order: () => placed({ payment_method: 'card' }), cancel_order_tx: () => ({ changed: true }) });
  const res = await handler(post({ ...order, payment_method: 'card' }), testDeps(db, { fetch }));
  assertEquals([res.status, (await res.json()).code], [502, 'PAYMENT_PROVIDER']);
  assertEquals(rpcCalls.map((c) => c.name), ['place_order', 'cancel_order_tx']);
});

Deno.test('place-order with the same Idempotency-Key returns the existing order and never places a second', async () => {
  const existing = { id: 'o1', public_id: 'FK-20482', total_paise: 11000, payment_method: 'cod', payment_status: 'cod_due', status: 'placed', is_preorder: false, razorpay_order_id: null, user_id: U, idempotency_key: 'key-12345678' };
  const { db, rpcCalls } = fakeDb(tables({ orders: [existing], cart_items: [] }), { place_order: () => placed() });
  const res = await handler(post(order, { 'Idempotency-Key': 'key-12345678' }), testDeps(db));
  assertEquals([res.status, (await res.json()).order_id], [200, 'o1']);
  assertEquals(placeCalls(rpcCalls).length, 0);
});

Deno.test('place-order passes the Idempotency-Key to the transaction', async () => {
  const { db, rpcCalls } = fakeDb(tables(), { place_order: () => placed() });
  await handler(post(order, { 'Idempotency-Key': 'abc-12345' }), testDeps(db));
  assertEquals(placeCalls(rpcCalls)[0].args.p.idempotency_key, 'abc-12345');
});

Deno.test('place-order passes use_wallet as a yes/no only; the app cannot send an amount', async () => {
  const { db, rpcCalls } = fakeDb(tables(), { place_order: () => placed() });
  await handler(post({ ...order, use_wallet: true, wallet_paise: 99999 }), testDeps(db));
  assertEquals(placeCalls(rpcCalls)[0].args.p.use_wallet, true);
  assertEquals('wallet_paise' in placeCalls(rpcCalls)[0].args.p, false);
  await handler(post(order), testDeps(db));
  assertEquals(placeCalls(rpcCalls)[1].args.p.use_wallet, false);
  assertEquals((await handler(post({ ...order, use_wallet: 'yes' }), testDeps(db))).status, 400);
});

Deno.test('place-order: wallet covers the whole bill, so no Razorpay order', async () => {
  const { db } = fakeDb(tables(), { place_order: () => placed({ payment_method: 'wallet', payment_status: 'paid', wallet_paise: 11000 }) });
  const out = await (await handler(post({ ...order, payment_method: 'upi', use_wallet: true }), testDeps(db))).json();
  assertEquals([out.payment_method, out.payment_status, out.wallet_paise, out.amount_paise, out.razorpay_order_id], ['wallet', 'paid', 11000, 0, null]);
});

Deno.test('place-order: wallet covers part, Razorpay is asked for the remainder only', async () => {
  const { fetch, requests } = fakeFetch({ id: 'order_rzp2' });
  const { db, tables: t } = fakeDb(tables({ orders: [{ id: 'o1' }] }), { place_order: () => placed({ payment_method: 'upi', payment_status: 'pending', wallet_paise: 5000 }) });
  const out = await (await handler(post({ ...order, payment_method: 'upi', use_wallet: true }), testDeps(db, { fetch }))).json();
  assertEquals([out.total_paise, out.wallet_paise, out.amount_paise, out.razorpay_order_id], [11000, 5000, 6000, 'order_rzp2']);
  assertEquals(JSON.parse(String(requests[0].init?.body)).amount, 6000);
  assertEquals(t.orders[0].razorpay_order_id, 'order_rzp2');
});

Deno.test('place-order: wallet covers part of a COD order, the rest is due on delivery', async () => {
  const { db } = fakeDb(tables(), { place_order: () => placed({ payment_status: 'cod_due', wallet_paise: 5000 }) });
  const out = await (await handler(post({ ...order, use_wallet: true }), testDeps(db))).json();
  assertEquals([out.payment_status, out.amount_paise, out.razorpay_order_id], ['cod_due', 6000, null]);
});

Deno.test('place-order refuses a new order while the customer has MAX_OPEN_ORDERS in progress, and places nothing', async () => {
  const open = ['placed', 'confirmed', 'out_for_delivery'].map((status, i) => ({ id: `o${i}`, user_id: U, status }));
  const { db, rpcCalls } = fakeDb(tables({ orders: open }), { place_order: () => placed() });
  const res = await handler(post(order), testDeps(db));
  assertEquals([res.status, (await res.json()).code, rpcCalls.filter((c) => c.name === 'place_order').length], [409, 'TOO_MANY_OPEN_ORDERS', 0]);
});

Deno.test('place-order: delivered and cancelled orders do not count towards the open-order cap', async () => {
  const done = ['delivered', 'cancelled', 'delivered', 'cancelled'].map((status, i) => ({ id: `o${i}`, user_id: U, status }));
  const { db } = fakeDb(tables({ orders: done }), { place_order: () => placed() });
  assertEquals((await handler(post(order), testDeps(db))).status, 200);
});

Deno.test('place-order is rate limited per customer', async () => {
  const { db, rpcCalls } = fakeDb(tables(), { place_order: () => placed(), take_rate_token: () => false });
  const res = await handler(post(order), testDeps(db));
  assertEquals([res.status, rpcCalls.filter((c) => c.name === 'place_order').length], [429, 0]);
});

Deno.test('place-order refuses more than MAX_LINE_QTY of one product', async () => {
  const { db, rpcCalls } = fakeDb(tables({ cart_items: [cartRow({ stock: 500 })].map((r) => ({ ...r, qty: 21 })) }), { place_order: () => placed() });
  const res = await handler(post(order), testDeps(db));
  assertEquals([res.status, (await res.json()).code, rpcCalls.filter((c) => c.name === 'place_order').length], [409, 'CART_UNAVAILABLE', 0]);
});

Deno.test('place-order counts an unknown coupon code against the shared coupon-guessing limit', async () => {
  let taken = 0;
  const { db } = fakeDb(tables(), { place_order: () => placed(), take_rate_token: (a) => { if (String(a.p_key).startsWith('coupon:')) taken++; return taken < 1; } });
  const res = await handler(post({ ...order, coupon_code: 'GUESS1' }), testDeps(db));
  assertEquals([res.status, taken], [429, 1]);
});
