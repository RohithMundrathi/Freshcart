import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const RIDER = '44444444-4444-4444-8444-444444444444';
const tables = (o = {}) => ({
  riders: [{ id: RIDER, user_id: USER_ID }],
  orders: [{ id: ORDER_ID, rider_id: RIDER, status: 'out_for_delivery', ...o }],
  rider_locations: [],
});
const loc = { order_id: ORDER_ID, lat: 17.41, lng: 78.44 };

Deno.test('rider-location needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('rider-location is for riders only', async () => {
  for (const role of ['user', 'admin'] as const) {
    assertEquals((await handler(post(loc), testDeps(fakeDb(tables()).db, { role }))).status, 403);
  }
});

Deno.test('rider-location validates coordinates', async () => {
  const res = await handler(post({ ...loc, lat: 120 }), testDeps(fakeDb(tables()).db, { role: 'rider' }));
  assertEquals([res.status, (await res.json()).message], [400, 'That latitude isn’t valid.']);
});

Deno.test('rider-location stores the latest position for the active order', async () => {
  const { db, calls } = fakeDb(tables());
  const res = await handler(post(loc), testDeps(db, { role: 'rider' }));
  assertEquals([res.status, (await res.json()).ok], [200, true]);
  const up = calls.find((c) => c.op === 'upsert');
  assertEquals((up?.payload as { lat: number }).lat, 17.41);
  assertEquals(up?.table, 'rider_locations');
});

Deno.test('rider-location refuses an order that is not theirs or not out for delivery', async () => {
  const other = await handler(post(loc), testDeps(fakeDb(tables({ rider_id: 'someone-else' })).db, { role: 'rider' }));
  assertEquals([other.status, (await other.json()).code], [403, 'NOT_YOUR_DELIVERY']);
  const done = await handler(post(loc), testDeps(fakeDb(tables({ status: 'delivered' })).db, { role: 'rider' }));
  assertEquals(done.status, 403);
});

Deno.test('rider-location refuses a rider account with no rider profile', async () => {
  const t = tables();
  t.riders = [];
  assertEquals((await handler(post(loc), testDeps(fakeDb(t).db, { role: 'rider' }))).status, 403);
});
