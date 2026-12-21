import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const tomato = () => ({ id: 'tomato', name: 'Tomato', price_paise: 4000, mrp_paise: 5200, stock: 42 });

Deno.test('update-product is closed to customers', async () => {
  const res = await handler(post({ product_id: 'tomato', stock: 0 }), testDeps(fakeDb({ products: [tomato()] }).db, { role: 'user' }));
  assertEquals([res.status, (await res.json()).code], [403, 'FORBIDDEN']);
});

Deno.test('admin sets stock and price', async () => {
  const t = { products: [tomato()] };
  const res = await handler(post({ product_id: 'tomato', stock: 0, price_paise: 4500 }), testDeps(fakeDb(t).db, { role: 'admin' }));
  assertEquals(res.status, 200);
  assertEquals([t.products[0].stock, t.products[0].price_paise, t.products[0].mrp_paise], [0, 4500, 5200]);
});

Deno.test('price above MRP is refused', async () => {
  const res = await handler(post({ product_id: 'tomato', price_paise: 6000 }), testDeps(fakeDb({ products: [tomato()] }).db, { role: 'admin' }));
  assertEquals([res.status, (await res.json()).code], [400, 'PRICE_ABOVE_MRP']);
});

Deno.test('negative stock is refused', async () => {
  const res = await handler(post({ product_id: 'tomato', stock: -1 }), testDeps(fakeDb({ products: [tomato()] }).db, { role: 'admin' }));
  assertEquals(res.status, 400);
});

Deno.test('admin sets and clears the pack group and size', async () => {
  const t = { products: [{ ...tomato(), variant_group: null as string | null, pack_label: null as string | null }] };
  let res = await handler(post({ product_id: 'tomato', variant_group: 'tomato', pack_label: '1 kg' }), testDeps(fakeDb(t).db, { role: 'admin' }));
  assertEquals(res.status, 200);
  assertEquals([t.products[0].variant_group, t.products[0].pack_label, t.products[0].price_paise], ['tomato', '1 kg', 4000]);
  res = await handler(post({ product_id: 'tomato', variant_group: null }), testDeps(fakeDb(t).db, { role: 'admin' }));
  assertEquals([res.status, t.products[0].variant_group, t.products[0].pack_label], [200, null, '1 kg']);
});

Deno.test('a bad pack group is refused', async () => {
  const res = await handler(post({ product_id: 'tomato', variant_group: 'Tomato!' }), testDeps(fakeDb({ products: [tomato()] }).db, { role: 'admin' }));
  assertEquals(res.status, 400);
});
