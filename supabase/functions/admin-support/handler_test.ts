import { assertEquals, assertObjectMatch } from 'jsr:@std/assert@1';
import { fakeDb, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

const T = '44444444-4444-4444-8444-444444444444';
const CUSTOMER = '55555555-5555-4555-8555-555555555555';
// deno-lint-ignore no-explicit-any
const tables = (status = 'waiting'): Record<string, any[]> => ({
  support_threads: [{ id: T, user_id: CUSTOMER, status, assigned_to: null, unread_by_staff: 3 }], support_messages: [], notifications: [],
});
const call = async (body: unknown, t = tables(), role: 'admin' | 'user' | 'rider' = 'admin') => {
  const f = fakeDb(t);
  const res = await handler(post(body), testDeps(f.db, { role }));
  return { status: res.status, out: await res.json(), t, writes: f.calls.filter((c) => c.op !== 'select') };
};

Deno.test('admin-support is closed to customers and riders', async () => {
  for (const role of ['user', 'rider'] as const) {
    const r = await call({ action: 'reply', thread_id: T, body: 'hi' }, tables(), role);
    assertEquals([r.status, r.out.code, r.writes.length], [403, 'FORBIDDEN', 0]);
  }
});

Deno.test('reply saves a staff message, takes the thread and notifies the customer', async () => {
  const r = await call({ action: 'reply', thread_id: T, body: '  Your refund is on its way.  ' });
  assertEquals(r.status, 200);
  assertObjectMatch(r.t.support_messages[0], { thread_id: T, user_id: CUSTOMER, sender: 'agent', author_id: USER_ID, body: 'Your refund is on its way.' });
  assertObjectMatch(r.t.support_threads[0], { status: 'open', assigned_to: USER_ID, unread_by_staff: 0 });
  assertObjectMatch(r.t.notifications[0], { user_id: CUSTOMER, kind: 'support', deep_link: '/support', body: 'Your refund is on its way.' });
});

Deno.test('close, assign, and no replies on a closed or unknown thread', async () => {
  const t = tables();
  assertEquals((await call({ action: 'assign', thread_id: T }, t)).t.support_threads[0].assigned_to, USER_ID);
  assertEquals((await call({ action: 'close', thread_id: T }, t)).t.support_threads[0].status, 'closed');
  const again = await call({ action: 'reply', thread_id: T, body: 'hi' }, t);
  assertEquals([again.status, again.out.code, again.writes.length], [409, 'THREAD_CLOSED', 0]);
  assertEquals((await call({ action: 'close', thread_id: '66666666-6666-4666-8666-666666666666' })).status, 404);
  assertEquals((await call({ action: 'reply', thread_id: T, body: ' ' })).out.message, 'Type a reply.');
});
