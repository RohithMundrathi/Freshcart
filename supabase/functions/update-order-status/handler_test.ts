import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const RIDER = '44444444-4444-4444-8444-444444444444';
const order = (o = {}) => ({ id: ORDER_ID, public_id: 'FK-20482', status: 'confirmed', payment_status: 'paid', payment_method: 'upi', rider_id: null, ...o });
const rpcs = { advance_order: (a: Record<string, string>) => ({ status: a.p_to, public_id: 'FK-20482' }) };

Deno.test('update-order-status needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('update-order-status is closed to customers', async () => {
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb({ orders: [order()] }, rpcs).db, { role: 'user' }));
  assertEquals([res.status, (await res.json()).code], [403, 'FORBIDDEN']);
});

Deno.test('admin moves an order to the next status', async () => {
  const { db, rpcCalls } = fakeDb({ orders: [order()] }, rpcs);
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db, { role: 'admin' }));
  assertEquals((await res.json()).status, 'packed');
  assertEquals(rpcCalls[0].args, { p_order: ORDER_ID, p_from: 'confirmed', p_to: 'packed', p_rider: null, p_actor: USER_ID });
});

Deno.test('sending an order out needs a rider, then assigns them', async () => {
  const t = { orders: [order({ status: 'packed' })], riders: [{ id: RIDER, user_id: null }] };
  const { db, rpcCalls } = fakeDb(t, rpcs);
  const deps = testDeps(db, { role: 'admin' });
  const missing = await handler(post({ order_id: ORDER_ID }), deps);
  assertEquals([missing.status, (await missing.json()).code], [400, 'RIDER_REQUIRED']);
  const ok = await handler(post({ order_id: ORDER_ID, rider_id: RIDER }), deps);
  assertEquals([ok.status, (await ok.json()).status], [200, 'out_for_delivery']);
  assertEquals(rpcCalls[0].args.p_rider, RIDER);
});

Deno.test('an unknown rider is refused', async () => {
  const { db } = fakeDb({ orders: [order({ status: 'packed' })], riders: [] }, rpcs);
  const res = await handler(post({ order_id: ORDER_ID, rider_id: RIDER }), testDeps(db, { role: 'admin' }));
  assertEquals(res.status, 404);
});

Deno.test('a rider can only deliver their own order', async () => {
  const t = (rider_id: string | null) => ({ orders: [order({ status: 'out_for_delivery', rider_id })], riders: [{ id: RIDER, user_id: USER_ID }] });
  const mine = await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb(t(RIDER), rpcs).db, { role: 'rider' }));
  assertEquals([mine.status, (await mine.json()).status], [200, 'delivered']);
  const other = await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb(t('someone-else'), rpcs).db, { role: 'rider' }));
  assertEquals(other.status, 403);
});

Deno.test('a rider cannot pack or confirm', async () => {
  const t = { orders: [order()], riders: [{ id: RIDER, user_id: USER_ID }] };
  assertEquals((await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb(t, rpcs).db, { role: 'rider' }))).status, 403);
});

Deno.test('finished orders and orders waiting for payment do not move', async () => {
  const run = (o: object) => handler(post({ order_id: ORDER_ID }), testDeps(fakeDb({ orders: [order(o)] }, rpcs).db, { role: 'admin' }));
  assertEquals((await (await run({ status: 'delivered' })).json()).code, 'NO_NEXT_STATUS');
  assertEquals((await (await run({ status: 'cancelled' })).json()).code, 'NO_NEXT_STATUS');
  assertEquals((await (await run({ status: 'placed', payment_status: 'pending' })).json()).code, 'PAYMENT_PENDING');
});

Deno.test('two people advancing at once: the loser gets a friendly conflict', async () => {
  const { db } = fakeDb({ orders: [order()] }, { advance_order: () => { throw new Error('STATUS_CONFLICT:packed'); } });
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db, { role: 'admin' }));
  assertEquals([res.status, (await res.json()).code], [409, 'STATUS_CONFLICT']);
});
