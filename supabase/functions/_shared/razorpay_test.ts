import { assert, assertEquals, assertRejects } from 'jsr:@std/assert@1';
import { createRazorpayOrder, hmacHex, refundPayment, safeEqual, verifyCheckoutSignature, verifyWebhookSignature } from './razorpay.ts';
import { fakeFetch } from './testing.ts';

Deno.env.set('RAZORPAY_KEY_ID', 'rzp_test_key');
Deno.env.set('RAZORPAY_KEY_SECRET', 'key_secret');
Deno.env.set('RAZORPAY_WEBHOOK_SECRET', 'hook_secret');

Deno.test('hmacHex matches the published HMAC-SHA256 test vector', async () => {
  assertEquals(await hmacHex('key', 'The quick brown fox jumps over the lazy dog'), 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
});

Deno.test('safeEqual', () => {
  assert(safeEqual('abc', 'abc'));
  assert(!safeEqual('abc', 'abd'));
  assert(!safeEqual('abc', 'abcd'));
});

Deno.test('checkout signature is order_id|payment_id signed with the key secret', async () => {
  const sig = await hmacHex('key_secret', 'order_1|pay_1');
  assert(await verifyCheckoutSignature('order_1', 'pay_1', sig));
  assert(!(await verifyCheckoutSignature('order_1', 'pay_2', sig)));
});

Deno.test('webhook signature is the raw body signed with the webhook secret', async () => {
  const body = '{"event":"payment.captured"}';
  assert(await verifyWebhookSignature(body, await hmacHex('hook_secret', body)));
  assert(!(await verifyWebhookSignature(body + ' ', await hmacHex('hook_secret', body))));
  assert(!(await verifyWebhookSignature(body, '')));
});

Deno.test('createRazorpayOrder posts the amount in paise with basic auth', async () => {
  const { fetch, requests } = fakeFetch({ id: 'order_9' });
  assertEquals((await createRazorpayOrder(fetch, 11000, 'FK-1')).id, 'order_9');
  assertEquals(requests[0].url, 'https://api.razorpay.com/v1/orders');
  assertEquals(JSON.parse(String(requests[0].init?.body)), { amount: 11000, currency: 'INR', receipt: 'FK-1', notes: {} });
  assertEquals((requests[0].init?.headers as Record<string, string>).Authorization, `Basic ${btoa('rzp_test_key:key_secret')}`);
});

Deno.test('provider failures become a friendly 502', async () => {
  const { fetch } = fakeFetch({ error: 'x' }, 500);
  const e = await assertRejects(() => refundPayment(fetch, 'pay_1', 100)) as { status: number; code: string };
  assertEquals([e.status, e.code], [502, 'PAYMENT_PROVIDER']);
});
