import { assertEquals } from 'jsr:@std/assert@1';
import { baseTables, fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const body = { opens_at: '06:00', last_order_at: '21:30', closes_at: '23:00' };
const tables = () => { const t = baseTables(); t.service_status[0].id = true; return t; };

Deno.test('store-hours is admin only', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
  for (const role of ['user', 'rider'] as const) {
    const res = await handler(post(body), testDeps(fakeDb(tables()).db, { role }));
    assertEquals([res.status, (await res.json()).code], [403, 'FORBIDDEN']);
  }
});

Deno.test('store-hours saves the three times', async () => {
  const t = tables();
  const res = await handler(post({ opens_at: '07:15', last_order_at: '20:00', closes_at: '22:45' }), testDeps(fakeDb(t).db, { role: 'admin' }));
  assertEquals(res.status, 200);
  const s = t.service_status[0];
  assertEquals([s.opens_at, s.last_order_at, s.closes_at], ['07:15', '20:00', '22:45']);
});

Deno.test('store-hours refuses bad formats and an impossible order of times, writing nothing', async () => {
  const bad = async (o: object) => {
    const t = tables(); const before = t.service_status[0].opens_at;
    const res = await handler(post({ ...body, ...o }), testDeps(fakeDb(t).db, { role: 'admin' }));
    assertEquals(t.service_status[0].opens_at, before);
    return [res.status, (await res.json()).message];
  };
  assertEquals(await bad({ opens_at: '6:00' }), [400, 'Enter the opening time as HH:MM, for example 06:30.']);
  assertEquals(await bad({ closes_at: '24:00' }), [400, 'Enter the closing time as HH:MM, for example 06:30.']);
  assertEquals(await bad({ opens_at: '22:00' }), [400, 'The last same-day order must be after opening.']);
  assertEquals(await bad({ last_order_at: '23:30' }), [400, 'The last same-day order can’t be after closing.']);
});

Deno.test('store-hours allows the last same-day order exactly at closing', async () => {
  const res = await handler(post({ ...body, last_order_at: '23:00' }), testDeps(fakeDb(tables()).db, { role: 'admin' }));
  assertEquals(res.status, 200);
});
