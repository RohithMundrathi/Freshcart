import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, fakeFetch, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const RIDER = '44444444-4444-4444-8444-444444444444';
// testDeps' clock is 2026-12-14T05:30:00Z.
const WATCHED = [{ order_id: ORDER_ID, watched_until: '2026-12-14T05:30:40Z' }];
const EXPIRED = [{ order_id: ORDER_ID, watched_until: '2026-12-14T05:29:00Z' }];
const tables = (o = {}, watch: object[] = []) => ({
  riders: [{ id: RIDER, user_id: USER_ID }],
  orders: [{ id: ORDER_ID, rider_id: RIDER, status: 'out_for_delivery', ...o }],
  order_watch: watch,
});
const loc = { order_id: ORDER_ID, lat: 17.41, lng: 78.44 };
const checkpointRpc = (arrived = false) => ({ update_rider_checkpoint: () => ({ arrived, distance_m: arrived ? 30 : 400 }) });

Deno.env.set('SUPABASE_URL', 'https://x.supabase.co');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'service-key');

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

Deno.test('an unwatched order is checkpointed but not broadcast, and the rider is told to slow down', async () => {
  const { db, rpcCalls } = fakeDb(tables({}, EXPIRED), checkpointRpc());
  const { fetch, requests } = fakeFetch({});
  const res = await handler(post(loc), testDeps(db, { role: 'rider', fetch }));
  assertEquals(await res.json(), { ok: true, watched: false, arrived: false, nextMs: 20_000 });
  assertEquals(rpcCalls.map((c) => c.name), ['take_rate_token', 'update_rider_checkpoint']);
  assertEquals(requests.length, 0);
});

Deno.test('a watched order is broadcast on its private topic and the rider is told to report often', async () => {
  const { db } = fakeDb(tables({}, WATCHED), checkpointRpc());
  const { fetch, requests } = fakeFetch({});
  const res = await handler(post({ ...loc, checkpoint: false, heading: 90, speed: 6.5 }), testDeps(db, { role: 'rider', fetch }));
  assertEquals(await res.json(), { ok: true, watched: true, arrived: false, nextMs: 4_000 });
  assertEquals(requests.length, 1);
  assertEquals(requests[0].url, 'https://x.supabase.co/realtime/v1/api/broadcast');
  const msg = JSON.parse(requests[0].init!.body as string).messages[0];
  assertEquals([msg.topic, msg.event, msg.private], [`order:${ORDER_ID}`, 'loc', true]);
  assertEquals([msg.payload.lat, msg.payload.lng, msg.payload.heading, msg.payload.speed], [17.41, 78.44, 90, 6.5]);
});

Deno.test('a position that is not a checkpoint is not written to the database', async () => {
  const { db, rpcCalls, calls } = fakeDb(tables({}, WATCHED), checkpointRpc());
  await handler(post({ ...loc, checkpoint: false }), testDeps(db, { role: 'rider', fetch: fakeFetch({}).fetch }));
  assertEquals([rpcCalls.length, calls.some((c) => c.op === 'upsert')], [0, false]);
});

Deno.test('reaching the door is reported back', async () => {
  const res = await handler(post(loc), testDeps(fakeDb(tables(), checkpointRpc(true)).db, { role: 'rider' }));
  assertEquals((await res.json()).arrived, true);
});

Deno.test('a failed broadcast does not fail the rider’s post', async () => {
  const { db } = fakeDb(tables({}, WATCHED), checkpointRpc());
  const { fetch } = fakeFetch({ error: 'down' }, 500);
  const res = await handler(post(loc), testDeps(db, { role: 'rider', fetch }));
  assertEquals([res.status, (await res.json()).ok], [200, true]);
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

Deno.test('fixes past the per-order limit are dropped: nothing saved, nothing broadcast', async () => {
  const { db, rpcCalls } = fakeDb(tables({}, WATCHED), { ...checkpointRpc(), take_rate_token: () => false });
  const { fetch, requests } = fakeFetch({});
  const res = await handler(post(loc), testDeps(db, { role: 'rider', fetch }));
  assertEquals(await res.json(), { ok: true, watched: false, arrived: false, nextMs: 20_000, dropped: true });
  assertEquals([rpcCalls.map((c) => c.name), requests.length], [['take_rate_token'], 0]);
});
