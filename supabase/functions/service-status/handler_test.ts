import { assertEquals } from 'jsr:@std/assert@1';
import { baseTables, fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const tables = (mode = 'normal') => {
  const t = baseTables();
  t.service_status = [{ id: true, mode, rain_area: 'Banjara Hills', rain_delay: '15–20 min', message: null, opens_at: '06:00:00', closes_at: '23:00:00', last_order_at: '21:30:00' }];
  return t;
};
const rpcs = { notify_rain: () => 12, clear_rain_notifications: () => 12 };

Deno.test('service-status needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('service-status is admin only', async () => {
  for (const role of ['user', 'rider'] as const) {
    const res = await handler(post({ mode: 'rain' }), testDeps(fakeDb(tables(), rpcs).db, { role }));
    assertEquals([res.status, (await res.json()).code], [403, 'FORBIDDEN']);
  }
});

Deno.test('service-status validates the mode', async () => {
  const res = await handler(post({ mode: 'flood' }), testDeps(fakeDb(tables(), rpcs).db, { role: 'admin' }));
  assertEquals([res.status, (await res.json()).message], [400, 'Choose normal, rain or closed.']);
});

Deno.test('switching to rain saves the mode and notifies customers in the area', async () => {
  const t = tables();
  const { db, rpcCalls } = fakeDb(t, rpcs);
  const res = await handler(post({ mode: 'rain', message: 'Heavy rain' }), testDeps(db, { role: 'admin' }));
  assertEquals(await res.json(), { mode: 'rain', message: 'Heavy rain', notified: 12, cleared: 0 });
  assertEquals(t.service_status[0].mode, 'rain');
  assertEquals(rpcCalls[0].name, 'notify_rain');
  assertEquals(rpcCalls[0].args, { p_area: 'Banjara Hills', p_title: 'Rain in Banjara Hills', p_body: 'Deliveries may take 15–20 min longer. A ₹20 rain fee goes to your delivery partner.' });
});

Deno.test('staying in rain does not notify twice', async () => {
  const { db, rpcCalls } = fakeDb(tables('rain'), rpcs);
  await handler(post({ mode: 'rain', message: 'Still raining' }), testDeps(db, { role: 'admin' }));
  assertEquals(rpcCalls.length, 0);
});

Deno.test('switching back from rain clears the notifications', async () => {
  const t = tables('rain');
  const { db, rpcCalls } = fakeDb(t, rpcs);
  const out = await (await handler(post({ mode: 'normal' }), testDeps(db, { role: 'admin' }))).json();
  assertEquals([out.cleared, out.notified, t.service_status[0].mode], [12, 0, 'normal']);
  assertEquals(rpcCalls[0].name, 'clear_rain_notifications');
});

Deno.test('closed mode needs no notification', async () => {
  const { db, rpcCalls } = fakeDb(tables(), rpcs);
  assertEquals((await handler(post({ mode: 'closed' }), testDeps(db, { role: 'admin' }))).status, 200);
  assertEquals(rpcCalls.length, 0);
});

Deno.test('rain needs a rain area', async () => {
  const t = tables();
  t.service_status[0].rain_area = null;
  const res = await handler(post({ mode: 'rain' }), testDeps(fakeDb(t, rpcs).db, { role: 'admin' }));
  assertEquals([res.status, (await res.json()).code], [400, 'RAIN_AREA_MISSING']);
});

Deno.test('answering a weather suggestion confirms it for rain and dismisses it otherwise', async () => {
  const ID = '66666666-6666-4666-8666-666666666666';
  const t = { ...tables(), rain_suggestions: [{ id: ID, status: 'pending' }] };
  await handler(post({ mode: 'rain', suggestion_id: ID }), testDeps(fakeDb(t, rpcs).db, { role: 'admin' }));
  assertEquals(t.rain_suggestions[0].status, 'confirmed');

  const t2 = { ...tables(), rain_suggestions: [{ id: ID, status: 'pending' }] };
  await handler(post({ mode: 'normal', suggestion_id: ID }), testDeps(fakeDb(t2, rpcs).db, { role: 'admin' }));
  assertEquals(t2.rain_suggestions[0].status, 'dismissed');
});

Deno.test('an admin taking over clears the automatic flags', async () => {
  const t = tables('rain');
  (t.service_status[0] as Record<string, unknown>).auto_rain = true;
  await handler(post({ mode: 'rain', message: 'Heavy rain' }), testDeps(fakeDb(t, rpcs).db, { role: 'admin' }));
  assertEquals(t.service_status[0].auto_rain, false);
});
