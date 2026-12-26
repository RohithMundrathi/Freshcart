-- Low findings of the security audit of 2026-12-26.

-- ---------------------------------------------------------------- X-76fabb70d6: review author names have a length limit
-- Like the other free text written through PostgREST (20261224090000_security_hardening.sql). not valid: old rows stay.
alter table public.reviews add constraint reviews_author_len check (char_length(coalesce(author_name, '')) <= 100) not valid;

-- ---------------------------------------------------------------- X-c1cda5058e: one device push token, one account
-- A token saved by one account is taken off every other profile, so the last account to sign in on a phone gets its
-- pushes, even when the earlier account's session ended without Log out (which would have cleared it).
create function public.push_token_single_owner() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.push_token is not null and new.push_token is distinct from old.push_token then
    update public.profiles set push_token = null where push_token = new.push_token and user_id <> new.user_id;
  end if;
  return new;
end $$;
revoke execute on function public.push_token_single_owner() from public, anon, authenticated;
create trigger profiles_push_token_single_owner after update of push_token on public.profiles
  for each row execute function public.push_token_single_owner();

-- ---------------------------------------------------------------- X-eaa3b54a25: an ended session gives no admin access
-- staff_factor_ok (20261226120000) already needs the token's session row, which sign-out deletes; now an expired session
-- (not_after passed) is refused too, so a copied access token stops working with its session, not at its own expiry.
create or replace function public.staff_factor_ok(p_user uuid, p_session uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.sessions s
    join auth.mfa_factors f on f.id = s.factor_id
    join auth.users u on u.id = f.user_id
    where s.id = p_session and s.user_id = p_user and f.user_id = p_user
      and (s.not_after is null or s.not_after > now())
      and f.factor_type = 'totp' and f.status = 'verified'
      and (f.created_at < timestamptz '2026-12-24 00:00:00+00' or f.id::text = u.raw_app_meta_data ->> 'mfa_factor_id')
  )
$$;

-- ---------------------------------------------------------------- F-b517e942a2: a payment captured during a cancel is refunded
-- Same as 20261225100000_inventory.sql, except that the caller's payment status no longer overwrites a payment that was
-- captured while the cancel ran (cancel-order then refunds from the status this returns).
create or replace function public.cancel_order_tx(p_order uuid, p_reason text, p_payment_status text default null) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare o public.orders; v_status text;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status = 'cancelled' then
    return jsonb_build_object('changed', false, 'payment_status', o.payment_status);
  end if;
  if o.status not in ('placed', 'confirmed') then raise exception 'NOT_CANCELLABLE'; end if;

  -- The caller's status (always 'failed', for an online order whose payment never came) applies only while the locked
  -- row is still waiting for payment: a payment captured meanwhile stays 'paid', so the caller refunds it.
  v_status := case
    when p_payment_status is not null and o.payment_status = 'pending' then p_payment_status
    when o.payment_method = 'wallet' then 'refunded'
    else o.payment_status
  end;
  -- Same lock order as place_order (products, then inventory, which updates products.stock): no deadlock with a checkout.
  perform 1 from public.products p where p.id in (select oi.product_id from public.order_items oi where oi.order_id = o.id)
  order by p.id for update;
  -- Stock goes back to the store the order came from (products that were deleted since are skipped).
  insert into public.inventory (product_id, store_id, on_hand)
  select oi.product_id, o.store_id, sum(oi.qty) from public.order_items oi
  where oi.order_id = o.id and exists (select 1 from public.products p where p.id = oi.product_id)
  group by oi.product_id
  on conflict (product_id, store_id) do update set on_hand = public.inventory.on_hand + excluded.on_hand, updated_at = now();
  update public.coupon_redemptions set released_at = now() where order_id = o.id and released_at is null;
  if o.wallet_paise > 0 then
    insert into public.wallet_transactions (user_id, amount_paise, reason, order_id)
    values (o.user_id, o.wallet_paise, 'order_refund', o.id)
    on conflict (order_id) where reason = 'order_refund' do nothing;
  end if;
  update public.orders set
    status = 'cancelled', cancel_reason = p_reason, payment_status = v_status,
    status_history = status_history || jsonb_build_object('status', 'cancelled', 'at', now(), 'reason', p_reason)
  where id = o.id;

  return jsonb_build_object('changed', true, 'previous_status', o.status,
    'payment_status', v_status, 'user_id', o.user_id, 'public_id', o.public_id, 'wallet_refunded_paise', o.wallet_paise);
end $$;

-- ---------------------------------------------------------------- X-4e21befcda: one first-order coupon per customer
-- Same as 20261226100000_address_pin.sql, except for a per-customer lock around the first-order check.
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
    if v_cpn.first_order_only then
      -- Two checkouts of one customer with two different first-order coupons lock different coupon rows, so each would
      -- see no earlier order. This lock serialises them: the second waits, then sees the first order and is refused.
      -- Taken after the coupon lock and before the wallet lock, the same order for every checkout.
      perform pg_advisory_xact_lock(hashtextextended('first_order:' || v_user::text, 0));
      if exists (select 1 from public.orders where user_id = v_user and status <> 'cancelled') then
        raise exception 'COUPON_FIRST_ORDER';
      end if;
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
