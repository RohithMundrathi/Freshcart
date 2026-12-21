import { assertEquals } from 'jsr:@std/assert@1';
import { baseTables, fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

Deno.test('delivery-slots needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('delivery-slots returns 5 days with availability and the first open slot', async () => {
  const res = await handler(post({}), testDeps(fakeDb(baseTables()).db)); // 11:00 IST, shop open
  const r = await res.json();
  assertEquals(res.status, 200);
  assertEquals(r.days.length, 5);
  assertEquals(r.days[0].slots.map((s: { available: boolean }) => s.available), [false, true, true]);
  assertEquals(r.first_available, { date: '2026-12-14', slot_id: 's3' });
  assertEquals(r.instant, null); // instant delivery is off unless an admin turns it on
});

Deno.test('delivery-slots offers instant delivery from the admin setting, not when closed', async () => {
  const t = baseTables();
  Object.assign(t.service_status[0], { instant_enabled: true, instant_min_minutes: 5, instant_max_minutes: 10 });
  const r = await (await handler(post({}), testDeps(fakeDb(t).db))).json();
  assertEquals(r.instant, { id: 'instant', label: 'Instant · 5–10 min', note: 'Straight from the store', min_minutes: 5, max_minutes: 10 });
  assertEquals(r.days[0].slots.length, 3); // scheduled slots unchanged
  t.service_status[0].mode = 'closed';
  assertEquals((await (await handler(post({}), testDeps(fakeDb(t).db))).json()).instant, null);
});

Deno.test('delivery-slots counts live orders against capacity', async () => {
  const t = { ...baseTables(), orders: [{ slot_id: 's3', slot_date: '2026-12-14', status: 'placed' }, { slot_id: 's3', slot_date: '2026-12-14', status: 'confirmed' }, { slot_id: 's5', slot_date: '2026-12-14', status: 'cancelled' }] };
  const r = await (await handler(post({}), testDeps(fakeDb(t).db))).json();
  assertEquals(r.days[0].slots.map((s: { reason: string | null }) => s.reason), ['passed', 'full', null]);
});

Deno.test('delivery-slots when the shop is closed: no slot today, first is tomorrow morning', async () => {
  const t = baseTables();
  t.service_status[0].mode = 'closed';
  const r = await (await handler(post({}), testDeps(fakeDb(t).db))).json();
  assertEquals(r.shop_open, false);
  assertEquals(r.days[0].slots.every((s: { reason: string }) => s.reason === 'closed'), true);
  assertEquals(r.first_available, { date: '2026-12-15', slot_id: 's1' });
});
