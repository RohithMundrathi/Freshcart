import { assertEquals, assertObjectMatch } from 'jsr:@std/assert@1';
import { fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler, slugify } from './handler.ts';

const tables = () => ({
  categories: [{ id: 'vegetables', label: 'Vegetables' }],
  products: [{ id: 'tomato', name: 'Tomato', is_active: true, image_paths: [] }, { id: 'okra', name: 'Okra', is_active: true, image_paths: [] }],
  product_categories: [{ product_id: 'tomato', category_id: 'vegetables' }],
  order_items: [{ id: 'oi1', product_id: 'tomato' }],
  reviews: [] as { id: string; product_id: string }[],
});
const okra = (o = {}) => ({ action: 'create', name: 'Baby Spinach', category_id: 'vegetables', unit: 'bunch', price_paise: 2000, mrp_paise: 2500, stock: 30, ...o });
const call = async (body: unknown, t = tables(), role: 'admin' | 'user' = 'admin') => {
  const res = await handler(post(body), testDeps(fakeDb(t).db, { role }));
  return { status: res.status, body: await res.json(), t };
};

Deno.test('slugify keeps a-z, 0-9 and single dashes', () => {
  assertEquals(slugify('  Baby Spinach (Organic)! '), 'baby-spinach-organic');
  assertEquals(slugify('Jalapeño 2.0'), 'jalapeno-2-0');
  assertEquals(slugify('!!'), '');
});

Deno.test('admin-products is closed to customers', async () => {
  for (const body of [okra(), { action: 'set_active', product_id: 'okra', is_active: false }, { action: 'delete', product_id: 'okra' }]) {
    const r = await call(body, tables(), 'user');
    assertEquals([r.status, r.body.code], [403, 'FORBIDDEN']);
  }
});

Deno.test('create inserts the product and its category link with defaults', async () => {
  const r = await call(okra({ origin: '  Pune  ', organic: true, tags: ['arrival'] }));
  assertEquals([r.status, r.body.product_id, r.body.is_active], [200, 'baby-spinach', true]);
  const p = r.t.products.find((x) => x.id === 'baby-spinach') as Record<string, unknown>;
  assertEquals([p.name, p.art, p.tint, p.unit, p.price_paise, p.mrp_paise, p.stock, p.origin, p.description, p.organic, p.fresh, p.is_active],
    ['Baby Spinach', 'basket', 'neutral', 'bunch', 2000, 2500, 30, 'Pune', null, true, false, true]);
  assertEquals(p.tags, ['arrival']);
  assertObjectMatch(r.t.product_categories.at(-1)!, { product_id: 'baby-spinach', category_id: 'vegetables' });
});

Deno.test('create can save a hidden draft with chosen art and tint', async () => {
  const r = await call(okra({ art: 'spinach', tint: 'green', is_active: false }));
  const p = r.t.products.find((x) => x.id === 'baby-spinach') as Record<string, unknown>;
  assertEquals([r.status, p.art, p.tint, p.is_active], [200, 'spinach', 'green', false]);
});

Deno.test('create refuses a duplicate slug', async () => {
  const r = await call(okra({ name: 'OKRA!' }));
  assertEquals([r.status, r.body.code], [409, 'PRODUCT_EXISTS']);
  assertEquals(r.t.products.length, 2);
});

Deno.test('create refuses price above MRP', async () => {
  const r = await call(okra({ price_paise: 3000 }));
  assertEquals([r.status, r.body.code, r.body.message], [400, 'PRICE_ABOVE_MRP', 'The price can’t be above the MRP.']);
});

Deno.test('create refuses an unknown category, art, tint or unit', async () => {
  const cat = await call(okra({ category_id: 'nope' }));
  assertEquals([cat.status, cat.body.code], [400, 'CATEGORY_NOT_FOUND']);
  assertEquals(cat.t.products.length, 2);
  for (const bad of [{ art: 'rain' }, { tint: 'blue' }, { unit: '500 g' }]) {
    const r = await call(okra(bad));
    assertEquals([r.status, r.body.code], [400, 'VALIDATION']);
    assertEquals(r.body.message === 'Unknown product action.', false, 'the field says what is wrong');
  }
});

Deno.test('create validates name, money and stock', async () => {
  for (const bad of [{ name: 'A' }, { name: 'x'.repeat(61) }, { name: '!!' }, { price_paise: 0 }, { price_paise: 19.5 }, { mrp_paise: -1 },
    { stock: -1 }, { stock: 1.5 }, { stock: 100_001 }, { description: 'x'.repeat(501) }, { tags: ['vip'] }]) {
    const r = await call(okra(bad));
    assertEquals([r.status, r.body.code], [400, 'VALIDATION'], JSON.stringify(bad));
  }
});

Deno.test('set_active hides and restores', async () => {
  const t = tables();
  const hide = await call({ action: 'set_active', product_id: 'okra', is_active: false }, t);
  assertEquals([hide.status, t.products[1].is_active], [200, false]);
  const back = await call({ action: 'set_active', product_id: 'okra', is_active: true }, t);
  assertEquals([back.status, t.products[1].is_active], [200, true]);
});

Deno.test('set_active and delete report a missing product', async () => {
  for (const body of [{ action: 'set_active', product_id: 'ghost', is_active: false }, { action: 'delete', product_id: 'ghost' }]) {
    const r = await call(body);
    assertEquals([r.status, r.body.code], [404, 'PRODUCT_NOT_FOUND']);
  }
});

Deno.test('delete is refused once the product has orders', async () => {
  const r = await call({ action: 'delete', product_id: 'tomato' });
  assertEquals([r.status, r.body.code, r.body.message], [409, 'PRODUCT_IN_USE', 'This product has orders or reviews. Hide it instead.']);
  assertEquals(r.t.products.length, 2);
});

Deno.test('delete is refused once the product has reviews', async () => {
  const t = tables();
  t.reviews.push({ id: 'r1', product_id: 'okra' });
  const r = await call({ action: 'delete', product_id: 'okra' }, t);
  assertEquals([r.status, r.body.code], [409, 'PRODUCT_IN_USE']);
});

Deno.test('delete removes a product nobody ordered or reviewed', async () => {
  const r = await call({ action: 'delete', product_id: 'okra' });
  assertEquals([r.status, r.body.deleted], [200, true]);
  assertEquals(r.t.products.map((p) => p.id), ['tomato']);
});

Deno.test('an unknown action is refused', async () => {
  const r = await call({ action: 'rename', product_id: 'okra' });
  assertEquals([r.status, r.body.code], [400, 'VALIDATION']);
});

Deno.test('create saves the pack group and size', async () => {
  const r = await call(okra({ name: 'Tomato 5 kg', variant_group: ' Tomato ', pack_label: ' 5 kg ' }));
  const p = r.t.products.find((x) => x.id === 'tomato-5-kg') as Record<string, unknown>;
  assertEquals([r.status, p.variant_group, p.pack_label], [200, 'tomato', '5 kg']);
  const plain = await call(okra());
  const q = plain.t.products.find((x) => x.id === 'baby-spinach') as Record<string, unknown>;
  assertEquals([q.variant_group, q.pack_label], [null, null]);
});

Deno.test('create refuses a bad pack group or a long pack size', async () => {
  for (const o of [{ variant_group: 'to mato' }, { variant_group: 'x'.repeat(41) }, { pack_label: 'x'.repeat(21) }, { pack_label: '  ' }]) {
    const r = await call(okra(o));
    assertEquals(r.status, 400, JSON.stringify(o));
  }
});
