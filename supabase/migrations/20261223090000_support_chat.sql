-- Real support chat: bot smart replies, hand-off to staff, admin inbox.
-- Customers no longer write support rows directly: the support-message Edge Function saves their message and the bot
-- reply (so a bot answer can't be forged and the rate limit is server-side); staff write through admin-support.

-- ---------------------------------------------------------------- threads
alter table public.support_threads drop constraint support_threads_status_check;
alter table public.support_threads
  add constraint support_threads_status_check check (status in ('open', 'waiting', 'closed')),  -- waiting = needs a person
  add column assigned_to uuid references auth.users (id) on delete set null,
  add column last_message_at timestamptz not null default now(),
  add column unread_by_staff int not null default 0;           -- customer messages since staff last replied
-- One conversation per customer until staff close it.
create unique index support_threads_one_open on public.support_threads (user_id) where status <> 'closed';
create index support_threads_inbox on public.support_threads (status, last_message_at desc);

-- ---------------------------------------------------------------- messages
alter table public.support_messages drop constraint support_messages_sender_check;
alter table public.support_messages
  add constraint support_messages_sender_check check (sender in ('user', 'bot', 'agent')),  -- agent = staff
  add column order_id uuid references public.orders (id) on delete set null,
  add column actions jsonb,                                     -- bot quick actions: [{ kind: track|cancel|human, order? }]
  add column author_id uuid references auth.users (id) on delete set null;  -- the staff member who replied
create index support_messages_thread_time on public.support_messages (thread_id, created_at desc);
-- Rate limit lookup: a customer's own messages in the last minute.
create index support_messages_user_time on public.support_messages (user_id, created_at desc) where sender = 'user';

drop policy "own threads insert" on public.support_threads;
drop policy "own messages insert as user" on public.support_messages;

-- ---------------------------------------------------------------- notifications for staff replies
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check check (kind in ('order', 'offer', 'arrival', 'delivery', 'support'));

-- ---------------------------------------------------------------- realtime: the admin inbox watches threads
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'support_threads') then
    alter publication supabase_realtime add table public.support_threads;
  end if;
end $$;
