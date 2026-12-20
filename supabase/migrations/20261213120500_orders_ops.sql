-- Ordering backend: coupon rules, slot capacity, payment state, order history, riders, push and the transactional
-- order functions the Edge Functions call (service role only). Money is paise.

-- ---------------------------------------------------------------- columns
alter table public.profiles
  add column push_token text,
  add column notif_prefs jsonb not null default '{"orders": true, "offers": true, "arrivals": false}';

alter table public.notifications
  add column tag text,                              -- lets a whole campaign be cleared (e.g. 'rain-mode')
  add column data jsonb not null default '{}';      -- deep-link payload for push, e.g. {"order_id": "..."}

alter table public.coupons
  add column starts_at timestamptz,
  add column expires_at timestamptz,
  add column max_uses int check (max_uses > 0),
  add column per_user_limit int check (per_user_limit > 0);

alter table public.delivery_slots add column capacity int not null default 25 check (capacity > 0);
alter table public.service_status add column message text;

alter table public.orders
  add column slot_id text references public.delivery_slots (id),
  add column is_preorder boolean not null default false,
  add column payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'cod_due', 'refund_pending', 'refunded')),
  add column status_history jsonb not null default '[]',
  add column mrp_total_paise int not null default 0,
  add column invoice_path text,
  add column razorpay_order_id text,
  add column razorpay_payment_id text,
  add column idempotency_key text;
create unique index orders_idempotency_idx on public.orders (user_id, idempotency_key) where idempotency_key is not null;
create unique index orders_razorpay_order_idx on public.orders (razorpay_order_id) where razorpay_order_id is not null;
create index orders_razorpay_payment_idx on public.orders (razorpay_payment_id) where razorpay_payment_id is not null;
create index orders_slot_idx on public.orders (slot_id, slot_date) where status <> 'cancelled';

alter table public.riders add column user_id uuid unique references auth.users (id) on delete set null;

-- rider_locations keeps only the latest position per order.
drop index if exists public.rider_locations_order_id_recorded_at_idx;
create unique index rider_locations_order_id_key on public.rider_locations (order_id);

alter table public.support_threads add column order_id uuid references public.orders (id) on delete set null;

create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_code text not null references public.coupons (code),
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  created_at timestamptz not null default now(),
  released_at timestamptz                          -- set when the order is cancelled
);
create index on public.coupon_redemptions (coupon_code) where released_at is null;
create index on public.coupon_redemptions (user_id, coupon_code);

alter table public.coupon_redemptions enable row level security;
revoke all on public.coupon_redemptions from anon, authenticated;
grant select, insert, update, delete on public.coupon_redemptions to authenticated;
create policy "own redemptions" on public.coupon_redemptions for select to authenticated using (user_id = (select auth.uid()));
create policy "admin full access" on public.coupon_redemptions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- order functions (service role only)
-- Business errors are raised as 'CODE' or 'CODE:detail'; the Edge Functions map them to friendly messages.

create function public.place_order(p jsonb) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := (p ->> 'user_id')::uuid;
  v_key text := nullif(p ->> 'idempotency_key', '');
  v_code text := nullif(p ->> 'coupon_code', '');
  v_q jsonb := p -> 'quote';
  v_date date := (p ->> 'slot_date')::date;
  v_order public.orders;
  v_prod public.products;
  v_line jsonb;
  v_slot public.delivery_slots;
  v_addr public.addresses;
  v_cpn public.coupons;
  v_ids text[];
  v_booked int;
begin
  -- Product rows are locked in id order so two checkouts can never deadlock or oversell.
  select array_agg(l ->> 'product_id' order by l ->> 'product_id') into v_ids from jsonb_array_elements(p -> 'lines') l;
  perform 1 from public.products where id = any (v_ids) order by id for update;

  -- Retry of a request that already succeeded (checked after the locks: a concurrent twin has committed by now).
  if v_key is not null then
    select * into v_order from public.orders where user_id = v_user and idempotency_key = v_key;
    if found then
      return jsonb_build_object('order_id', v_order.id, 'public_id', v_order.public_id, 'total_paise', v_order.total_paise,
        'payment_method', v_order.payment_method, 'razorpay_order_id', v_order.razorpay_order_id, 'existing', true);
    end if;
  end if;

  for v_line in select * from jsonb_array_elements(p -> 'lines') loop
    select * into v_prod from public.products where id = v_line ->> 'product_id';
    if not found or not v_prod.is_active then raise exception 'PRODUCT_UNAVAILABLE:%', v_line ->> 'product_id'; end if;
    if v_prod.stock < (v_line ->> 'qty')::int then raise exception 'OUT_OF_STOCK:%', v_prod.id; end if;
    if v_prod.price_paise <> (v_line ->> 'price_paise')::int then raise exception 'PRICE_CHANGED:%', v_prod.id; end if;
    update public.products set stock = stock - (v_line ->> 'qty')::int where id = v_prod.id;
  end loop;

  select * into v_slot from public.delivery_slots where id = p ->> 'slot_id' for update;
  if not found then raise exception 'SLOT_NOT_FOUND'; end if;
  select count(*) into v_booked from public.orders where slot_id = v_slot.id and slot_date = v_date and status <> 'cancelled';
  if v_booked >= v_slot.capacity then raise exception 'SLOT_FULL'; end if;

  select * into v_addr from public.addresses where id = (p ->> 'address_id')::uuid and user_id = v_user;
  if not found then raise exception 'ADDRESS_NOT_FOUND'; end if;

  if v_code is not null then
    select * into v_cpn from public.coupons where code = v_code for update;
    if not found or not v_cpn.active then raise exception 'COUPON_INVALID'; end if;
    if (v_cpn.starts_at is not null and v_cpn.starts_at > now()) or (v_cpn.expires_at is not null and v_cpn.expires_at <= now()) then
      raise exception 'COUPON_EXPIRED';
    end if;
    if v_cpn.max_uses is not null
       and (select count(*) from public.coupon_redemptions where coupon_code = v_code and released_at is null) >= v_cpn.max_uses then
      raise exception 'COUPON_EXHAUSTED';
    end if;
    if v_cpn.per_user_limit is not null
       and (select count(*) from public.coupon_redemptions where coupon_code = v_code and user_id = v_user and released_at is null) >= v_cpn.per_user_limit then
      raise exception 'COUPON_USER_LIMIT';
    end if;
    if v_cpn.first_order_only and exists (select 1 from public.orders where user_id = v_user and status <> 'cancelled') then
      raise exception 'COUPON_FIRST_ORDER';
    end if;
  end if;

  insert into public.orders (
    user_id, status, address, slot_id, slot_label, slot_date, payment_method, is_preorder, payment_status,
    subtotal_paise, discount_paise, delivery_paise, handling_paise, rain_paise, total_paise, mrp_total_paise,
    coupon_code, idempotency_key, status_history
  ) values (
    v_user, 'placed',
    jsonb_build_object('tag', v_addr.tag, 'name', v_addr.name, 'line1', v_addr.line1, 'line2', v_addr.line2,
                       'city', v_addr.city, 'pincode', v_addr.pincode, 'phone', v_addr.phone),
    v_slot.id, v_slot.label, v_date, p ->> 'payment_method', coalesce((p ->> 'is_preorder')::boolean, false),
    case when p ->> 'payment_method' = 'cod' then 'cod_due' else 'pending' end,
    (v_q ->> 'subtotal_paise')::int, (v_q ->> 'discount_paise')::int, (v_q ->> 'delivery_paise')::int,
    (v_q ->> 'handling_paise')::int, (v_q ->> 'rain_paise')::int, (v_q ->> 'total_paise')::int, (v_q ->> 'mrp_total_paise')::int,
    v_code, v_key, jsonb_build_array(jsonb_build_object('status', 'placed', 'at', now()))
  ) returning * into v_order;

  insert into public.order_items (order_id, product_id, name, unit, price_paise, qty)
  select v_order.id, pr.id, pr.name, pr.unit, pr.price_paise, (l ->> 'qty')::int
  from jsonb_array_elements(p -> 'lines') l join public.products pr on pr.id = l ->> 'product_id';

  if v_code is not null then
    insert into public.coupon_redemptions (coupon_code, user_id, order_id) values (v_code, v_user, v_order.id);
  end if;

  delete from public.cart_items where user_id = v_user;

  insert into public.notifications (user_id, kind, title, body, data)
  values (v_user, 'order', 'Order placed', 'We have order ' || v_order.public_id || '. We will let you know when it is confirmed.',
          jsonb_build_object('order_id', v_order.id));

  return jsonb_build_object('order_id', v_order.id, 'public_id', v_order.public_id, 'total_paise', v_order.total_paise,
    'payment_method', v_order.payment_method, 'razorpay_order_id', null, 'existing', false);
end $$;

-- Cancels an order that has not been packed: restores stock, releases the coupon, records the reason.
-- Idempotent: a second call on a cancelled order changes nothing.
create function public.cancel_order_tx(p_order uuid, p_reason text, p_payment_status text default null) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status = 'cancelled' then
    return jsonb_build_object('changed', false, 'payment_status', o.payment_status);
  end if;
  if o.status not in ('placed', 'confirmed') then raise exception 'NOT_CANCELLABLE'; end if;

  update public.products p set stock = p.stock + oi.qty
  from public.order_items oi where oi.order_id = o.id and oi.product_id = p.id;
  update public.coupon_redemptions set released_at = now() where order_id = o.id and released_at is null;
  update public.orders set
    status = 'cancelled', cancel_reason = p_reason, payment_status = coalesce(p_payment_status, payment_status),
    status_history = status_history || jsonb_build_object('status', 'cancelled', 'at', now(), 'reason', p_reason)
  where id = o.id;

  return jsonb_build_object('changed', true, 'previous_status', o.status,
    'payment_status', coalesce(p_payment_status, o.payment_status), 'user_id', o.user_id, 'public_id', o.public_id);
end $$;

-- Payment captured. Returns 'paid', 'already_paid' or 'cancelled' (money arrived for a cancelled order: refund it).
create function public.mark_order_paid(p_order uuid, p_payment_id text) returns text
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
  insert into public.notifications (user_id, kind, title, body, data)
  values (o.user_id, 'order', 'Order confirmed', 'Payment received for ' || o.public_id || '. We are getting it ready.',
          jsonb_build_object('order_id', o.id));
  return 'paid';
end $$;

-- Refund done at the payment provider. Idempotent; returns how many orders changed.
create function public.mark_order_refunded(p_payment_id text) returns int
language plpgsql security definer
set search_path = ''
as $$
declare o public.orders;
begin
  select * into o from public.orders where razorpay_payment_id = p_payment_id for update;
  if not found or o.payment_status = 'refunded' then return 0; end if;
  update public.orders set payment_status = 'refunded' where id = o.id;
  insert into public.notifications (user_id, kind, title, body, data)
  values (o.user_id, 'order', 'Refund processed', 'Your refund for ' || o.public_id || ' is on its way to your original payment method.',
          jsonb_build_object('order_id', o.id));
  return 1;
end $$;

-- Moves an order one step. p_from guards against two people advancing it at once.
create function public.advance_order(p_order uuid, p_from text, p_to text, p_rider uuid default null, p_actor uuid default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare o public.orders; v_title text; v_body text; v_kind text := 'order';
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

  select t.title, t.body, t.kind into v_title, v_body, v_kind from (values
    ('confirmed', 'Order confirmed', 'We are getting ' || o.public_id || ' ready.', 'order'),
    ('packed', 'Order packed', o.public_id || ' is packed and waiting for a delivery partner.', 'order'),
    ('out_for_delivery', 'Out for delivery', o.public_id || ' is on its way to you.', 'order'),
    ('delivered', 'Delivered', o.public_id || ' was delivered. Rate your items.', 'delivery')
  ) as t (status, title, body, kind) where t.status = p_to;
  insert into public.notifications (user_id, kind, title, body, data)
  values (o.user_id, v_kind, v_title, v_body, jsonb_build_object('order_id', o.id));

  return jsonb_build_object('status', p_to, 'public_id', o.public_id);
end $$;

-- Rain mode: one "offer" notification per active customer in the area (ordered in the last 60 days, address in the area).
create function public.notify_rain(p_area text, p_title text, p_body text) returns int
language plpgsql security definer
set search_path = ''
as $$
declare n int;
begin
  insert into public.notifications (user_id, kind, title, body, tag)
  select distinct a.user_id, 'offer', p_title, p_body, 'rain-mode'
  from public.addresses a
  where (a.line2 ilike '%' || p_area || '%' or a.city ilike '%' || p_area || '%')
    and exists (select 1 from public.orders o where o.user_id = a.user_id and o.placed_at > now() - interval '60 days')
    and not exists (select 1 from public.notifications x where x.user_id = a.user_id and x.tag = 'rain-mode');
  get diagnostics n = row_count;
  return n;
end $$;

create function public.clear_rain_notifications() returns int
language plpgsql security definer
set search_path = ''
as $$
declare n int;
begin
  delete from public.notifications where tag = 'rain-mode';
  get diagnostics n = row_count;
  return n;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'place_order(jsonb)', 'cancel_order_tx(uuid, text, text)', 'mark_order_paid(uuid, text)', 'mark_order_refunded(text)',
    'advance_order(uuid, text, text, uuid, uuid)', 'notify_rain(text, text, text)', 'clear_rain_notifications()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- push on new notification
-- Calls the send-push Edge Function. The URL and secret are database settings, so each environment sets its own once:
--   alter database postgres set app.functions_url = 'https://<ref>.supabase.co/functions/v1';
--   alter database postgres set app.internal_secret = '<same value as INTERNAL_WEBHOOK_SECRET>';
-- Unset (e.g. in tests) means no push. A failed call never blocks the notification insert.
create extension if not exists pg_net with schema extensions;

create function public.push_on_notification() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_url text := current_setting('app.functions_url', true); v_secret text := current_setting('app.internal_secret', true);
begin
  if coalesce(v_url, '') <> '' and coalesce(v_secret, '') <> '' then
    begin
      perform net.http_post(
        url := v_url || '/send-push',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', v_secret),
        body := jsonb_build_object('type', 'INSERT', 'table', 'notifications', 'record', to_jsonb(new))
      );
    exception when others then null;
    end;
  end if;
  return new;
end $$;

create trigger notifications_push after insert on public.notifications
  for each row execute function public.push_on_notification();
