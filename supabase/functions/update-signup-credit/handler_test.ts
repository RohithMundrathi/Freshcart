import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const settings = () => ({ app_settings: [{ id: true, delivery_fee_paise: 2500, signup_credit_paise: 0 }] });

Deno.test('update-signup-credit is closed to customers and riders', async () => {
  for (const role of ['user', 'rider'] as const) {
    const t = settings();
    const res = await handler(post({ signup_credit_paise: 5000 }), testDeps(fakeDb(t).db, { role }));
    assertEquals([res.status, (await res.json()).code, t.app_settings[0].signup_credit_paise], [403, 'FORBIDDEN', 0]);
  }
});

Deno.test('admin sets the signup credit', async () => {
  const f = fakeDb(settings());
  const res = await handler(post({ signup_credit_paise: 5000 }), testDeps(f.db, { role: 'admin' }));
  assertEquals([res.status, await res.json()], [200, { signup_credit_paise: 5000 }]);
  const write = f.calls.find((c) => c.op === 'upsert');
  assertEquals(write?.payload, { id: true, signup_credit_paise: 5000 });
});

Deno.test('0 and ₹1,000 are allowed', async () => {
  for (const v of [0, 100_000]) {
    const res = await handler(post({ signup_credit_paise: v }), testDeps(fakeDb(settings()).db, { role: 'admin' }));
    assertEquals(res.status, 200);
  }
});

Deno.test('out of range or fractional amounts are refused', async () => {
  for (const v of [-100, 100_100, 50.5, '5000', null]) {
    const f = fakeDb(settings());
    const res = await handler(post({ signup_credit_paise: v }), testDeps(f.db, { role: 'admin' }));
    assertEquals([res.status, (await res.json()).code], [400, 'VALIDATION']);
    assertEquals(f.calls.length, 0);
  }
});
