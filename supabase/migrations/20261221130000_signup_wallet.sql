-- Signup wallet credit: an admin-set amount every new customer gets once, kept in a wallet ledger.
-- The amount lives on app_settings (admins change it through the update-signup-credit Edge Function); 0 turns it off.
-- Spending the wallet at checkout is not built yet: the balance is shown, nothing debits it.

alter table public.app_settings
  add column signup_credit_paise int not null default 0
  check (signup_credit_paise between 0 and 100000); -- up to ₹1,000, the same limit the Edge Function enforces

-- Ledger: + credit, − debit. The balance is the sum, so history is never rewritten.
create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount_paise int not null check (amount_paise <> 0),
  reason text not null,
  order_id uuid references public.orders (id) on delete set null,
  created_at timestamptz not null default now()
);
create index wallet_transactions_user_idx on public.wallet_transactions (user_id, created_at desc);
-- The guarantee that the signup credit can only ever be granted once per account.
create unique index wallet_signup_bonus_once on public.wallet_transactions (user_id) where reason = 'signup_bonus';

alter table public.wallet_transactions enable row level security;
-- Read only for clients: every write happens server side (the signup trigger now, Edge Functions later).
grant select on public.wallet_transactions to authenticated;
create policy "own wallet select" on public.wallet_transactions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "admin full access" on public.wallet_transactions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- The caller's balance in paise. Filters by auth.uid() itself (and RLS agrees), so admins also get only their own.
create function public.wallet_balance() returns bigint
language sql stable
set search_path = ''
as $$
  select coalesce(sum(amount_paise), 0)::bigint from public.wallet_transactions where user_id = (select auth.uid())
$$;
revoke execute on function public.wallet_balance() from public, anon;
grant execute on function public.wallet_balance() to authenticated;

-- Same as 20261213120300_auth_signup.sql (profile + welcome notification), plus the signup credit.
-- Accounts created with app_metadata.role admin or rider get no credit. Riders are usually customers promoted later
-- (see supabase/functions/README.md "Roles"), so they keep any credit they got at signup.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, name, phone, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    case when coalesce(new.phone, '') = '' then null else '+' || new.phone end,
    new.email
  )
  on conflict (user_id) do nothing;

  insert into public.notifications (user_id, kind, title, body)
  values (
    new.id,
    'offer',
    'Welcome to FreshKart',
    'Fresh from partner farms to your door. Use WELCOME50 for ₹50 off your first order above ₹149.'
  );

  if coalesce(new.raw_app_meta_data ->> 'role', '') not in ('admin', 'rider') then
    insert into public.wallet_transactions (user_id, amount_paise, reason)
    select new.id, s.signup_credit_paise, 'signup_bonus'
    from public.app_settings s
    where s.signup_credit_paise > 0
    on conflict (user_id) where reason = 'signup_bonus' do nothing;
  end if;

  return new;
end $$;
