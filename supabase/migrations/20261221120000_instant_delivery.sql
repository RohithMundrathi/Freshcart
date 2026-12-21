-- Instant delivery: an admin switch with a promised window in minutes (on service_status, next to the other live
-- delivery state, so the app gets it through the existing Realtime subscription), and the promise kept on each order.
-- Only the admin-only `instant-delivery` Edge Function writes the setting.

alter table public.service_status
  add column instant_enabled boolean not null default false,
  add column instant_min_minutes int not null default 5,
  add column instant_max_minutes int not null default 10,
  add constraint service_status_instant_window
    check (instant_min_minutes between 1 and 120 and instant_max_minutes between instant_min_minutes and 120);

-- Instant orders only: the latest promised arrival (placed_at + max minutes). Their slot_id is null and slot_label
-- holds the window ("Instant · 5–10 min"); scheduled orders leave this null.
alter table public.orders add column promised_by timestamptz;

-- place_order, unchanged except for the slot step: an instant order (`slot_id` null, `slot_label` given) books no slot
-- row and skips slot capacity, and `promised_by` is stored. place-order has already checked that instant is on and
-- the shop is open. The stock locking and decrement are exactly as in 20261213120500_orders_ops.sql.
create or replace function public.place_order(p jsonb) returns jsonb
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

  if p ->> 'slot_id' is null then
    -- Instant delivery: no slot row and no slot capacity.
    v_slot.label := nullif(p ->> 'slot_label', '');
    if v_slot.label is null then raise exception 'SLOT_NOT_FOUND'; end if;
  else
    select * into v_slot from public.delivery_slots where id = p ->> 'slot_id' for update;
    if not found then raise exception 'SLOT_NOT_FOUND'; end if;
    select count(*) into v_booked from public.orders where slot_id = v_slot.id and slot_date = v_date and status <> 'cancelled';
    if v_booked >= v_slot.capacity then raise exception 'SLOT_FULL'; end if;
  end if;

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
    coupon_code, idempotency_key, status_history, promised_by
  ) values (
    v_user, 'placed',
    jsonb_build_object('tag', v_addr.tag, 'name', v_addr.name, 'line1', v_addr.line1, 'line2', v_addr.line2,
                       'city', v_addr.city, 'pincode', v_addr.pincode, 'phone', v_addr.phone),
    v_slot.id, v_slot.label, v_date, p ->> 'payment_method', coalesce((p ->> 'is_preorder')::boolean, false),
    case when p ->> 'payment_method' = 'cod' then 'cod_due' else 'pending' end,
    (v_q ->> 'subtotal_paise')::int, (v_q ->> 'discount_paise')::int, (v_q ->> 'delivery_paise')::int,
    (v_q ->> 'handling_paise')::int, (v_q ->> 'rain_paise')::int, (v_q ->> 'total_paise')::int, (v_q ->> 'mrp_total_paise')::int,
    v_code, v_key, jsonb_build_array(jsonb_build_object('status', 'placed', 'at', now())),
    (p ->> 'promised_by')::timestamptz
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
