import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import { fakeDb, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { classify } from '../_shared/support.ts';
import { handler, RATE_LIMIT } from './handler.ts';

const NOW = new Date('2026-12-14T05:30:00Z');
const OTHER = '33333333-3333-4333-8333-333333333333';
const order = (o: Record<string, unknown> = {}) => ({
  id: ORDER_ID, user_id: USER_ID, public_id: 'FK-20521', status: 'cancelled', payment_status: 'refunded', payment_method: 'netbanking',
  total_paise: 9000, wallet_paise: 0, slot_label: 'Instant · 5–10 min', promised_by: null, placed_at: '2026-12-13T10:27:31Z', rider_id: null, ...o,
});
// deno-lint-ignore no-explicit-any
const tables = (extra: Record<string, any[]> = {}): Record<string, any[]> => ({
  orders: [order()], riders: [{ id: 'r1', name: 'Suresh Kumar' }], support_threads: [], support_messages: [],
  wallet_transactions: [{ user_id: USER_ID, amount_paise: 5500 }, { user_id: OTHER, amount_paise: 9900 }], coupons_public: [], ...extra,
});
const send = async (body: Record<string, unknown>, t = tables(), userId = USER_ID) => {
  const res = await handler(post(body), testDeps(fakeDb(t).db, { now: NOW, userId }));
  return { status: res.status, out: await res.json(), t };
};
const botSays = async (message: string, t = tables(), extra: Record<string, unknown> = {}) => {
  const r = await send({ message, ...extra }, t);
  assertEquals(r.status, 200, JSON.stringify(r.out));
  return r.out.messages[1] as { sender: string; body: string; actions: { kind: string; order?: string }[] | null };
};

Deno.test('classify maps the common questions', () => {
  assertEquals(['Where is my order?', 'refund please', 'cancel it', 'wallet balance', 'any coupon?', 'Talk to a person', 'two items missing', 'hello', 'Hi!', 'thanks', 'hi, where is my order', 'qwerty'].map(classify),
    ['where', 'refund', 'cancel', 'wallet', 'coupon', 'human', 'issue', 'greeting', 'greeting', 'thanks', 'where', 'unknown']);
});

Deno.test('classify: problems with what arrived, delivery-time questions and asking for a fast reply', () => {
  const issues = ['I received damaged products', 'two items missing', 'the tomatoes smell foul', 'the spinach is faded', 'onions are rotten',
    'didn’t get the milk', 'got the wrong item', 'packet was leaking', 'bananas have mould', 'bad quality vegetables'];
  assertEquals(issues.map(classify), issues.map(() => 'issue'));
  const when = ['when will my order arrive', 'how long will delivery take', 'my order is late', 'delivery is delayed', 'when will it reach'];
  assertEquals(when.map(classify), when.map(() => 'where'));
  const urgent = ['please reply fast', 'urgent!!', 'need a quick response', 'still waiting for a reply', 'respond asap'];
  assertEquals(urgent.map(classify), urgent.map(() => 'urgent'));
  // A delivery question asked impatiently is still answered as a delivery question; a problem still goes to a person.
  assertEquals(['when will it come, reply fast', 'items missing, respond fast'].map(classify), ['where', 'issue']);
});

Deno.test('needs a token and a message', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
  assertEquals((await send({ message: '   ' })).out.message, 'Type a message to send.');
  assertEquals((await send({ message: 'x'.repeat(1001) })).status, 400);
});

Deno.test('stores the message and a bot reply in one new thread; later messages reuse it', async () => {
  const t = tables();
  const first = await send({ message: 'wallet balance' }, t);
  assertEquals(first.out.messages.map((m: { sender: string }) => m.sender), ['user', 'bot']);
  await send({ message: 'wallet balance' }, t);
  assertEquals([t.support_threads.length, t.support_messages.length, t.support_threads[0].unread_by_staff], [1, 4, 2]);
});

Deno.test('where is my order: honest when nothing is on the way, with the last order', async () => {
  const m = await botSays('Where is my order?');
  assertEquals(m.body, 'You have no order on the way right now. Your last order, FK-20521 from 13 Dec, was cancelled.');
  assertEquals(m.actions, [{ kind: 'track', order: 'FK-20521' }]);
  assertEquals((await botSays('Where is my order?', tables({ orders: [] }))).body, 'You don’t have any orders yet.');
});

Deno.test('where is my order: live status, rider first name and promised time', async () => {
  const t = tables({ orders: [order({ public_id: 'FK-20530', status: 'out_for_delivery', rider_id: 'r1', promised_by: '2026-12-14T06:00:00Z', placed_at: '2026-12-14T05:00:00Z' })] });
  const m = await botSays('where is it', t);
  assertStringIncludes(m.body, 'Your order FK-20530 is out for delivery. Suresh is bringing it. It should arrive by 11:30');
});

Deno.test('refund answers from the referenced order: amount is total minus wallet, to the original method', async () => {
  assertEquals((await botSays('refund?', tables(), { order_id: ORDER_ID })).body, '₹90 for FK-20521 has been refunded to your bank account.');
  const pending = tables({ orders: [order({ payment_status: 'refund_pending', payment_method: 'upi', total_paise: 12000, wallet_paise: 3000 })] });
  assertEquals((await botSays('refund for FK-20521', pending)).body, 'The refund of ₹90 for FK-20521 is in progress, back to your UPI.');
  const none = await botSays('refund', tables({ orders: [order({ payment_status: 'paid', status: 'delivered' })] }));
  assertStringIncludes(none.body, 'I don’t see a refund on FK-20521');
  // A cancelled cash order is still 'cod_due' in the database, but nothing was ever taken.
  const cod = await botSays('refund', tables({ orders: [order({ payment_status: 'cod_due', payment_method: 'cod', wallet_paise: 0 })] }));
  assertEquals(cod.body, 'FK-20521 was cancelled before delivery, so no payment was taken and there’s nothing to refund.');
  const codWallet = await botSays('refund', tables({ orders: [order({ payment_status: 'cod_due', payment_method: 'cod', wallet_paise: 3000 })] }));
  assertStringIncludes(codWallet.body, 'The ₹30 from your wallet went back to it.');
});

Deno.test('cancel: only offered while placed or confirmed, and never cancels from chat', async () => {
  const t = tables({ orders: [order({ status: 'confirmed', payment_status: 'paid' })] });
  const m = await botSays('cancel my order', t);
  assertEquals(m.actions, [{ kind: 'cancel', order: 'FK-20521' }]);
  assertEquals(t.orders[0].status, 'confirmed');
  const packed = await botSays('cancel', tables({ orders: [order({ status: 'packed' })] }));
  assertEquals(packed.actions?.map((a) => a.kind), ['track', 'human']);
  assertEquals((await botSays('cancel')).body, 'You have no order in progress to cancel.');
});

Deno.test('wallet sums only the caller’s ledger', async () => {
  assertEquals((await botSays('what is my wallet balance')).body, 'Your FreshKart wallet balance is ₹55.');
});

Deno.test('a greeting, thanks or something unclear gets an answer and never queues for staff', async () => {
  for (const msg of ['Hi', 'hello?', 'thanks', 'qwerty']) {
    const t = tables();
    const r = await send({ message: msg }, t);
    assertEquals([r.out.status, t.support_threads[0].status], ['open', 'open'], msg);
    const next = await send({ message: 'what is my wallet balance' }, t);
    assertEquals(next.out.messages[1].body, 'Your FreshKart wallet balance is ₹55.', 'the bot keeps answering');
  }
  const unclear = await botSays('qwerty');
  assertEquals(unclear.actions, [{ kind: 'human' }]);
});

Deno.test('damaged, missing, foul or faded items: asks for photos and hands off to a person, then the bot stays quiet', async () => {
  for (const msg of ['an item was missing', 'I received damaged products', 'the tomatoes smell foul', 'the coriander is faded']) {
    const t = tables();
    const r = await send({ message: msg }, t);
    assertEquals([r.out.status, t.support_threads[0].status], ['waiting', 'waiting'], msg);
    assertStringIncludes(r.out.messages[1].body, 'Please send photos of the affected items');
    assertStringIncludes(r.out.messages[1].body, 'Our support team will review them');
    const next = await send({ message: 'where is my order' }, t);
    assertEquals(next.out.messages.length, 1);
  }
  assertStringIncludes((await botSays('items missing', tables(), { order_id: ORDER_ID })).body, 'affected items for FK-20521');
});

Deno.test('asking for a person hands off', async () => {
  const t = tables();
  const r = await send({ message: 'Talk to a person' }, t);
  assertEquals(t.support_threads[0].status, 'waiting');
  assertStringIncludes(r.out.messages[1].body, 'A FreshKart team member will reply here');
});

Deno.test('asking for a fast reply: told the team is busy, even while waiting for staff, and stays in the queue', async () => {
  const fresh = await botSays('please reply fast');
  assertStringIncludes(fresh.body, 'receiving a lot of messages right now');

  const t = tables();
  await send({ message: 'I received damaged products' }, t);
  const r = await send({ message: 'hello?? reply fast' }, t);
  assertEquals(r.out.messages.length, 2);
  assertStringIncludes(r.out.messages[1].body, 'receiving a lot of messages right now');
  assertEquals([r.out.status, t.support_threads[0].status], ['waiting', 'waiting']);
});

Deno.test('rate limit: the 21st message in a minute is refused', async () => {
  const recent = Array.from({ length: RATE_LIMIT }, () => ({ user_id: USER_ID, sender: 'user', created_at: '2026-12-14T05:29:30.000Z' }));
  const r = await send({ message: 'hi' }, tables({ support_messages: recent }));
  assertEquals([r.status, r.out.code], [429, 'RATE_LIMITED']);
  const old = recent.map((m) => ({ ...m, created_at: '2026-12-14T05:28:00.000Z' }));
  assertEquals((await send({ message: 'hi' }, tables({ support_messages: old }))).status, 200);
});

Deno.test('the client cannot choose the sender or reach someone else’s order or thread', async () => {
  const t = tables();
  await send({ message: 'hi', sender: 'agent', thread_id: 'x' }, t);
  assertEquals(t.support_messages.map((m) => m.sender), ['user', 'bot']);

  const theirs = tables({ orders: [order({ user_id: OTHER })] });
  assertEquals((await send({ message: 'refund', order_id: ORDER_ID }, theirs)).status, 404);
  assertEquals((await botSays('refund for FK-20521', theirs)).body, 'You don’t have any orders yet, so there’s nothing to refund.');

  const other = tables({ support_threads: [{ id: 't-other', user_id: OTHER, status: 'open', order_id: null, assigned_to: null, unread_by_staff: 0 }] });
  await send({ message: 'hi' }, other);
  assertEquals(other.support_threads.length, 2);
  assertEquals(other.support_messages.every((m) => m.thread_id !== 't-other'), true);
});
