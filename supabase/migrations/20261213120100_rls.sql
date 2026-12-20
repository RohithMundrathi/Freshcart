-- Row level security for every table.
-- Clients (anon / authenticated) only read, or write their own rows. Orders, order items and payments-related
-- writes happen in Edge Functions with the service role, which bypasses RLS.
-- Admins are authenticated users with app_metadata.role = 'admin' (set server-side only) and get full access.

-- ---------------------------------------------------------------- helpers

create function public.is_admin() returns boolean
language sql stable
as $$
  select coalesce(((select auth.jwt()) -> 'app_metadata') ->> 'role', '') = 'admin'
$$;

-- SECURITY DEFINER so the check can read orders without the caller needing access to other people's rows.
create function public.has_delivered_product(p_product_id text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    join public.order_items i on i.order_id = o.id
    where o.user_id = (select auth.uid())
      and o.status = 'delivered'
      and i.product_id = p_product_id
  )
$$;
revoke execute on function public.has_delivered_product(text) from public, anon;
grant execute on function public.has_delivered_product(text) to authenticated;

-- Safe public view of coupons: active only, and only the columns the app shows before checkout.
-- Runs as its owner (bypasses coupons RLS) on purpose; the coupons table itself is admin-only.
create view public.coupons_public with (security_invoker = false) as
  select code, title, detail, min_paise from public.coupons where active;

-- ---------------------------------------------------------------- privileges
-- Start from nothing, then grant. RLS below decides which rows; grants decide which tables at all.

revoke all on all tables in schema public from anon, authenticated;

grant select on
  public.categories, public.product_categories, public.products, public.reviews,
  public.delivery_slots, public.service_status, public.faqs, public.app_settings, public.coupons_public
to anon;

grant select on public.coupons_public to authenticated;
grant select, insert, update, delete on
  public.profiles, public.addresses, public.categories, public.products, public.product_categories,
  public.orders, public.order_items, public.rider_locations, public.reviews, public.wishlist_items,
  public.cart_items, public.coupons, public.delivery_slots, public.service_status, public.app_settings,
  public.faqs, public.notifications, public.support_threads, public.support_messages
to authenticated;

-- ---------------------------------------------------------------- enable RLS

alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_categories enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.rider_locations enable row level security;
alter table public.reviews enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.cart_items enable row level security;
alter table public.coupons enable row level security;
alter table public.delivery_slots enable row level security;
alter table public.service_status enable row level security;
alter table public.app_settings enable row level security;
alter table public.faqs enable row level security;
alter table public.notifications enable row level security;
alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;

-- ---------------------------------------------------------------- admin: full access everywhere

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'addresses', 'categories', 'products', 'product_categories', 'orders', 'order_items',
    'rider_locations', 'reviews', 'wishlist_items', 'cart_items', 'coupons', 'delivery_slots',
    'service_status', 'app_settings', 'faqs', 'notifications', 'support_threads', 'support_messages'
  ] loop
    execute format(
      'create policy "admin full access" on public.%I for all to authenticated
         using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- public read

create policy "public read" on public.categories for select to anon, authenticated using (true);
create policy "public read" on public.delivery_slots for select to anon, authenticated using (true);
create policy "public read" on public.service_status for select to anon, authenticated using (true);
create policy "public read" on public.faqs for select to anon, authenticated using (true);
create policy "public read" on public.app_settings for select to anon, authenticated using (true);
create policy "public read" on public.reviews for select to anon, authenticated using (true);

create policy "public read active" on public.products
  for select to anon, authenticated using (is_active);

-- Join table: visible only for products the caller can see (products RLS applies inside the subquery).
create policy "public read" on public.product_categories
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id));

-- coupons: no client policy. Clients read public.coupons_public.

-- ---------------------------------------------------------------- reviews: own, and only for delivered products

create policy "insert own review after delivery" on public.reviews
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_delivered_product(product_id));

create policy "update own review after delivery" on public.reviews
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.has_delivered_product(product_id));

-- ---------------------------------------------------------------- owner only

create policy "own profile select" on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy "own profile insert" on public.profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own addresses select" on public.addresses for select to authenticated using (user_id = (select auth.uid()));
create policy "own addresses insert" on public.addresses for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own addresses update" on public.addresses for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own addresses delete" on public.addresses for delete to authenticated using (user_id = (select auth.uid()));

create policy "own wishlist select" on public.wishlist_items for select to authenticated using (user_id = (select auth.uid()));
create policy "own wishlist insert" on public.wishlist_items for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own wishlist delete" on public.wishlist_items for delete to authenticated using (user_id = (select auth.uid()));

create policy "own cart select" on public.cart_items for select to authenticated using (user_id = (select auth.uid()));
create policy "own cart insert" on public.cart_items for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own cart update" on public.cart_items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own cart delete" on public.cart_items for delete to authenticated using (user_id = (select auth.uid()));

-- notifications: read and mark read. RLS cannot limit columns, so the trigger below enforces read_at only.
create policy "own notifications select" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "own notifications update" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.notifications_read_at_only() returns trigger
language plpgsql
as $$
begin
  -- Only client roles are restricted; admins, the service role and migrations (other roles) are not.
  if current_user = 'authenticated' and not public.is_admin()
     and (to_jsonb(new) - 'read_at') is distinct from (to_jsonb(old) - 'read_at') then
    raise exception 'notifications: only read_at can be changed' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger notifications_read_at_only before update on public.notifications
  for each row execute function public.notifications_read_at_only();

create policy "own threads select" on public.support_threads for select to authenticated using (user_id = (select auth.uid()));
create policy "own threads insert" on public.support_threads for insert to authenticated with check (user_id = (select auth.uid()));

create policy "own messages select" on public.support_messages for select to authenticated using (user_id = (select auth.uid()));
create policy "own messages insert as user" on public.support_messages
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and sender = 'user'
    and exists (select 1 from public.support_threads t where t.id = thread_id and t.user_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------- orders: owner reads, nobody writes
-- No insert/update/delete policy for clients: Edge Functions write with the service role.

create policy "own orders select" on public.orders for select to authenticated using (user_id = (select auth.uid()));

create policy "own order items select" on public.order_items
  for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

create policy "own rider locations select" on public.rider_locations
  for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
