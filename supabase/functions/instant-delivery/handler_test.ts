import { assertEquals } from 'jsr:@std/assert@1';
import { baseTables, fakeDb, post, testDeps } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const body = { enabled: true, min_minutes: 5, max_minutes: 10 };
const tables = () => { const t = baseTables(); t.service_status[0].id = true; return t; };

Deno.test('instant-delivery needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('instant-delivery is admin only', async () => {
  for (const role of ['user', 'rider'] as const) {
    const res = await handler(post(body), testDeps(fakeDb(tables()).db, { role }));
    assertEquals([res.status, (await res.json()).code], [403, 'FORBIDDEN']);
  }
});

Deno.test('instant-delivery saves the switch and the window', async () => {
  const t = tables();
  const res = await handler(post({ enabled: true, min_minutes: 8, max_minutes: 15 }), testDeps(fakeDb(t).db, { role: 'admin' }));
  assertEquals(await res.json(), { enabled: true, min_minutes: 8, max_minutes: 15 });
  assertEquals([t.service_status[0].instant_enabled, t.service_status[0].instant_min_minutes, t.service_status[0].instant_max_minutes], [true, 8, 15]);
});

Deno.test('instant-delivery validates 1 ≤ min ≤ max ≤ 120', async () => {
  const bad = async (o: object) => {
    const t = tables();
    const res = await handler(post({ ...body, ...o }), testDeps(fakeDb(t).db, { role: 'admin' }));
    return [res.status, (await res.json()).message, t.service_status[0].instant_enabled];
  };
  assertEquals(await bad({ min_minutes: 0 }), [400, 'Use at least 1 minute.', undefined]);
  assertEquals(await bad({ max_minutes: 121 }), [400, 'Use 120 minutes or less.', undefined]);
  assertEquals(await bad({ min_minutes: 12, max_minutes: 10 }), [400, 'The minimum can’t be above the maximum.', undefined]);
  assertEquals(await bad({ min_minutes: 2.5 }), [400, 'Enter the minimum minutes as a whole number.', undefined]);
  assertEquals(await bad({ enabled: 'yes' }), [400, 'Say whether instant delivery is on.', undefined]);
});
