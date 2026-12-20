import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import { fakeDb, ORDER_ID, post, testDeps, USER_ID } from '../_shared/testing.ts';
import { handler, makeHandler } from './handler.ts';

const order = { id: ORDER_ID, user_id: USER_ID, public_id: 'FK-20482', status: 'out_for_delivery' };
const tables = () => ({ orders: [{ ...order }], support_threads: [], support_messages: [] });

Deno.test('support-chat needs a token', async () => {
  assertEquals((await handler(new Request('http://x', { method: 'POST', body: '{}' }))).status, 401);
});

Deno.test('support-chat rejects an empty or oversized message', async () => {
  const run = (message: string) => handler(post({ message }), testDeps(fakeDb(tables()).db));
  assertEquals((await (await run('   ')).json()).message, 'Type a message to send.');
  assertEquals((await run('x'.repeat(1001))).status, 400);
});

Deno.test('support-chat stores the message and an auto-reply in a new thread', async () => {
  const t = tables();
  const res = await handler(post({ message: 'Where is my order?' }), testDeps(fakeDb(t).db));
  const out = await res.json();
  assertEquals(res.status, 200);
  assertEquals(out.messages.map((m: { sender: string }) => m.sender), ['user', 'agent']);
  assertEquals(out.messages[1].body, 'Your order FK-20482 is out for delivery. You can follow it live from the order screen.');
  assertEquals(t.support_threads.length, 1);
  assertEquals(t.support_messages.length, 2);
});

Deno.test('support-chat links a thread to an order and continues an existing thread', async () => {
  const t = tables();
  const { db } = fakeDb(t);
  const first = await (await handler(post({ message: 'I want a refund', order_id: ORDER_ID }), testDeps(db))).json();
  assertEquals((t.support_threads[0] as { order_id: string }).order_id, ORDER_ID);
  assertStringIncludes(first.messages[1].body, 'FK-20482');
  const next = await (await handler(post({ message: 'thanks', thread_id: first.thread_id }), testDeps(db))).json();
  assertEquals(next.thread_id, first.thread_id);
  assertEquals(t.support_threads.length, 1);
  assertEquals(t.support_messages.length, 4);
});

Deno.test('support-chat will not use someone else\'s order or thread', async () => {
  const t = tables();
  t.orders[0].user_id = 'someone-else';
  assertEquals((await handler(post({ message: 'hi', order_id: ORDER_ID }), testDeps(fakeDb(t).db))).status, 404);
  const { db } = fakeDb({ ...tables(), support_threads: [{ id: '55555555-5555-4555-8555-555555555555', user_id: 'someone-else', order_id: null }] });
  assertEquals((await handler(post({ message: 'hi', thread_id: '55555555-5555-4555-8555-555555555555' }), testDeps(db))).status, 404);
});

Deno.test('support-chat is LLM-ready: the reply provider is swappable', async () => {
  const h = makeHandler({ reply: ({ message }) => Promise.resolve(`LLM says: ${message.toUpperCase()}`) });
  const out = await (await h(post({ message: 'hello' }), testDeps(fakeDb(tables()).db))).json();
  assertEquals(out.messages[1].body, 'LLM says: HELLO');
});

Deno.test('support-chat falls back to a generic reply if the provider fails', async () => {
  const h = makeHandler({ reply: () => Promise.reject(new Error('model down')) });
  const out = await (await h(post({ message: 'hello' }), testDeps(fakeDb(tables()).db))).json();
  assertStringIncludes(out.messages[1].body, 'specialist');
});
