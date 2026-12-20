import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const tables = () => ({
  orders: [{ id: ORDER_ID, user_id: USER_ID, public_id: 'FK-20482' }],
  order_items: [
    { order_id: ORDER_ID, product_id: 'tomato', name: 'Tomato', qty: 2 },
    { order_id: ORDER_ID, product_id: 'capsicum', name: 'Capsicum', qty: 1 },
    { order_id: ORDER_ID, product_id: 'carrot', name: 'Carrot', qty: 5 },
    { order_id: ORDER_ID, product_id: null, name: 'Old thing', qty: 1 },
    { order_id: ORDER_ID, product_id: 'retired', name: 'Retired', qty: 1 },
  ],
  products: [
    { id: 'tomato', stock: 42, is_active: true },
    { id: 'capsicum', stock: 0, is_active: true },
    { id: 'carrot', stock: 3, is_active: true },
    { id: 'retired', stock: 10, is_active: false },
  ],
  cart_items: [{ user_id: USER_ID, product_id: 'tomato', qty: 1 }],
});

Deno.test('reorder needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('reorder adds what is in stock, skips the rest and says so', async () => {
  const { db, calls } = fakeDb(tables());
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db));
  const out = await res.json();
  assertEquals(res.status, 200);
  assertEquals(out.added.map((a: { product_id: string; qty: number; cart_qty: number; capped: boolean }) => [a.product_id, a.qty, a.cart_qty, a.capped]), [['tomato', 2, 3, false], ['carrot', 3, 3, true]]);
  assertEquals(out.skipped.map((s: { name: string; reason: string }) => [s.name, s.reason]), [['Capsicum', 'Out of stock'], ['Old thing', 'No longer available'], ['Retired', 'No longer available']]);
  assertEquals(out.message, 'Added 2 items from FK-20482. 3 items couldn’t be added.');
  const up = calls.find((c) => c.op === 'upsert');
  assertEquals(up?.payload, [{ user_id: USER_ID, product_id: 'tomato', qty: 3 }, { user_id: USER_ID, product_id: 'carrot', qty: 3 }]);
});

Deno.test('reorder with nothing available changes nothing', async () => {
  const t = tables();
  t.products = [];
  const { db, calls } = fakeDb(t);
  const out = await (await handler(post({ order_id: ORDER_ID }), testDeps(db))).json();
  assertEquals([out.added.length, out.skipped.length], [0, 5]);
  assertEquals(calls.some((c) => c.op === 'upsert'), false);
});

Deno.test('reorder is owner only', async () => {
  const t = tables();
  t.orders[0].user_id = 'someone-else';
  assertEquals((await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb(t).db))).status, 404);
});
