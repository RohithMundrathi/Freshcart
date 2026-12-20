import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const order = (o = {}) => ({
  id: ORDER_ID, user_id: USER_ID, public_id: 'FK-20482', placed_at: '2026-12-14T05:30:00Z', status: 'delivered', payment_status: 'paid', payment_method: 'upi',
  address: { line1: 'Flat 402', city: 'Hyderabad' }, subtotal_paise: 8000, discount_paise: 0, coupon_code: null, delivery_paise: 2500, handling_paise: 500,
  rain_paise: 0, total_paise: 11000, is_preorder: false, invoice_path: null, ...o,
});
const rest = { order_items: [{ order_id: ORDER_ID, name: 'Tomato', unit: 'kg', qty: 2, price_paise: 4000 }], profiles: [{ user_id: USER_ID, name: 'Asha Rao', phone: '+919999900001' }] };

Deno.test('generate-invoice needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('generate-invoice builds the PDF once, stores it under the owner and returns a signed URL', async () => {
  const uploads: string[] = [];
  const t = { orders: [order()], ...rest };
  const { db } = fakeDb(t, {}, { signedUrl: 'https://signed.test', uploads });
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db));
  const out = await res.json();
  assertEquals([res.status, out.expires_in], [200, 3600]);
  assertEquals(out.url, `https://signed.test/${USER_ID}/${ORDER_ID}.pdf`);
  assertEquals(uploads, [`${USER_ID}/${ORDER_ID}.pdf`]);
  assertEquals(t.orders[0].invoice_path, `${USER_ID}/${ORDER_ID}.pdf`);
});

Deno.test('generate-invoice reuses the cached PDF', async () => {
  const uploads: string[] = [];
  const t = { orders: [order({ invoice_path: 'cached.pdf' })], ...rest };
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb(t, {}, { signedUrl: 'https://signed.test', uploads }).db));
  assertEquals((await res.json()).url, 'https://signed.test/cached.pdf');
  assertEquals(uploads.length, 0);
});

Deno.test('generate-invoice rebuilds if the cached file has gone missing', async () => {
  const uploads: string[] = [];
  const t = { orders: [order({ invoice_path: 'gone.pdf' })], ...rest };
  // First signing attempt (the cached path) fails: no signedUrl configured for it, so rebuild and sign again.
  const { db } = fakeDb(t, {}, { uploads });
  const res = await handler(post({ order_id: ORDER_ID }), testDeps(db));
  assertEquals(res.status, 500); // nothing can be signed in this fake at all
  assertEquals(uploads.length, 1);
});

Deno.test('generate-invoice is owner only', async () => {
  const t = { orders: [order({ user_id: 'someone-else' })], ...rest };
  assertEquals((await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb(t, {}, { signedUrl: 'x' }).db))).status, 404);
});

Deno.test('generate-invoice is not available for cancelled or unpaid orders', async () => {
  for (const o of [{ status: 'cancelled' }, { payment_status: 'pending' }]) {
    const res = await handler(post({ order_id: ORDER_ID }), testDeps(fakeDb({ orders: [order(o)], ...rest }, {}, { signedUrl: 'x' }).db));
    assertEquals([res.status, (await res.json()).code], [409, 'INVOICE_UNAVAILABLE']);
  }
});
