import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, fakeFetch, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler } from './handler.ts';

Deno.env.set('INTERNAL_WEBHOOK_SECRET', 'internal-secret');
Deno.env.set('EXPO_ACCESS_TOKEN', 'expo-token');

const hook = (kind = 'order', secret = 'internal-secret') =>
  new Request('http://x', {
    method: 'POST', headers: { 'x-internal-secret': secret },
    body: JSON.stringify({ type: 'INSERT', table: 'notifications', record: { id: 'n1', user_id: USER_ID, kind, title: 'Out for delivery', body: 'FK-1 is on its way', deep_link: '/tracking/FK-1', data: { order_id: 'o1' } } }),
  });
const profile = (o = {}) => ({ user_id: USER_ID, push_token: 'ExponentPushToken[abc]', notif_prefs: { orders: true, offers: true, arrivals: false }, ...o });

Deno.test('send-push rejects calls without the shared secret', async () => {
  const { db } = fakeDb({ profiles: [profile()] });
  assertEquals((await handler(hook('order', 'wrong'), testDeps(db))).status, 401);
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }), testDeps(db))).status, 401);
});

Deno.test('send-push sends an Expo push with the notification and its data', async () => {
  const { fetch, requests } = fakeFetch({ data: { status: 'ok', id: 'tk1' } });
  const res = await handler(hook(), testDeps(fakeDb({ profiles: [profile()] }).db, { fetch }));
  assertEquals((await res.json()).sent, true);
  assertEquals(requests[0].url, 'https://exp.host/--/api/v2/push/send');
  assertEquals((requests[0].init?.headers as Record<string, string>).Authorization, 'Bearer expo-token');
  const sent = JSON.parse(String(requests[0].init?.body));
  assertEquals([sent.to, sent.title, sent.data.order_id, sent.data.kind, sent.data.deep_link], ['ExponentPushToken[abc]', 'Out for delivery', 'o1', 'order', '/tracking/FK-1']);
});

Deno.test('send-push respects notif_prefs per kind', async () => {
  const { fetch, requests } = fakeFetch({ data: { status: 'ok' } });
  const db = fakeDb({ profiles: [profile({ notif_prefs: { orders: false, offers: true, arrivals: false } })] }).db;
  assertEquals((await (await handler(hook('order'), testDeps(db, { fetch }))).json()).skipped, 'muted');
  assertEquals((await (await handler(hook('delivery'), testDeps(db, { fetch }))).json()).skipped, 'muted');
  assertEquals((await (await handler(hook('offer'), testDeps(db, { fetch }))).json()).sent, true);
  assertEquals(requests.length, 1);
});

Deno.test('send-push does nothing when there is no token', async () => {
  const { fetch, requests } = fakeFetch();
  const res = await handler(hook(), testDeps(fakeDb({ profiles: [profile({ push_token: null })] }).db, { fetch }));
  assertEquals((await res.json()).skipped, 'no_token');
  assertEquals(requests.length, 0);
});

Deno.test('send-push removes a token Expo says is not registered', async () => {
  const { fetch } = fakeFetch({ data: { status: 'error', details: { error: 'DeviceNotRegistered' } } });
  const t = { profiles: [profile()] };
  const res = await handler(hook(), testDeps(fakeDb(t).db, { fetch }));
  assertEquals((await res.json()).skipped, 'device_not_registered');
  assertEquals(t.profiles[0].push_token, null);
});

Deno.test('send-push removes a token that is not an Expo token', async () => {
  const t = { profiles: [profile({ push_token: 'garbage' })] };
  const { fetch, requests } = fakeFetch();
  assertEquals((await (await handler(hook(), testDeps(fakeDb(t).db, { fetch }))).json()).skipped, 'invalid_token');
  assertEquals([t.profiles[0].push_token, requests.length], [null, 0]);
});

Deno.test('send-push validates the payload', async () => {
  const req = new Request('http://x', { method: 'POST', headers: { 'x-internal-secret': 'internal-secret' }, body: JSON.stringify({ type: 'DELETE' }) });
  assertEquals((await handler(req, testDeps(fakeDb().db))).status, 400);
});
