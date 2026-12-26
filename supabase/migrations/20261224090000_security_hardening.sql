-- Security hardening from the audit (FINAL-REPORT.md).

-- ---------------------------------------------------------------- is_admin: live role, second factor, not banned
-- Was: the role claim in the JWT. That kept working for up to jwt_expiry after an admin was removed or banned, and an
-- aal1 (password only) token passed. Now the account must still be an admin in auth.users, not banned, and the token
-- must be aal2. Used by every 'admin full access' policy, the storage policies and the realtime policy.
create or replace function public.is_admin() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (
      select 1 from auth.users u
      where u.id = (select auth.uid())
        and u.raw_app_meta_data ->> 'role' = 'admin'
        and (u.banned_until is null or u.banned_until < now())
        and u.deleted_at is null
    )
$$;

-- ---------------------------------------------------------------- rate limits for the edge functions (service role only)
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  n int not null default 0
);
alter table public.rate_limits enable row level security;   -- no policies: only the service role reaches it

-- Counts one call and says whether it is within p_max per p_window_sec. A fixed window that restarts after it ends.
create function public.take_rate_token(p_key text, p_max int, p_window_sec int) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare v_n int;
begin
  insert into public.rate_limits as r (key, window_start, n) values (p_key, now(), 1)
  on conflict (key) do update set
    n = case when r.window_start < now() - make_interval(secs => p_window_sec) then 1 else r.n + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_sec) then now() else r.window_start end
  returning n into v_n;
  return v_n <= p_max;
end $$;
revoke execute on function public.take_rate_token(text, int, int) from public, anon, authenticated;
grant execute on function public.take_rate_token(text, int, int) to service_role;
select cron.schedule('prune-rate-limits', '45 21 * * *', $$delete from public.rate_limits where window_start < now() - interval '1 day'$$);

-- ---------------------------------------------------------------- signup credit and coupons need a verified phone
-- The credit goes only to accounts created with a phone number (customers sign in by phone OTP). Spending wallet money
-- and redeeming a coupon need a confirmed phone, so throwaway email accounts get neither.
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

  if coalesce(new.phone, '') <> '' and coalesce(new.raw_app_meta_data ->> 'role', '') not in ('admin', 'rider') then
    insert into public.wallet_transactions (user_id, amount_paise, reason)
    select new.id, s.signup_credit_paise, 'signup_bonus'
    from public.app_settings s
    where s.signup_credit_paise > 0
    on conflict (user_id) where reason = 'signup_bonus' do nothing;
  end if;

  return new;
end $$;

create function public.require_verified_phone() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'wallet_transactions' and new.amount_paise >= 0 then return new; end if;  -- credits and refunds are fine
  if not exists (select 1 from auth.users u where u.id = new.user_id and u.phone_confirmed_at is not null) then
    raise exception 'PHONE_NOT_VERIFIED';
  end if;
  return new;
end $$;
create trigger wallet_spend_needs_phone before insert on public.wallet_transactions for each row execute function public.require_verified_phone();
create trigger coupon_needs_phone before insert on public.coupon_redemptions for each row execute function public.require_verified_phone();

-- ---------------------------------------------------------------- length limits on free text written straight through PostgREST
-- NOT VALID: new and changed rows must obey; rows that already exist are left alone.
alter table public.reviews add constraint reviews_body_len check (char_length(body) <= 1000) not valid;
alter table public.support_messages add constraint support_messages_body_len check (char_length(body) <= 2000) not valid;
alter table public.support_threads add constraint support_threads_subject_len check (char_length(subject) <= 200) not valid;
alter table public.addresses add constraint addresses_text_len check (
  char_length(tag) <= 40 and char_length(name) <= 100 and char_length(line1) <= 200 and char_length(coalesce(line2, '')) <= 200
  and char_length(city) <= 80 and char_length(pincode) <= 10 and char_length(phone) <= 20) not valid;
alter table public.profiles add constraint profiles_text_len check (
  char_length(coalesce(name, '')) <= 100 and char_length(coalesce(phone, '')) <= 20 and char_length(coalesce(email, '')) <= 254) not valid;

-- ---------------------------------------------------------------- search: cap the text and the page
create or replace function public.search_products(
  q text default null,
  category_slug text default null,
  organic boolean default false,
  in_stock boolean default false,
  min_discount int default 0,
  max_price_paise int default null,
  sort text default 'popular',
  page int default 1,
  page_size int default 20
) returns table (product jsonb, total_count bigint)
language sql stable
set search_path = ''
as $$
  with prm as (
    select nullif(btrim(left(q, 64)), '') as needle,
           least(greatest(coalesce(page, 1), 1), 1000) as pg,
           least(greatest(coalesce(page_size, 20), 1), 100) as sz
  ), pat as (
    -- Escape LIKE wildcards in what the user typed.
    select needle, pg, sz, replace(replace(replace(needle, '\', '\\'), '%', '\%'), '_', '\_') as esc from prm
  )
  select public.product_json(p) as product, count(*) over () as total_count
  from public.products p, pat
  where p.is_active
    and (
      pat.needle is null
      or p.search @@ websearch_to_tsquery('simple', pat.needle)               -- whole words in name/description/origin
      or p.name ilike pat.esc || '%'                                           -- prefix of the name
      or p.name ilike '% ' || pat.esc || '%'                                   -- prefix of a later word
      or extensions.similarity(p.name, pat.needle) > 0.3                       -- typos
      or exists (select 1 from public.product_categories pc where pc.product_id = p.id and pc.category_id ilike pat.esc || '%')
    )
    and (category_slug is null or category_slug = 'all'
         or exists (select 1 from public.product_categories pc where pc.product_id = p.id and pc.category_id = category_slug))
    and (not coalesce(search_products.organic, false) or p.organic)
    and (not coalesce(in_stock, false) or p.stock > 0)
    and p.discount_pct >= coalesce(min_discount, 0)
    and (max_price_paise is null or p.price_paise <= max_price_paise)
  order by
    case search_products.sort when 'price-asc' then p.price_paise end asc,
    case search_products.sort when 'price-desc' then p.price_paise end desc,
    case search_products.sort when 'rating' then p.rating end desc,
    case search_products.sort when 'discount' then p.discount_pct end desc,
    p.popularity desc, p.name
  limit (select sz from prm)
  offset (select (pg - 1) * sz from prm)
$$;

create or replace function public.search_suggestions(q text)
returns table (id text, name text, art text, tint text, unit text, price_paise int)
language sql stable
set search_path = ''
as $$
  with pat as (
    select btrim(left(q, 64)) as needle, replace(replace(replace(btrim(left(q, 64)), '\', '\\'), '%', '\%'), '_', '\_') as esc
  )
  select p.id, p.name, p.art, p.tint, p.unit, p.price_paise
  from public.products p, pat
  where length(pat.needle) > 0
    and p.is_active
    and (p.name ilike pat.esc || '%' or p.name ilike '% ' || pat.esc || '%' or extensions.similarity(p.name, pat.needle) > 0.3)
  order by (p.name ilike pat.esc || '%') desc, extensions.similarity(p.name, pat.needle) desc, p.popularity desc, p.name
  limit 5
$$;

-- ---------------------------------------------------------------- home_feed: read a cached bundle instead of scanning 90 days per call
create table public.bundle_cache (
  id boolean primary key default true check (id),
  product_ids text[],
  computed_at timestamptz not null default now()
);
alter table public.bundle_cache enable row level security;   -- no policies: read through frequent_bundle() only

-- The scan from before, now private and run by cron.
create function public.compute_frequent_bundle() returns text[]
language sql stable security definer
set search_path = ''
as $$
  with recent as (
    select oi.order_id, oi.product_id
    from public.order_items oi
    join public.orders o on o.id = oi.order_id and o.status <> 'cancelled' and o.placed_at > now() - interval '90 days'
    join public.products p on p.id = oi.product_id and p.is_active and p.stock > 0
  ), anchor as (
    select product_id from recent group by product_id order by count(distinct order_id) desc, product_id limit 1
  ), partners as (
    select r.product_id
    from recent r
    join recent a on a.order_id = r.order_id and a.product_id = (select product_id from anchor)
    where r.product_id <> (select product_id from anchor)
    group by r.product_id
    having count(distinct r.order_id) >= 3
    order by count(distinct r.order_id) desc, r.product_id
    limit 2
  )
  select case when (select count(*) from partners) = 2
              then array(select product_id from anchor) || array(select product_id from partners)
         end
$$;
revoke execute on function public.compute_frequent_bundle() from public, anon, authenticated;

create function public.refresh_frequent_bundle() returns void
language sql security definer
set search_path = ''
as $$
  insert into public.bundle_cache (id, product_ids, computed_at) values (true, public.compute_frequent_bundle(), now())
  on conflict (id) do update set product_ids = excluded.product_ids, computed_at = excluded.computed_at
$$;
revoke execute on function public.refresh_frequent_bundle() from public, anon, authenticated;

-- Same name and contract as before (ids, or NULL when there is no history), now a one-row read.
create or replace function public.frequent_bundle() returns text[]
language sql stable security definer
set search_path = ''
as $$ select product_ids from public.bundle_cache where id $$;

select public.refresh_frequent_bundle();
select cron.schedule('refresh-frequent-bundle', '*/15 * * * *', 'select public.refresh_frequent_bundle()');
