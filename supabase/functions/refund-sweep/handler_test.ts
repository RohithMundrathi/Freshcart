import { assertEquals } from 'jsr:@std/assert@1';
import { RETRY_MS } from '../_shared/razorpay.ts';
import { fakeDb, testDeps } from '../_shared/testing.ts';
import { handler, PACE_MS } from './handler.ts';

Deno.env.set('INTERNAL_WEBHOOK_SECRET', 'internal-secret');
Deno.env.set('RAZORPAY_KEY_ID', 'rzp_test_key');
Deno.env.set('RAZORPAY_KEY_SECRET', 'secret');
RETRY_MS.splice(0, RETRY_MS.length, 0, 0);
PACE_MS.value = 0; PACE_MS.afterLimit = 0;

const NOW = new Date('2026-12-21T11:00:00Z');
const call = () => new Request('http://x', { method: 'POST', headers: { 'x-internal-secret': 'internal-secret' }, body: '{}' });
const stuck = (o = {}) => ({
  id: 'o1', public_id: 'FK-20521', payment_status: 'refund_pending', razorpay_payment_id: 'pay_1', razorpay_refund_id: null,
  total_paise: 9000, wallet_paise: 0, status_history: [{ status: 'placed', at: '2026-12-21T10:29:00Z' }, { status: 'cancelled', at: '2026-12-21T10:30:04Z' }], ...o,
});
/** Answers Razorpay calls in order: GET /refunds, then POST /refund, ... */
const razorpay = (...answers: [number, unknown][]) => {
  const requests: { url: string; method: string; body?: string }[] = [];
  const fetch = ((url: string, init?: RequestInit) => {
    requests.push({ url: String(url), method: init?.method ?? 'GET', body: init?.body as string | undefined });
    const [status, body] = answers.shift() ?? [500, {}];
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  }) as typeof globalThis.fetch;
  return { fetch, requests };
};
const run = async (orders: Record<string, unknown>[], rp: ReturnType<typeof razorpay>) => {
  const t = { orders, order_item_refunds: [] };
  const out = await (await handler(call(), testDeps(fakeDb(t).db, { fetch: rp.fetch, now: NOW }))).json();
  return { out, t };
};

Deno.test('refund-sweep rejects calls without the shared secret', async () => {
  const res = await handler(new Request('http://x', { method: 'POST', body: '{}' }), testDeps(fakeDb({ orders: [stuck()] }).db));
  assertEquals(res.status, 401);
});

Deno.test('a stuck refund is started (after a 429) and its id stored', async () => {
  const rp = razorpay([200, { items: [] }], [429, {}], [200, { id: 'rfnd_new' }]);
  const { out, t } = await run([stuck()], rp);
  assertEquals(out, { checked: 1, started: 1, found: 0, failed: 0, parked: 0 });
  assertEquals(t.orders[0].razorpay_refund_id, 'rfnd_new');
  assertEquals(rp.requests.map((r) => r.method), ['GET', 'POST', 'POST']);
  assertEquals(JSON.parse(rp.requests[2].body!), { amount: 9000, speed: 'normal', notes: { order: 'FK-20521', reason: 'refund_retry' }, receipt: 'o:o1' });
});

Deno.test('a refund that already exists at Razorpay is stored, not made twice', async () => {
  const rp = razorpay([200, { items: [{ id: 'rfnd_old', status: 'processed', amount: 9000 }] }]);
  const { out, t } = await run([stuck()], rp);
  assertEquals([out.found, out.started, t.orders[0].razorpay_refund_id, rp.requests.length], [1, 0, 'rfnd_old', 1]);
});

Deno.test('orders with a refund id, without an online payment, or cancelled just now are skipped', async () => {
  const rp = razorpay();
  const { out } = await run([
    stuck({ id: 'a', razorpay_refund_id: 'rfnd_1' }),
    stuck({ id: 'b', razorpay_payment_id: null }),
    stuck({ id: 'c', status_history: [{ status: 'cancelled', at: '2026-12-21T10:58:00Z' }] }),
  ], rp);
  assertEquals([out.checked, rp.requests.length], [0, 0]);
});

Deno.test('only the part paid online is refunded', async () => {
  const rp = razorpay([200, { items: [] }], [200, { id: 'rfnd_2' }]);
  await run([stuck({ wallet_paise: 4000 })], rp);
  assertEquals(JSON.parse(rp.requests[1].body!).amount, 5000);
});

Deno.test('a refund Razorpay refuses (4xx) is parked with its reason and never retried', async () => {
  const rp = razorpay([200, { items: [] }], [400, { error: { description: 'Payment does not belong to the merchant' } }]);
  const { out, t } = await run([stuck()], rp);
  assertEquals([out.parked, out.failed, rp.requests.length, t.orders[0].razorpay_refund_id], [1, 0, 2, null]);
  assertEquals(t.orders[0].refund_error, 'Razorpay refused the refund: Payment does not belong to the merchant Refund it from the Razorpay dashboard.');
  // The next run skips it: no Razorpay call at all.
  const again = razorpay();
  const out2 = await (await handler(call(), testDeps(fakeDb(t).db, { fetch: again.fetch, now: NOW }))).json();
  assertEquals([out2.checked, again.requests.length], [0, 0]);
});

Deno.test('an order Razorpay keeps rate-limiting is skipped, and the next order is still refunded', async () => {
  // pay_1: listing refunds is rate limited (not retried). pay_2: list, then refund.
  const rp = razorpay([429, {}], [200, { items: [] }], [200, { id: 'rfnd_2' }]);
  const { out, t } = await run([stuck(), stuck({ id: 'o2', public_id: 'FK-20522', razorpay_payment_id: 'pay_2' })], rp);
  assertEquals([out.failed, out.started, t.orders[0].razorpay_refund_id, t.orders[1].razorpay_refund_id], [1, 1, null, 'rfnd_2']);
});
