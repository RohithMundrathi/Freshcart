import { assertEquals } from 'jsr:@std/assert@1';
import { fakeDb, fakeFetch, testDeps } from '../_shared/testing.ts';
import { handler, PHONE_CHANGE_REFUSED } from './handler.ts';

const SECRET = 'v1,whsec_' + btoa('hook-secret-bytes');
Deno.env.set('SEND_SMS_HOOK_SECRET', SECRET);
Deno.env.set('WHATSAPP_ACCESS_TOKEN', 'tok');
Deno.env.set('WHATSAPP_PHONE_NUMBER_ID', '123');
Deno.env.set('WHATSAPP_TEMPLATE_NAME', 'freshkart_login_code');

const body = JSON.stringify({ user: { phone: '+919999900001' }, sms: { otp: '123456' } });
const now = new Date();
const stamp = String(Math.floor(now.getTime() / 1000));

async function call(raw = body, signed = true) {
  const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(SECRET.replace('v1,whsec_', '')), (c) => c.charCodeAt(0)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = 'v1,' + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`m1.${stamp}.${raw}`)))));
  const headers: Record<string, string> = signed ? { 'webhook-id': 'm1', 'webhook-timestamp': stamp, 'webhook-signature': sig } : {};
  return new Request('http://x', { method: 'POST', headers, body: raw });
}

Deno.test('an unsigned call is refused and nothing is sent', async () => {
  const { fetch, requests } = fakeFetch({});
  const res = await handler(await call(body, false), { ...testDeps(fakeDb().db), fetch, now: () => now });
  assertEquals([res.status, requests.length], [401, 0]);
});

Deno.test('a signed call sends the template and answers {}', async () => {
  const { fetch, requests } = fakeFetch({ messages: [{ id: 'wamid.1' }] });
  const res = await handler(await call(), { ...testDeps(fakeDb().db), fetch, now: () => now });
  assertEquals([res.status, await res.json(), requests.length], [200, {}, 1]);
});

Deno.test('a Meta failure comes back in the shape Auth shows to the user', async () => {
  const { fetch } = fakeFetch({ error: { code: 131026, message: 'x' } }, 400);
  const res = await handler(await call(), { ...testDeps(fakeDb().db), fetch, now: () => now });
  assertEquals(res.status, 502);
  assertEquals((await res.json()).error.message, 'That number is not on WhatsApp.');
});

Deno.test('a phone-change code is never sent, to either number', async () => {
  for (const payload of [
    { user: { phone: '+919999900001', new_phone: '+919999900002' }, sms: { otp: '123456', sms_type: 'phone_change' } },
    { user: { phone: '+919999900001', new_phone: '+919999900002' }, sms: { otp: '123456' } },
    { user: { phone: '+919999900001', phone_change: '+919999900002' }, sms: { otp: '123456' } },
  ]) {
    const { fetch, requests } = fakeFetch({ messages: [{ id: 'wamid.1' }] });
    const res = await handler(await call(JSON.stringify(payload)), { ...testDeps(fakeDb().db), fetch, now: () => now });
    assertEquals([res.status, requests.length], [400, 0]);
    assertEquals((await res.json()).error.message, PHONE_CHANGE_REFUSED);
  }
});

Deno.test('a sign-in code still goes to the account’s number', async () => {
  const { fetch, requests } = fakeFetch({ messages: [{ id: 'wamid.1' }] });
  const raw = JSON.stringify({ user: { phone: '+919999900001', new_phone: '' }, sms: { otp: '123456', sms_type: 'sms' } });
  const res = await handler(await call(raw), { ...testDeps(fakeDb().db), fetch, now: () => now });
  assertEquals([res.status, requests.length], [200, 1]);
  assertEquals(JSON.stringify(requests[0]).includes('919999900001'), true);
});
