// Instant delivery through place-order (kept apart from handler_test.ts so parallel changes there don't collide).
import { assertEquals } from 'jsr:@std/assert@1';
import { baseTables, fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const ADDRESS = '33333333-3333-4333-8333-333333333333';
const cartRow = { user_id: '11111111-1111-4111-8111-111111111111', qty: 2, products: { id: 'tomato', name: 'Tomato', unit: 'kg', price_paise: 4000, mrp_paise: 5200, stock: 42, is_active: true } };
const order = { slot_id: 'instant', slot_date: '2026-12-14', address_id: ADDRESS, payment_method: 'cod' };
const placed = () => ({ order_id: 'o1', public_id: 'FK-20482', total_paise: 11000, payment_method: 'cod', razorpay_order_id: null, existing: false });
const tables = (instant: Record<string, unknown> = { instant_enabled: true, instant_min_minutes: 5, instant_max_minutes: 10 }) => {
  const t = baseTables();
  t.cart_items = [cartRow];
  Object.assign(t.service_status[0], instant);
  return t;
};

Deno.test('place-order places an instant order for today with the promised time', async () => {
  const { db, rpcCalls } = fakeDb(tables(), { place_order: placed });
  const res = await handler(post({ ...order, slot_date: '2026-12-20' }), testDeps(db)); // the app's date is ignored
  const out = await res.json();
  assertEquals([res.status, out.is_preorder], [200, false]);
  const p = rpcCalls[0].args.p;
  assertEquals([p.slot_id, p.slot_label, p.slot_date, p.is_preorder], [null, 'Instant · 5–10 min', '2026-12-14', false]);
  assertEquals(p.promised_by, '2026-12-14T05:40:00.000Z'); // 11:00 IST + 10 min
});

Deno.test('place-order refuses instant when it is off or the shop is closed', async () => {
  const run = async (t: ReturnType<typeof tables>) => {
    const { db, rpcCalls } = fakeDb(t, { place_order: placed });
    const res = await handler(post(order), testDeps(db));
    return [res.status, (await res.json()).code, rpcCalls.length];
  };
  assertEquals(await run(tables({ instant_enabled: false })), [409, 'INSTANT_UNAVAILABLE', 0]);
  assertEquals(await run(tables({ instant_enabled: true, mode: 'closed' })), [409, 'INSTANT_UNAVAILABLE', 0]);
});

Deno.test('scheduled slots still place as before when instant is on', async () => {
  const { db, rpcCalls } = fakeDb(tables(), { place_order: placed });
  await handler(post({ ...order, slot_id: 's3' }), testDeps(db));
  const p = rpcCalls[0].args.p;
  assertEquals([p.slot_id, p.slot_date, p.promised_by], ['s3', '2026-12-14', undefined]);
});
