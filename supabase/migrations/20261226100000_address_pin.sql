-- The spot a customer puts the map pin on when adding an address. Saved with the address (both or neither), copied into
-- the order's address snapshot, and used as the order's delivery destination from the start, so the live map and the
-- "arriving" check use the exact door instead of a geocode of the address text. Older addresses keep null and still
-- fall back to the phone's geocode (set_order_destination, first report wins).
alter table public.addresses
  add column lat double precision,
  add column lng double precision;
alter table public.addresses add constraint addresses_pin_valid check (
  (lat is null) = (lng is null) and (lat is null or (lat between -90 and 90 and lng between -180 and 180)));

-- Same as 20261225100000_inventory.sql, except that the address snapshot carries lat/lng and dest_lat/dest_lng are set
-- from the address pin (null when the address has none).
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
  v_total int := (v_q ->> 'total_paise')::int;
  v_method text := p ->> 'payment_method';
  v_wallet int := 0;
  v_store text := public.default_store();
  v_on_hand int;
begin
  -- Product rows are locked in id order so two checkouts can never deadlock or oversell.
  select array_agg(l ->> 'product_id' order by l ->> 'product_id') into v_ids from jsonb_array_elements(p -> 'lines') l;
  perform 1 from public.products where id = any (v_ids) order by id for update;
  -- Stock lives in inventory (per store); its rows are locked in the same order.
  perform 1 from public.inventory where product_id = any (v_ids) and store_id = v_store order by product_id for update;

  -- Retry of a request that already succeeded (checked after the locks: a concurrent twin has committed by now).
  if v_key is not null then
    select * into v_order from public.orders where user_id = v_user and idempotency_key = v_key;
    if found then
      return jsonb_build_object('order_id', v_order.id, 'public_id', v_order.public_id, 'total_paise', v_order.total_paise,
        'payment_method', v_order.payment_method, 'razorpay_order_id', v_order.razorpay_order_id, 'existing', true,
        'wallet_paise', v_order.wallet_paise, 'payment_status', v_order.payment_status);
    end if;
  end if;

  for v_line in select * from jsonb_array_elements(p -> 'lines') loop
    -- Explicit, not left to other constraints: a zero or negative quantity would otherwise add stock back.
    if coalesce((v_line ->> 'qty')::int, 0) <= 0 then raise exception 'INVALID_QTY:%', v_line ->> 'product_id'; end if;
    select * into v_prod from public.products where id = v_line ->> 'product_id';
    if not found or not v_prod.is_active then raise exception 'PRODUCT_UNAVAILABLE:%', v_line ->> 'product_id'; end if;
    select on_hand into v_on_hand from public.inventory where product_id = v_prod.id and store_id = v_store;
    if coalesce(v_on_hand, 0) < (v_line ->> 'qty')::int then raise exception 'OUT_OF_STOCK:%', v_prod.id; end if;
    if v_prod.price_paise <> (v_line ->> 'price_paise')::int then raise exception 'PRICE_CHANGED:%', v_prod.id; end if;
    update public.inventory set on_hand = on_hand - (v_line ->> 'qty')::int, updated_at = now()
    where product_id = v_prod.id and store_id = v_store;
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

  -- Wallet, applied last: min(balance, total). The lock serialises spends from one wallet (a second checkout by the
  -- same person waits here until the first commits, then sees its debit), so the balance can never go below zero.
  -- Taken after the product, slot and coupon locks, so lock order stays the same for everyone.
  if coalesce((p ->> 'use_wallet')::boolean, false) and v_total > 0 then
    perform pg_advisory_xact_lock(hashtextextended('wallet:' || v_user::text, 0));
    select least(greatest(coalesce(sum(amount_paise), 0), 0), v_total) into v_wallet
    from public.wallet_transactions where user_id = v_user;
    if v_wallet = v_total then v_method := 'wallet'; end if;
  end if;

  insert into public.orders (
    user_id, status, address, slot_id, slot_label, slot_date, payment_method, is_preorder, payment_status,
    subtotal_paise, discount_paise, delivery_paise, handling_paise, rain_paise, total_paise, mrp_total_paise,
    coupon_code, idempotency_key, status_history, promised_by, wallet_paise, store_id, dest_lat, dest_lng
  ) values (
    v_user, 'placed',
    jsonb_build_object('tag', v_addr.tag, 'name', v_addr.name, 'line1', v_addr.line1, 'line2', v_addr.line2,
                       'city', v_addr.city, 'pincode', v_addr.pincode, 'phone', v_addr.phone, 'lat', v_addr.lat, 'lng', v_addr.lng),
    v_slot.id, v_slot.label, v_date, v_method, coalesce((p ->> 'is_preorder')::boolean, false),
    case when v_method = 'wallet' then 'paid' when v_method = 'cod' then 'cod_due' else 'pending' end,
    (v_q ->> 'subtotal_paise')::int, (v_q ->> 'discount_paise')::int, (v_q ->> 'delivery_paise')::int,
    (v_q ->> 'handling_paise')::int, (v_q ->> 'rain_paise')::int, (v_q ->> 'total_paise')::int, (v_q ->> 'mrp_total_paise')::int,
    v_code, v_key, jsonb_build_array(jsonb_build_object('status', 'placed', 'at', now())),
    (p ->> 'promised_by')::timestamptz, v_wallet, v_store, v_addr.lat, v_addr.lng
  ) returning * into v_order;

  if v_wallet > 0 then
    insert into public.wallet_transactions (user_id, amount_paise, reason, order_id) values (v_user, -v_wallet, 'order_payment', v_order.id);
  end if;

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
    'payment_method', v_order.payment_method, 'razorpay_order_id', null, 'existing', false,
    'wallet_paise', v_order.wallet_paise, 'payment_status', v_order.payment_status);
end $$;
