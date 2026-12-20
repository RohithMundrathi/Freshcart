import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const RIDER = '44444444-4444-4444-8444-444444444444';
const order = (o = {}) => ({ id: ORDER_ID, public_id: 'FK-1', rider_id: RIDER, status: 'out_for_delivery', address: { name: 'Meera' }, total_paise: 5000, payment_method: 'cod', payment_status: 'cod_due', placed_at: '2026-12-20T10:00:00Z', ...o });
const tables = (orders = [order()]) => ({ riders: [{ id: RIDER, user_id: USER_ID }], orders });

Deno.test('rider-deliveries needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('rider-deliveries is for riders only', async () => {
  for (const role of ['user', 'admin'] as const) {
    assertEquals((await handler(post({}), testDeps(fakeDb(tables()).db, { role }))).status, 403);
  }
});

Deno.test('rider-deliveries returns only this rider\'s out-for-delivery orders', async () => {
  const t = tables([order(), order({ id: 'o2', status: 'delivered' }), order({ id: 'o3', rider_id: 'someone-else' })]);
  const res = await handler(post({}), testDeps(fakeDb(t).db, { role: 'rider' }));
  const body = await res.json();
  assertEquals(res.status, 200);
  assertEquals(body.deliveries.map((d: { id: string }) => d.id), [ORDER_ID]);
});

Deno.test('rider-deliveries is empty for a rider account with no rider profile', async () => {
  const res = await handler(post({}), testDeps(fakeDb({ riders: [], orders: [order()] }).db, { role: 'rider' }));
  assertEquals((await res.json()).deliveries, []);
});
