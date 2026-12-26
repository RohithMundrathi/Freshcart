-- The transactional order functions. Runs on the seeded catalog (tomato: Rs 40, stock 42; coupon FRESH30; slots s1-s6).
begin;
select plan(24);

insert into auth.users (id, email, phone_confirmed_at) values   -- coupons and wallet spend need a confirmed phone
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@test.dev', now()),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@test.dev', now());
insert into public.addresses (id, user_id, name, line1, line2, city, pincode, phone) values
  ('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'A', 'Flat 1', 'Banjara Hills', 'Hyderabad', '500034', '1'),
  ('b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'B', 'Flat 2', 'Gachibowli', 'Hyderabad', '500032', '2');
insert into public.cart_items values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'tomato', 2);

-- A payload as the place-order Edge Function builds it.
create function pg_temp.po(p_key text, p_qty int, p_price int, p_slot text, p_coupon text default 'FRESH30') returns jsonb language sql as $$
  select jsonb_build_object(
    'user_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'idempotency_key', p_key,
    'address_id', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'slot_id', p_slot, 'slot_date', (current_date + 1)::text,
    'payment_method', 'cod', 'is_preorder', false, 'coupon_code', p_coupon,
    'quote', jsonb_build_object('subtotal_paise', p_qty * p_price, 'discount_paise', 0, 'delivery_paise', 2500, 'handling_paise', 500,
                                'rain_paise', 0, 'total_paise', p_qty * p_price + 3000, 'mrp_total_paise', p_qty * 5200),
    'lines', jsonb_build_array(jsonb_build_object('product_id', 'tomato', 'qty', p_qty, 'price_paise', p_price)))
$$;
create temp table o1 (id uuid);
create temp table o2 (id uuid);

-- ---------------------------------------------------------------- place_order
insert into o1 select (public.place_order(pg_temp.po('k1', 2, 4000, 's3')) ->> 'order_id')::uuid;
select is((select stock from public.products where id = 'tomato'), 40, 'place_order decrements stock');
select is((select count(*) from public.orders where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 1::bigint, 'place_order inserts the order');
select is((select count(*) from public.order_items where order_id = (select id from o1)), 1::bigint, 'place_order inserts the items');
select is((select count(*) from public.cart_items where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 0::bigint, 'place_order clears the cart');
select is((select count(*) from public.coupon_redemptions where coupon_code = 'FRESH30' and released_at is null), 1::bigint, 'place_order records the coupon redemption');
select is((select payment_status from public.orders where id = (select id from o1)), 'cod_due', 'cash on delivery starts as cod_due');
select is((select address ->> 'line2' from public.orders where id = (select id from o1)), 'Banjara Hills', 'the address is snapshotted onto the order');

select is((public.place_order(pg_temp.po('k1', 2, 4000, 's3')) ->> 'existing')::boolean, true, 'the same idempotency key returns the existing order');
select is((select stock from public.products where id = 'tomato'), 40, '... and does not take stock twice');
select is((select count(*) from public.orders), 1::bigint, '... and does not create a second order');

select throws_ok($$select public.place_order(pg_temp.po('k9', 1000, 4000, 's3'))$$, 'P0001', 'OUT_OF_STOCK:tomato', 'cannot oversell');
select throws_ok($$select public.place_order(pg_temp.po('k9', 1, 1, 's3'))$$, 'P0001', 'PRICE_CHANGED:tomato', 'a stale price is refused');

update public.delivery_slots set capacity = 1 where id = 's5';
select lives_ok($$insert into o2 select (public.place_order(pg_temp.po('k2', 1, 4000, 's5')) ->> 'order_id')::uuid$$, 'the last place in a slot can be booked');
select throws_ok($$select public.place_order(pg_temp.po('k3', 1, 4000, 's5'))$$, 'P0001', 'SLOT_FULL', 'a full slot is refused');
select is((select stock from public.products where id = 'tomato'), 39, 'refused orders leave stock alone');

-- ---------------------------------------------------------------- cancel_order_tx
select is((public.cancel_order_tx((select id from o1), 'Cancelled by you') ->> 'changed')::boolean, true, 'cancel_order_tx cancels');
select is((select stock from public.products where id = 'tomato'), 41, '... restores stock');
select is((select count(*) from public.coupon_redemptions where coupon_code = 'FRESH30' and released_at is null), 1::bigint, '... releases the coupon (the other order keeps its own)');
select is((public.cancel_order_tx((select id from o1), 'again') ->> 'changed')::boolean, false, 'cancelling twice changes nothing');

-- ---------------------------------------------------------------- payment, status, rain
select is(public.mark_order_paid((select id from o2), 'pay_1'), 'paid', 'mark_order_paid marks paid');
select is(public.mark_order_paid((select id from o2), 'pay_1'), 'already_paid', '... and is idempotent');
select is((select status from public.orders where id = (select id from o2)), 'confirmed', '... and confirms the order');
select throws_ok($$select public.advance_order((select id from o2), 'placed', 'confirmed')$$, 'P0001', 'STATUS_CONFLICT:confirmed', 'advance_order refuses a stale status');

select is(public.notify_rain('Banjara Hills', 'Rain', 'Slower today') + public.notify_rain('Banjara Hills', 'Rain', 'Slower today'), 1, 'notify_rain reaches active customers in the area once');

select * from finish();
rollback;
