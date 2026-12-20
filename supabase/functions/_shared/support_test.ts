import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import { KeywordReplyProvider } from './support.ts';

const p = new KeywordReplyProvider();
const order = (status: string) => ({ public_id: 'FK-20481', status });

Deno.test('refund rule', async () => {
  assertStringIncludes(await p.reply({ message: 'I was charged twice', order: null }), 'Which order is this about?');
  assertStringIncludes(await p.reply({ message: 'refund please', order: order('delivered') }), 'FK-20481');
});

Deno.test('delivery rule uses the order status', async () => {
  assertEquals(await p.reply({ message: 'where is my order', order: order('out_for_delivery') }), 'Your order FK-20481 is out for delivery. You can follow it live from the order screen.');
  assertStringIncludes(await p.reply({ message: 'is it late?', order: null }), 'order number');
});

Deno.test('quality and cancel rules', async () => {
  assertStringIncludes(await p.reply({ message: 'the tomatoes were rotten', order: null }), 'photo');
  assertStringIncludes(await p.reply({ message: 'cancel it', order: order('confirmed') }), 'until it’s packed');
  assertStringIncludes(await p.reply({ message: 'cancel it', order: order('packed') }), 'already packed');
});

Deno.test('anything else gets the specialist message', async () => {
  assertStringIncludes(await p.reply({ message: 'hello', order: null }), 'specialist');
});
