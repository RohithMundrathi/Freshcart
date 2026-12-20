-- Realtime, order-status notifications and scheduled jobs.

-- ---------------------------------------------------------------- columns and tables
alter table public.notifications add column deep_link text;   -- in-app route to open when the notification is tapped

alter table public.service_status
  add column in_hours boolean,                                -- were we inside opens_at-closes_at at the last cron tick?
  add column auto_closed boolean not null default false,      -- closed by the cron job (not by an admin)
  add column auto_rain boolean not null default false,        -- rain mode switched on by weather-check (not by an admin)
  add column latitude double precision,                       -- service area centre, for weather-check
  add column longitude double precision;

-- A "it is raining, switch to rain mode?" prompt for admins, written by weather-check.
create table public.rain_suggestions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'dismissed', 'auto', 'expired')),
  area text,
  precipitation_mm numeric not null,
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz
);
create unique index rain_suggestions_one_pending on public.rain_suggestions ((true)) where status = 'pending';

alter table public.rain_suggestions enable row level security;
revoke all on public.rain_suggestions from anon, authenticated;
grant select, insert, update, delete on public.rain_suggestions to authenticated;
create policy "admin full access" on public.rain_suggestions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- realtime
do $$
declare t text;
begin
  foreach t in array array['orders', 'rider_locations', 'notifications', 'support_messages', 'service_status', 'rain_suggestions'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- notifications for order status changes
-- A new notification row is what triggers the push (notifications_push -> send-push), so this is the one place status
-- changes become notifications. advance_order and mark_order_paid used to insert their own; they no longer do.

-- Any notification about an order gets a deep link to its tracking screen.
create function public.set_notification_deep_link() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.deep_link is null and new.data ? 'order_id' then
    select '/tracking/' || o.public_id into new.deep_link from public.orders o where o.id = (new.data ->> 'order_id')::uuid;
  end if;
  return new;
end $$;
create trigger notifications_deep_link before insert on public.notifications
  for each row execute function public.set_notification_deep_link();

create function public.notify_order_status() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_title text; v_body text; v_kind text := 'order';
begin
  if new.status = 'cancelled' then
    if new.payment_status = 'failed' then
      v_title := 'Payment failed';
      v_body := new.public_id || ' was cancelled because the payment didn’t go through. You can place it again any time.';
    else
      v_title := 'Order cancelled';
      v_body := new.public_id || ' was cancelled.'
        || case when new.payment_status in ('paid', 'refund_pending', 'refunded')
                then ' Your refund is on its way to your original payment method.' else '' end;
    end if;
  else
    select t.title, t.body, t.kind into v_title, v_body, v_kind from (values
      ('confirmed', 'Order confirmed', 'We are getting ' || new.public_id || ' ready.', 'order'),
      ('packed', 'Order packed', new.public_id || ' is packed and waiting for a delivery partner.', 'order'),
      ('out_for_delivery', 'Out for delivery', new.public_id || ' is on its way to you.', 'order'),
      ('delivered', 'Delivered', new.public_id || ' was delivered. Rate your items.', 'delivery')
    ) as t (status, title, body, kind) where t.status = new.status;
  end if;
  if v_title is not null then
    insert into public.notifications (user_id, kind, title, body, data)
    values (new.user_id, v_kind, v_title, v_body, jsonb_build_object('order_id', new.id, 'public_id', new.public_id));
  end if;
  return new;
end $$;
create trigger orders_status_notify after update of status on public.orders
  for each row when (old.status is distinct from new.status) execute function public.notify_order_status();

-- The same two functions as before, minus their own notification inserts.
create or replace function public.mark_order_paid(p_order uuid, p_payment_id text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status = 'cancelled' then return 'cancelled'; end if;
  if o.payment_status = 'paid' then return 'already_paid'; end if;

  update public.orders set
    payment_status = 'paid', razorpay_payment_id = p_payment_id,
    status = case when status = 'placed' then 'confirmed' else status end,
    status_history = case when status = 'placed'
      then status_history || jsonb_build_object('status', 'confirmed', 'at', now()) else status_history end
  where id = o.id;
  return 'paid';
end $$;

create or replace function public.advance_order(p_order uuid, p_from text, p_to text, p_rider uuid default null, p_actor uuid default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status <> p_from then raise exception 'STATUS_CONFLICT:%', o.status; end if;

  update public.orders set
    status = p_to,
    rider_id = coalesce(p_rider, rider_id),
    delivered_at = case when p_to = 'delivered' then now() else delivered_at end,
    payment_status = case when p_to = 'delivered' and payment_status = 'cod_due' then 'paid' else payment_status end,
    status_history = status_history || jsonb_build_object('status', p_to, 'at', now(), 'by', p_actor)
  where id = o.id;
  return jsonb_build_object('status', p_to, 'public_id', o.public_id);
end $$;

-- ---------------------------------------------------------------- job functions
-- Opening hours are judged in Asia/Kolkata and only act when we cross opens_at or closes_at, so an admin who
-- overrides the mode (e.g. opens late) is not undone five minutes later. Hours that cross midnight are not supported.
create function public.sync_service_mode() returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  s public.service_status;
  v_now time := (now() at time zone 'Asia/Kolkata')::time;
  v_in boolean;
begin
  select * into s from public.service_status for update;
  if not found then return 'no_status'; end if;
  v_in := v_now >= s.opens_at and v_now < s.closes_at;
  if s.in_hours is not distinct from v_in then return 'unchanged'; end if;

  if not v_in and s.mode <> 'closed' then
    if s.mode = 'rain' then perform public.clear_rain_notifications(); end if;
    update public.service_status set mode = 'closed', auto_closed = true, auto_rain = false, in_hours = v_in, updated_at = now() where id;
    return 'closed';
  elsif v_in and s.mode = 'closed' and s.auto_closed then
    update public.service_status set mode = 'normal', auto_closed = false, in_hours = v_in, updated_at = now() where id;
    return 'opened';
  end if;
  update public.service_status set in_hours = v_in where id;
  return 'unchanged';
end $$;

-- Cancels online-payment orders that were never paid, giving stock and slot back. Rows are locked with SKIP LOCKED and the
-- conditions re-checked, so an order being paid at this very moment is left alone.
create function public.expire_unpaid_orders(p_minutes int default 30) returns int
language plpgsql security definer
set search_path = ''
as $$
declare o record; n int := 0;
begin
  for o in
    select id from public.orders
    where payment_method <> 'cod' and payment_status = 'pending' and status = 'placed'
      and placed_at < now() - make_interval(mins => p_minutes)
    order by placed_at for update skip locked
  loop
    begin
      perform public.cancel_order_tx(o.id, 'Payment not completed in time', 'failed');
      n := n + 1;
    exception when others then
      raise warning 'expire_unpaid_orders % failed: %', o.id, sqlerrm;
    end;
  end loop;
  return n;
end $$;

-- popularity = how many of the last 30 days' orders contained the product, scaled so the best seller is 100.
-- Does nothing when there are no orders yet, so the catalogue's starting popularity is kept until real data exists.
create function public.refresh_popularity() returns int
language plpgsql security definer
set search_path = ''
as $$
declare n int;
begin
  if not exists (
    select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
    where o.status <> 'cancelled' and o.placed_at > now() - interval '30 days' and oi.product_id is not null
  ) then return 0; end if;

  with s as (
    select oi.product_id, count(distinct oi.order_id) as n
    from public.order_items oi join public.orders o on o.id = oi.order_id
    where o.status <> 'cancelled' and o.placed_at > now() - interval '30 days' and oi.product_id is not null
    group by oi.product_id
  ), m as (select max(n) as mx from s),
  new as (
    select p.id, coalesce(round(100.0 * s.n / m.mx)::int, 0) as pop
    from public.products p cross join m left join s on s.product_id = p.id
  )
  update public.products p set popularity = new.pop from new where new.id = p.id and p.popularity is distinct from new.pop;
  get diagnostics n = row_count;
  return n;
end $$;

-- Calls an Edge Function with the shared secret (same settings as the push trigger). No-op when they are not set.
create function public.call_edge_function(p_name text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare v_url text := current_setting('app.functions_url', true); v_secret text := current_setting('app.internal_secret', true);
begin
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then return; end if;
  perform net.http_post(
    url := v_url || '/' || p_name,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', v_secret),
    body := '{}'::jsonb
  );
end $$;

do $$
declare f text;
begin
  foreach f in array array['sync_service_mode()', 'expire_unpaid_orders(int)', 'refresh_popularity()', 'call_edge_function(text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- schedules (pg_cron runs in UTC)
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('service-hours', '*/5 * * * *', 'select public.sync_service_mode()');
-- A 30-minute payment window needs a frequent check, not a nightly one: stock would stay locked until morning otherwise.
select cron.schedule('expire-unpaid-orders', '*/5 * * * *', 'select public.expire_unpaid_orders(30)');
select cron.schedule('prune-rider-locations', '30 21 * * *',   -- 03:00 IST
  $$delete from public.rider_locations where recorded_at < now() - interval '7 days'$$);
select cron.schedule('refresh-popularity', '*/15 * * * *', 'select public.refresh_popularity()');
select cron.schedule('weather-check', '*/15 * * * *', $$select public.call_edge_function('weather-check')$$);
