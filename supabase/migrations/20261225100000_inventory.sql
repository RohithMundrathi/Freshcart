-- Inventory: stock per product per store, the single source of truth. products.stock stays as the total across
-- stores, kept in step by a trigger, so every existing read (catalogue, cart quote, reorder, admin, app) is unchanged.
-- place_order and cancel_order_tx now take and return stock here; orders remember their store.

create table public.stores (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index stores_one_default_idx on public.stores (is_default) where is_default;
insert into public.stores (id, name, is_default) values ('main', 'FreshKart main store', true);

-- The store orders are fulfilled from until stores are chosen per address.
create function public.default_store() returns text
language sql stable
set search_path = ''
as $$ select id from public.stores where is_default $$;

create table public.inventory (
  product_id text not null references public.products (id) on delete cascade,
  store_id text not null references public.stores (id),
  on_hand int not null default 0 check (on_hand >= 0),
  updated_at timestamptz not null default now(),
  primary key (product_id, store_id)
);
create index inventory_store_idx on public.inventory (store_id);

insert into public.inventory (product_id, store_id, on_hand) select id, 'main', stock from public.products;

-- Existing orders all came from the one store (a constant default fills them without rewriting or firing triggers).
alter table public.orders add column store_id text not null default 'main' references public.stores (id);

-- inventory -> products.stock. The flag stops the two triggers below from feeding each other.
create function public.sync_product_stock() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_id text := coalesce(new.product_id, old.product_id);
begin
  if current_setting('freshkart.stock_sync', true) = 'on' then return null; end if;
  perform set_config('freshkart.stock_sync', 'on', true);
  update public.products set stock = (select coalesce(sum(on_hand), 0) from public.inventory where product_id = v_id) where id = v_id;
  perform set_config('freshkart.stock_sync', 'off', true);
  return null;
end $$;

create trigger inventory_sync_product_stock
  after insert or update or delete on public.inventory
  for each row execute function public.sync_product_stock();

-- Lock order everywhere: products rows, then inventory rows (place_order, cancel_order_tx and this trigger all do).
-- products.stock written directly (an old function version during a deploy, an admin SQL edit): pass the change on to
-- the default store, so inventory stays the truth whatever writes it. A new product gets its opening stock there too.
create function public.forward_product_stock() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if current_setting('freshkart.stock_sync', true) = 'on' then
    return case when tg_op = 'INSERT' then null else new end;
  end if;
  perform set_config('freshkart.stock_sync', 'on', true);
  if tg_op = 'INSERT' then
    insert into public.inventory (product_id, store_id, on_hand) values (new.id, public.default_store(), new.stock)
    on conflict (product_id, store_id) do nothing;
  elsif new.stock is distinct from old.stock then
    insert into public.inventory (product_id, store_id, on_hand) values (new.id, public.default_store(), new.stock - old.stock)
    on conflict (product_id, store_id) do update set on_hand = public.inventory.on_hand + excluded.on_hand, updated_at = now();
  end if;
  perform set_config('freshkart.stock_sync', 'off', true);
  return case when tg_op = 'INSERT' then null else new end;
end $$;

create trigger products_forward_stock_insert
  after insert on public.products
  for each row execute function public.forward_product_stock();
create trigger products_forward_stock_update
  before update of stock on public.products
  for each row execute function public.forward_product_stock();

revoke execute on function public.sync_product_stock() from public, anon, authenticated;
revoke execute on function public.forward_product_stock() from public, anon, authenticated;

-- Staff manage stock; customers keep reading products.stock as before.
alter table public.stores enable row level security;
alter table public.inventory enable row level security;
grant select on public.stores, public.inventory to authenticated;
create policy "admin read stores" on public.stores for select to authenticated using ((select public.is_admin()));
create policy "admin read inventory" on public.inventory for select to authenticated using ((select public.is_admin()));

-- Same as 20261221150000_wallet_spend.sql, except that stock is checked, locked and taken in inventory, and the order
-- records its store.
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
    coupon_code, idempotency_key, status_history, promised_by, wallet_paise, store_id
  ) values (
    v_user, 'placed',
    jsonb_build_object('tag', v_addr.tag, 'name', v_addr.name, 'line1', v_addr.line1, 'line2', v_addr.line2,
                       'city', v_addr.city, 'pincode', v_addr.pincode, 'phone', v_addr.phone),
    v_slot.id, v_slot.label, v_date, v_method, coalesce((p ->> 'is_preorder')::boolean, false),
    case when v_method = 'wallet' then 'paid' when v_method = 'cod' then 'cod_due' else 'pending' end,
    (v_q ->> 'subtotal_paise')::int, (v_q ->> 'discount_paise')::int, (v_q ->> 'delivery_paise')::int,
    (v_q ->> 'handling_paise')::int, (v_q ->> 'rain_paise')::int, (v_q ->> 'total_paise')::int, (v_q ->> 'mrp_total_paise')::int,
    v_code, v_key, jsonb_build_array(jsonb_build_object('status', 'placed', 'at', now())),
    (p ->> 'promised_by')::timestamptz, v_wallet, v_store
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
