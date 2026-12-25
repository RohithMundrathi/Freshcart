-- Inventory per store (20261225100000_inventory.sql) and product families (20261225110000_product_families.sql).
-- Runs on the seeded catalog (tomato: Rs 40, stock 42; slots s1-s6).
begin;
select plan(13);

insert into auth.users (id, email) values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'c@test.dev');
insert into public.addresses (id, user_id, name, line1, line2, city, pincode, phone) values
  ('c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'C', 'Flat 3', 'Madhapur', 'Hyderabad', '500081', '3');
create function pg_temp.po(p_key text, p_qty int) returns jsonb language sql as $$
  select jsonb_build_object(
    'user_id', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'idempotency_key', p_key,
    'address_id', 'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1', 'slot_id', 's3', 'slot_date', (current_date + 1)::text,
    'payment_method', 'cod', 'is_preorder', false, 'coupon_code', null,
    'quote', jsonb_build_object('subtotal_paise', p_qty * 4000, 'discount_paise', 0, 'delivery_paise', 2500, 'handling_paise', 500,
                                'rain_paise', 0, 'total_paise', p_qty * 4000 + 3000, 'mrp_total_paise', p_qty * 5200),
    'lines', jsonb_build_array(jsonb_build_object('product_id', 'tomato', 'qty', p_qty, 'price_paise', 4000)))
$$;
create function pg_temp.on_hand(p text) returns int language sql as $$
  select on_hand from public.inventory where product_id = p and store_id = 'main'
$$;
create temp table o (id uuid);

-- ---------------------------------------------------------------- backfill
select is((select count(*) from public.inventory where store_id = 'main'), (select count(*) from public.products),
          'every product has stock in the main store');
select is(pg_temp.on_hand('tomato'), (select stock from public.products where id = 'tomato'), 'inventory starts equal to products.stock');

-- ---------------------------------------------------------------- orders take and return stock in inventory
insert into o select (public.place_order(pg_temp.po('inv1', 3)) ->> 'order_id')::uuid;
select is(pg_temp.on_hand('tomato'), 39, 'place_order takes stock from inventory');
select is((select stock from public.products where id = 'tomato'), 39, '... and products.stock follows');
select is((select store_id from public.orders where id = (select id from o)), 'main', 'the order records its store');

update public.inventory set on_hand = 1 where product_id = 'tomato' and store_id = 'main';
select throws_ok($$select public.place_order(pg_temp.po('inv2', 2))$$, 'P0001', 'OUT_OF_STOCK:tomato', 'inventory decides what can be sold');
select is((select stock from public.products where id = 'tomato'), 1, 'an inventory edit updates products.stock');

select is((public.cancel_order_tx((select id from o), 'Cancelled by you') ->> 'changed')::boolean, true, 'the order cancels');
select is(pg_temp.on_hand('tomato'), 4, '... and its stock goes back to its store');

-- ---------------------------------------------------------------- direct products.stock writes are passed on
update public.products set stock = 10 where id = 'tomato';
select is(pg_temp.on_hand('tomato'), 10, 'a direct products.stock write reaches inventory');

insert into public.products (id, name, unit, price_paise, mrp_paise, stock, variant_group, pack_label)
values ('tomato-5kg', 'Tomato', 'kg', 18000, 22000, 7, 'tomato-packs', '5 kg');
select is(pg_temp.on_hand('tomato-5kg'), 7, 'a new product gets its opening stock in the default store');

-- ---------------------------------------------------------------- families
select is((select name from public.product_families where id = 'tomato-packs'), 'Tomato', 'a new pack group becomes a family');
select throws_ok($$delete from public.product_families where id = 'tomato-packs'$$, '23503', null, 'a family with packs cannot be deleted');

select * from finish();
rollback;
