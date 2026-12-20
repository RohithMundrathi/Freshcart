import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { defaultReplyProvider, type ReplyProvider } from '../_shared/support.ts';

const schema = z.object({
  message: z.string({ required_error: 'Type a message to send.' }).trim().min(1, 'Type a message to send.').max(1000, 'Keep your message under 1,000 characters.'),
  thread_id: z.string().uuid('That conversation isn’t valid.').nullish(),
  order_id: z.string().uuid('That order isn’t valid.').nullish(),
});

const FALLBACK = 'Thanks for reaching out! A FreshKart specialist will join shortly. Meanwhile, you can pick a topic below.';
const ACTIVE = ['placed', 'confirmed', 'packed', 'out_for_delivery'];

/** Support chat with a swappable reply provider (keyword rules today, an LLM later). */
export const makeHandler = (provider: ReplyProvider) => handle({
  schema,
  run: async ({ admin, user, body }) => {
    let threadId = body.thread_id ?? null;
    let orderId = body.order_id ?? null;

    if (threadId) {
      const { data: t } = await admin.from('support_threads').select('id, order_id').eq('id', threadId).eq('user_id', user.id).maybeSingle();
      if (!t) throw new HttpError(404, 'THREAD_NOT_FOUND', 'We couldn’t find that conversation.');
      orderId = t.order_id ?? orderId;
    } else {
      if (orderId) {
        const { data: o } = await admin.from('orders').select('id').eq('id', orderId).eq('user_id', user.id).maybeSingle();
        if (!o) throw new HttpError(404, 'ORDER_NOT_FOUND', 'We couldn’t find that order.');
      }
      const { data: t, error } = await admin.from('support_threads')
        .insert({ user_id: user.id, subject: body.message.slice(0, 60), order_id: orderId }).select('id').single();
      if (error || !t) throw new Error(error?.message ?? 'could not create thread');
      threadId = t.id;
    }

    const msg = (sender: 'user' | 'agent', text: string) =>
      admin.from('support_messages').insert({ thread_id: threadId, user_id: user.id, sender, body: text }).select('id, sender, body, created_at').single();

    const sent = await msg('user', body.message);
    if (sent.error) throw new Error(sent.error.message);

    // The chat is about the linked order, or else the person's latest order still in progress.
    const { data: order } = orderId
      ? await admin.from('orders').select('public_id, status').eq('id', orderId).eq('user_id', user.id).maybeSingle()
      : await admin.from('orders').select('public_id, status').eq('user_id', user.id).in('status', ACTIVE).order('placed_at', { ascending: false }).limit(1).maybeSingle();

    let text: string;
    try {
      text = await provider.reply({ message: body.message, order: order ?? null });
    } catch (e) {
      console.error('support reply provider failed', e);
      text = FALLBACK;
    }
    const reply = await msg('agent', text);
    if (reply.error) throw new Error(reply.error.message);
    return { thread_id: threadId, messages: [sent.data, reply.data] };
  },
});

export const handler = makeHandler(defaultReplyProvider);
