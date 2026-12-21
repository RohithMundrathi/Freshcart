import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const FEES = { delivery_fee_paise: 2500, free_above_paise: 29900, handling_fee_paise: 500, rain_fee_paise: 2000 };
const settings = () => ({ app_settings: [{ id: true, ...FEES, signup_credit_paise: 0 }] });

Deno.test('update-fees is closed to customers and riders', async () => {
  for (const role of ['user', 'rider'] as const) {
    const f = fakeDb(settings());
    const res = await handler(post({ ...FEES, delivery_fee_paise: 0 }), testDeps(f.db, { role }));
    assertEquals([res.status, (await res.json()).code, f.calls.length], [403, 'FORBIDDEN', 0]);
  }
});

Deno.test('admin sets all four fees in one write', async () => {
  const f = fakeDb(settings());
  const next = { delivery_fee_paise: 3000, free_above_paise: 49900, handling_fee_paise: 0, rain_fee_paise: 2500 };
  const res = await handler(post(next), testDeps(f.db, { role: 'admin' }));
  assertEquals(res.status, 200);
  assertEquals(f.calls.find((c) => c.op === 'upsert')?.payload, { id: true, ...next });
});

Deno.test('0 and each upper limit are allowed', async () => {
  for (const body of [
    { delivery_fee_paise: 0, free_above_paise: 0, handling_fee_paise: 0, rain_fee_paise: 0 },
    { delivery_fee_paise: 20_000, free_above_paise: 500_000, handling_fee_paise: 10_000, rain_fee_paise: 10_000 },
  ]) {
    const res = await handler(post(body), testDeps(fakeDb(settings()).db, { role: 'admin' }));
    assertEquals(res.status, 200);
  }
});

Deno.test('missing, negative, too large or fractional fees are refused and nothing is written', async () => {
  for (const bad of [{ delivery_fee_paise: -1 }, { handling_fee_paise: 10_001 }, { free_above_paise: 500_001 }, { rain_fee_paise: 12.5 }, { delivery_fee_paise: '2500' }, { handling_fee_paise: undefined }]) {
    const f = fakeDb(settings());
    const res = await handler(post({ ...FEES, ...bad }), testDeps(f.db, { role: 'admin' }));
    assertEquals([res.status, (await res.json()).code, f.calls.length], [400, 'VALIDATION', 0]);
  }
});
