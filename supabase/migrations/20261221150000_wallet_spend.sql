-- Wallet spending at checkout. The app sends only use_wallet; place_order computes the amount in the same transaction
-- that places the order: wallet_paise = min(balance, total), applied after items, coupon and fees.
-- orders.total_paise stays the full bill (reports); the customer pays total_paise - wallet_paise by the chosen method.
-- An order the wallet covers in full has payment_method 'wallet' and payment_status 'paid' and no Razorpay order.
-- Cancelling (cancel_order_tx, also used by expire_unpaid_orders and the payment.failed webhook) credits it back once.

alter table public.orders
  add column wallet_paise int not null default 0,
  add constraint orders_wallet_paise check (wallet_paise between 0 and total_paise);

-- At most one debit and one refund per order, whatever retries happen.
create unique index wallet_order_payment_once on public.wallet_transactions (order_id) where reason = 'order_payment';
create unique index wallet_order_refund_once on public.wallet_transactions (order_id) where reason = 'order_refund';

-- place_order from 20261221120000_instant_delivery.sql (instant branch, promised_by, stock locking unchanged) plus the
-- wallet step, the 'wallet' payment method and wallet_paise / payment_status in the result.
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
begin
  -- Product rows are locked in id order so two checkouts can never deadlock or oversell.
  select array_agg(l ->> 'product_id' order by l ->> 'product_id') into v_ids from jsonb_array_elements(p -> 'lines') l;
  perform 1 from public.products where id = any (v_ids) order by id for update;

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
    coupon_code, idempotency_key, status_history, promised_by, wallet_paise
  ) values (
    v_user, 'placed',
    jsonb_build_object('tag', v_addr.tag, 'name', v_addr.name, 'line1', v_addr.line1, 'line2', v_addr.line2,
                       'city', v_addr.city, 'pincode', v_addr.pincode, 'phone', v_addr.phone),
    v_slot.id, v_slot.label, v_date, v_method, coalesce((p ->> 'is_preorder')::boolean, false),
    case when v_method = 'wallet' then 'paid' when v_method = 'cod' then 'cod_due' else 'pending' end,
    (v_q ->> 'subtotal_paise')::int, (v_q ->> 'discount_paise')::int, (v_q ->> 'delivery_paise')::int,
    (v_q ->> 'handling_paise')::int, (v_q ->> 'rain_paise')::int, (v_q ->> 'total_paise')::int, (v_q ->> 'mrp_total_paise')::int,
    v_code, v_key, jsonb_build_array(jsonb_build_object('status', 'placed', 'at', now())),
    (p ->> 'promised_by')::timestamptz, v_wallet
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

-- cancel_order_tx from 20261213120500_orders_ops.sql plus the wallet refund. A wallet-only order becomes 'refunded'
-- (no provider refund to wait for). expire_unpaid_orders cancels through this function, so it refunds the wallet too.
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

  v_status := coalesce(p_payment_status, case when o.payment_method = 'wallet' then 'refunded' else o.payment_status end);
  update public.products p set stock = p.stock + oi.qty
  from public.order_items oi where oi.order_id = o.id and oi.product_id = p.id;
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
