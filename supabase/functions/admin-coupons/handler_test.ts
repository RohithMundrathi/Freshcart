import { assertEquals, assertObjectMatch } from 'jsr:@std/assert@1';
import { fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const tables = () => ({
  coupons: [{ code: 'FRESH30', title: '30% off up to ₹100', detail: 'On orders above ₹199', type: 'pct', value: 30, cap_paise: 10000, min_paise: 19900, active: true }] as Record<string, unknown>[],
});
const pct = (o = {}) => ({ action: 'upsert', is_new: true, code: 'test20', title: '20% off', detail: 'On orders above ₹199', type: 'pct', value: 20, cap_paise: 10000, min_paise: 19900, ...o });
const call = async (body: unknown, t = tables(), role: 'admin' | 'user' | 'rider' = 'admin') => {
  const f = fakeDb(t);
  const res = await handler(post(body), testDeps(f.db, { role }));
  return { status: res.status, body: await res.json(), t, writes: f.calls.filter((c) => c.op !== 'select') };
};
const refused = async (body: unknown, message?: string) => {
  const r = await call(body);
  assertEquals([r.status, r.body.code, r.writes.length], [400, 'VALIDATION', 0]);
  if (message) assertEquals(r.body.message, message);
};

Deno.test('admin-coupons is closed to customers and riders', async () => {
  for (const role of ['user', 'rider'] as const) {
    for (const body of [pct(), { action: 'set_active', code: 'FRESH30', active: false }]) {
      const r = await call(body, tables(), role);
      assertEquals([r.status, r.body.code, r.writes.length], [403, 'FORBIDDEN', 0]);
    }
  }
});

Deno.test('create uppercases the code and saves every field with defaults', async () => {
  const r = await call(pct({ code: ' test20 ', max_uses: 500, per_user_limit: 1, expires_at: '2027-01-31T18:29:59Z' }));
  assertEquals(r.status, 200);
  assertObjectMatch(r.t.coupons.at(-1)!, {
    code: 'TEST20', title: '20% off', type: 'pct', value: 20, cap_paise: 10000, min_paise: 19900, max_uses: 500, per_user_limit: 1,
    first_order_only: false, starts_at: null, expires_at: '2027-01-31T18:29:59Z', active: true,
  });
});

Deno.test('create refuses a code that already exists', async () => {
  const r = await call(pct({ code: 'fresh30' }));
  assertEquals([r.status, r.body.code, r.writes.length], [409, 'COUPON_EXISTS', 0]);
});

Deno.test('code must be 3 to 20 letters or digits', async () => {
  for (const code of ['AB', 'A'.repeat(21), 'TEST 20', 'TEST-20', '']) await refused(pct({ code }));
});

Deno.test('pct: 1 to 90 percent, cap optional from ₹1', async () => {
  for (const value of [1, 90]) assertEquals((await call(pct({ value }))).status, 200);
  assertEquals((await call(pct({ cap_paise: null }))).status, 200);
  await refused(pct({ value: 95 }), 'Percent off must be 1 to 90.');
  await refused(pct({ value: 0 }));
  await refused(pct({ value: 12.5 }));
  await refused(pct({ cap_paise: 99 }));
  await refused(pct({ cap_paise: 100_001 }));
});

Deno.test('flat: whole paise from ₹1 to ₹1,000 and no cap', async () => {
  const flat = (o = {}) => pct({ type: 'flat', value: 5000, cap_paise: null, ...o });
  assertEquals((await call(flat())).status, 200);
  await refused(flat({ value: 99 }));
  await refused(flat({ value: 100_001 }));
  await refused(flat({ cap_paise: 5000 }), 'Only % off coupons have a maximum discount.');
});

Deno.test('delivery: value 0 and no cap', async () => {
  const del = (o = {}) => pct({ type: 'delivery', value: 0, cap_paise: null, ...o });
  assertEquals((await call(del())).status, 200);
  await refused(del({ value: 100 }));
  await refused(del({ cap_paise: 100 }));
});

Deno.test('min order, limits, text lengths and dates are checked', async () => {
  for (const bad of [{ min_paise: -1 }, { min_paise: 1_000_001 }, { max_uses: 0 }, { per_user_limit: 0 }, { title: 'x'.repeat(41) },
    { detail: 'x'.repeat(121) }, { title: '' }, { type: 'bogo' }, { starts_at: 'tomorrow' }]) await refused(pct(bad));
  await refused(pct({ starts_at: '2027-01-02T00:00:00Z', expires_at: '2027-01-01T00:00:00Z' }), 'The end date must be after the start date.');
  assertEquals((await call(pct({ starts_at: '2027-01-01T00:00:00+05:30', expires_at: '2027-01-02T00:00:00+05:30' }))).status, 200);
});

Deno.test('edit changes fields of an existing coupon, never its code', async () => {
  const r = await call(pct({ is_new: false, code: 'FRESH30', value: 30, cap_paise: 15000 }));
  assertEquals([r.status, r.body.cap_paise, r.t.coupons.length], [200, 15000, 1]);
  assertEquals(r.writes.length, 1);
  assertEquals((r.writes[0].payload as Record<string, unknown>).code, undefined);
  // An edit with a code that doesn't exist is not a rename and creates nothing.
  const gone = await call(pct({ is_new: false, code: 'FRESH31' }));
  assertEquals([gone.status, gone.body.code, gone.writes.length, gone.t.coupons.length], [404, 'COUPON_NOT_FOUND', 0, 1]);
});

Deno.test('set_active pauses and resumes', async () => {
  const t = tables();
  const off = await call({ action: 'set_active', code: 'fresh30', active: false }, t);
  assertEquals([off.status, off.body, t.coupons[0].active], [200, { code: 'FRESH30', active: false }, false]);
  const on = await call({ action: 'set_active', code: 'FRESH30', active: true }, t);
  assertEquals([on.status, t.coupons[0].active], [200, true]);
  const missing = await call({ action: 'set_active', code: 'NOPE', active: true });
  assertEquals([missing.status, missing.body.code], [404, 'COUPON_NOT_FOUND']);
});

Deno.test('there is no delete', async () => {
  const r = await call({ action: 'delete', code: 'FRESH30' });
  assertEquals([r.status, r.body.message, r.t.coupons.length], [400, 'Unknown coupon action.', 1]);
});
