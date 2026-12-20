import { assert, assertEquals, assertRejects } from 'jsr:@std/assert@1';
import { sendAuthTemplate, verifyStandardWebhook, type WhatsAppConfig } from './whatsapp.ts';
import { fakeFetch } from './testing.ts';

const SECRET = 'v1,whsec_' + btoa('super-secret-key-bytes');
const NOW = new Date('2026-12-20T10:00:00Z');
const ts = String(Math.floor(NOW.getTime() / 1000));

/** Signs the way Supabase does, so the test fails if our verifier and the scheme ever drift apart. */
async function sign(id: string, stamp: string, body: string, secret = SECRET) {
  const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(secret.replace('v1,whsec_', '')), (c) => c.charCodeAt(0)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return 'v1,' + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${stamp}.${body}`)))));
}
const hdrs = (id: string, stamp: string, sig: string) => new Headers({ 'webhook-id': id, 'webhook-timestamp': stamp, 'webhook-signature': sig });

Deno.test('a correctly signed hook call is accepted', async () => {
  assert(await verifyStandardWebhook('{"a":1}', hdrs('m1', ts, await sign('m1', ts, '{"a":1}')), SECRET, NOW));
});

Deno.test('hook calls are rejected when tampered, stale, unsigned or the secret is unset', async () => {
  const sig = await sign('m1', ts, '{"a":1}');
  assert(!(await verifyStandardWebhook('{"a":2}', hdrs('m1', ts, sig), SECRET, NOW)));
  assert(!(await verifyStandardWebhook('{"a":1}', hdrs('m1', String(Number(ts) - 301), await sign('m1', String(Number(ts) - 301), '{"a":1}')), SECRET, NOW)));
  assert(!(await verifyStandardWebhook('{"a":1}', new Headers(), SECRET, NOW)));
  assert(!(await verifyStandardWebhook('{"a":1}', hdrs('m1', ts, sig), '', NOW)));
  assert(!(await verifyStandardWebhook('{"a":1}', hdrs('m1', ts, 'v1,AAAA'), SECRET, NOW)));
});

Deno.test('a rotated secret still passes when one of several signatures matches', async () => {
  const good = await sign('m1', ts, 'x');
  assert(await verifyStandardWebhook('x', hdrs('m1', ts, `v1,AAAA ${good}`), SECRET, NOW));
});

const cfg: WhatsAppConfig = { token: 'tok', phoneNumberId: '123', template: 'freshkart_login_code', language: 'en_US', version: 'v27.0' };

Deno.test('the template message carries the code in the body and in the button, to a digits-only number', async () => {
  const { fetch, requests } = fakeFetch({ messages: [{ id: 'wamid.1' }] });
  await sendAuthTemplate(fetch, cfg, '+919999900001', '123456');
  const call = requests[0];
  assertEquals(call.url, 'https://graph.facebook.com/v27.0/123/messages');
  const body = JSON.parse(call.init!.body as string);
  assertEquals(body.to, '919999900001');
  assertEquals(body.template.components[0].parameters[0].text, '123456');
  assertEquals(body.template.components[1], { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: '123456' }] });
});

Deno.test('Meta rejections become a short message and never echo the code', async () => {
  const { fetch } = fakeFetch({ error: { code: 131026, message: 'Message undeliverable' } }, 400);
  const e = await assertRejects(() => sendAuthTemplate(fetch, cfg, '+919999900001', '123456'));
  assertEquals((e as Error).message, 'That number is not on WhatsApp.');
  await assertRejects(() => sendAuthTemplate(fetch, { ...cfg, token: '' }, '+91999', '123456'), Error, 'not set up');
});
