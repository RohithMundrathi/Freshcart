import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import type { Db } from '../_shared/supabase.ts';
import { ACTIVE, classify, type Facts, type Intent, type OrderFacts, orderRef, reply } from '../_shared/support.ts';

const schema = z.object({
  message: z.string({ required_error: 'Type a message to send.' }).trim().min(1, 'Type a message to send.').max(1000, 'Keep your message under 1,000 characters.'),
  order_id: z.string().uuid('That order isn’t valid.').nullish(),
});

export const RATE_LIMIT = 20; // customer messages per minute
const ORDER = 'id, public_id, status, payment_status, payment_method, total_paise, wallet_paise, slot_label, promised_by, placed_at, rider_id';
export const MSG = 'id, thread_id, sender, body, actions, order_id, created_at';

async function loadFacts(admin: Db, userId: string, intent: Intent, ref: OrderFacts | null): Promise<Facts> {
  const orders = () => admin.from('orders').select(ORDER).eq('user_id', userId).order('placed_at', { ascending: false });
  const f: Facts = { ref, active: null, last: null, walletPaise: 0, coupons: [] };
  if (intent === 'where' || intent === 'cancel' || intent === 'refund') {
    f.active = (await orders().in('status', ACTIVE).limit(1).maybeSingle()).data as OrderFacts | null;
    f.last = (await orders().limit(1).maybeSingle()).data as OrderFacts | null;
    const o = f.ref && ACTIVE.includes(f.ref.status) ? f.ref : f.active;
    const riderId = (o as { rider_id?: string } | null)?.rider_id;
    if (o && riderId) o.rider = ((await admin.from('riders').select('name').eq('id', riderId).maybeSingle()).data as { name?: string } | null)?.name ?? null;
  }
  if (intent === 'wallet') {
    // wallet_balance() reads auth.uid(), which the service role doesn't have, so sum the same ledger here.
    const { data, error } = await admin.from('wallet_transactions').select('amount_paise').eq('user_id', userId);
    if (error) throw new Error(error.message);
    f.walletPaise = ((data ?? []) as { amount_paise: number }[]).reduce((s, r) => s + r.amount_paise, 0);
  }
  if (intent === 'coupon') f.coupons = ((await admin.from('coupons_public').select('code, title').limit(3)).data ?? []) as Facts['coupons'];
  return f;
}

/**
 * A customer's support message: saved to their one open thread (created on the first message), then a bot reply built
 * from their real orders and wallet. Once the thread is waiting for, or handled by, staff the bot stays quiet.
 */
export const handler = handle({
  schema,
  run: async ({ admin, user, body, deps }) => {
    const now = deps.now();
    const { count } = await admin.from('support_messages').select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).eq('sender', 'user').gte('created_at', new Date(now.getTime() - 60_000).toISOString());
    if ((count ?? 0) >= RATE_LIMIT) throw new HttpError(429, 'RATE_LIMITED', 'You’re sending messages too fast. Wait a minute and try again.');

    // The order the customer pointed at: the picker, else an "FK-…" in the text. Only their own.
    let ref: OrderFacts | null = null;
    const typed = orderRef(body.message);
    if (body.order_id || typed) {
      const q = admin.from('orders').select(ORDER).eq('user_id', user.id);
      ref = (await (body.order_id ? q.eq('id', body.order_id) : q.eq('public_id', `FK-${typed}`)).maybeSingle()).data as OrderFacts | null;
      if (!ref && body.order_id) throw new HttpError(404, 'ORDER_NOT_FOUND', 'We couldn’t find that order.');
    }

    type Thread = { id: string; status: string; order_id: string | null; assigned_to: string | null; unread_by_staff: number };
    const open = () => admin.from('support_threads').select('id, status, order_id, assigned_to, unread_by_staff')
      .eq('user_id', user.id).in('status', ['open', 'waiting']).maybeSingle();
    let thread = (await open()).data as Thread | null;
    if (!thread) {
      const ins = await admin.from('support_threads')
        .insert({ user_id: user.id, subject: body.message.slice(0, 60), status: 'open', unread_by_staff: 0, order_id: ref?.id ?? null, last_message_at: now.toISOString() })
        .select('id, status, order_id, assigned_to, unread_by_staff').single();
      thread = (ins.data ?? (await open()).data) as Thread | null; // a parallel first message may have won the one-open-thread index
      if (!thread) throw new Error(ins.error?.message ?? 'could not create thread');
    }
    if (!ref && thread.order_id) ref = (await admin.from('orders').select(ORDER).eq('id', thread.order_id).eq('user_id', user.id).maybeSingle()).data as OrderFacts | null;

    const save = (row: Record<string, unknown>) =>
      admin.from('support_messages').insert({ thread_id: thread!.id, user_id: user.id, order_id: ref?.id ?? null, ...row }).select(MSG).single();
    const sent = await save({ sender: 'user', body: body.message });
    if (sent.error) throw new Error(sent.error.message);

    const staffOnIt = thread.status === 'waiting' || !!thread.assigned_to;
    let bot = null;
    let handoff = staffOnIt;
    const intent = classify(body.message);
    // While staff have the thread the bot stays quiet, except to tell someone asking for a fast reply that they're queued.
    if (!staffOnIt || intent === 'urgent') {
      const r = reply(intent, await loadFacts(admin, user.id, intent, ref));
      handoff = staffOnIt || r.handoff;
      const res = await save({ sender: 'bot', body: r.body, actions: r.actions.length ? r.actions : null });
      if (res.error) throw new Error(res.error.message);
      bot = res.data;
    }

    const status = handoff ? 'waiting' : thread.status;
    const { error } = await admin.from('support_threads').update({
      status, order_id: ref?.id ?? thread.order_id, last_message_at: now.toISOString(), unread_by_staff: thread.unread_by_staff + 1,
    }).eq('id', thread.id);
    if (error) throw new Error(error.message);
    return { thread_id: thread.id, status, messages: bot ? [sent.data, bot] : [sent.data] };
  },
});
