import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { STAFF } from '../_shared/staff.ts';

const thread_id = z.string({ required_error: 'Pick a conversation.' }).uuid('That conversation isn’t valid.');
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('reply'), thread_id, body: z.string({ required_error: 'Type a reply.' }).trim().min(1, 'Type a reply.').max(2000, 'Keep the reply under 2,000 characters.') }),
  z.object({ action: z.literal('close'), thread_id }),
  z.object({ action: z.literal('assign'), thread_id }),
], { errorMap: (issue, ctx) => ({ message: issue.code === 'invalid_union_discriminator' ? 'Unknown support action.' : ctx.defaultError }) });

/**
 * Staff side of the support chat (admins only): reply (also takes the thread and notifies the customer, which pushes),
 * close, or assign to me. A closed thread takes no replies; the customer's next message opens a new one.
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.support,
  run: async ({ admin, user, body, deps }) => {
    const { data: t } = await admin.from('support_threads').select('id, user_id, status, assigned_to').eq('id', body.thread_id).maybeSingle();
    if (!t) throw new HttpError(404, 'THREAD_NOT_FOUND', 'We couldn’t find that conversation. Refresh the inbox.');
    if (t.status === 'closed') throw new HttpError(409, 'THREAD_CLOSED', 'This conversation is closed.');
    const now = deps.now().toISOString();
    const update = async (patch: Record<string, unknown>) => {
      const { error } = await admin.from('support_threads').update(patch).eq('id', t.id);
      if (error) throw new Error(error.message);
    };

    if (body.action === 'close') { await update({ status: 'closed', unread_by_staff: 0 }); return { thread_id: t.id, status: 'closed' }; }
    if (body.action === 'assign') { await update({ assigned_to: user.id }); return { thread_id: t.id, assigned_to: user.id }; }

    const { data: msg, error } = await admin.from('support_messages')
      .insert({ thread_id: t.id, user_id: t.user_id, sender: 'agent', author_id: user.id, body: body.body })
      .select('id, thread_id, sender, body, created_at').single();
    if (error || !msg) throw new Error(error?.message ?? 'could not save reply');
    await update({ status: 'open', assigned_to: t.assigned_to ?? user.id, unread_by_staff: 0, last_message_at: now });
    // The notifications row is what sends the push (notifications_push trigger); a failure must not lose the reply.
    const n = await admin.from('notifications').insert({
      user_id: t.user_id, kind: 'support', title: 'FreshKart support replied', body: body.body.slice(0, 140), deep_link: '/support',
    });
    if (n.error) console.error('support notification failed', n.error.message);
    return { thread_id: t.id, status: 'open', message: msg };
  },
});
