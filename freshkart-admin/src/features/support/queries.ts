import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

export type ThreadStatus = 'waiting' | 'open' | 'closed';

/**
 * The inbox: threads newest activity first, with the customer (profiles has no foreign key to threads, so it is a second
 * query) and the latest message of each. Admin RLS ("admin full access") lets staff read every thread.
 */
export const useSupportThreads = (status: ThreadStatus | 'all') =>
  useQuery({
    queryKey: ['support', 'threads', status],
    queryFn: async () => {
      const db = createClient();
      let q = db.from('support_threads')
        .select('id, user_id, status, subject, order_id, assigned_to, last_message_at, unread_by_staff, created_at, orders(public_id)')
        .order('last_message_at', { ascending: false }).limit(100);
      if (status !== 'all') q = q.eq('status', status);
      const { data: threads, error } = await q;
      if (error) throw error;
      const ids = threads.map((t) => t.id);
      const users = [...new Set(threads.map((t) => t.user_id))];
      const [people, msgs] = await Promise.all([
        users.length ? db.from('profiles').select('user_id, name, phone').in('user_id', users) : Promise.resolve({ data: [], error: null }),
        // shortcut: latest message per thread from the 500 newest messages; fine for one inbox page, move to an RPC if threads get busy.
        ids.length ? db.from('support_messages').select('thread_id, sender, body, created_at').in('thread_id', ids).order('created_at', { ascending: false }).limit(500)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (people.error) throw people.error;
      if (msgs.error) throw msgs.error;
      const person = new Map((people.data ?? []).map((p) => [p.user_id, p]));
      const last = new Map<string, { sender: string; body: string }>();
      for (const m of msgs.data ?? []) if (!last.has(m.thread_id)) last.set(m.thread_id, m);
      return threads.map((t) => ({ ...t, customer: person.get(t.user_id) ?? null, last: last.get(t.id) ?? null }));
    },
  });
export type SupportThread = NonNullable<ReturnType<typeof useSupportThreads>['data']>[number];

/** One conversation, oldest first, plus the attached order for the context panel. */
export const useSupportConversation = (threadId: string | null, orderId: string | null) =>
  useQuery({
    queryKey: ['support', 'conversation', threadId, orderId],
    enabled: !!threadId,
    queryFn: async () => {
      const db = createClient();
      const [msgs, order] = await Promise.all([
        db.from('support_messages').select('id, sender, body, created_at, actions').eq('thread_id', threadId!).order('created_at').limit(500),
        orderId
          ? db.from('orders').select('id, public_id, status, payment_status, payment_method, total_paise, wallet_paise, placed_at, order_items(name, qty, price_paise)').eq('id', orderId).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (msgs.error) throw msgs.error;
      if (order.error) throw order.error;
      return { messages: msgs.data, order: order.data };
    },
  });
