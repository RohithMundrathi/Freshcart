import { assertEquals, assertRejects } from 'jsr:@std/assert@1';
import { refundPayment, RETRY_MS } from './razorpay.ts';

RETRY_MS.splice(0, RETRY_MS.length, 0, 0);
const seq = (...answers: [number, unknown][]) => {
  const calls: string[] = [];
  const fetch = ((url: string, init?: RequestInit) => {
    calls.push(`${init?.method} ${url.replace('https://api.razorpay.com/v1', '')}`);
    const [status, body] = answers.shift() ?? [500, {}];
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  }) as typeof globalThis.fetch;
  return { fetch, calls };
};

Deno.test('refundPayment retries a 429 and returns the refund id', async () => {
  const { fetch, calls } = seq([429, {}], [200, { id: 'rfnd_1' }]);
  assertEquals((await refundPayment(fetch, 'pay_1', 100, {}, 'o:1')).id, 'rfnd_1');
  assertEquals(calls, ['POST /payments/pay_1/refund', 'POST /payments/pay_1/refund']);
});

Deno.test('refundPayment does not retry a 400', async () => {
  const { fetch, calls } = seq([400, {}], [200, { id: 'rfnd_1' }]);
  await assertRejects(() => refundPayment(fetch, 'pay_1', 100));
  assertEquals(calls.length, 1);
});

Deno.test('refundPayment gives up after 3 tries', async () => {
  const { fetch, calls } = seq([429, {}], [429, {}], [429, {}], [200, { id: 'x' }]);
  await assertRejects(() => refundPayment(fetch, 'pay_1', 100));
  assertEquals(calls.length, 3);
});

Deno.test('after a 5xx, a refund that went through anyway is found by its receipt, not made twice', async () => {
  const { fetch, calls } = seq([502, {}], [200, { items: [{ id: 'rfnd_9', receipt: 'o:1', status: 'pending', amount: 100 }] }]);
  assertEquals((await refundPayment(fetch, 'pay_1', 100, {}, 'o:1')).id, 'rfnd_9');
  assertEquals(calls, ['POST /payments/pay_1/refund', 'GET /payments/pay_1/refunds']);
});
