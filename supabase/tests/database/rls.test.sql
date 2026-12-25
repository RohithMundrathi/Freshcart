-- Run with: npx supabase test db   (needs the local stack / Docker)
begin;
select plan(31);

-- ---------------------------------------------------------------- seed (as postgres, bypasses RLS)
-- Clear what seed.sql loaded so the counts below are exact (rolled back at the end).
delete from public.products;
delete from public.categories;
delete from public.coupons;
delete from public.service_status;
delete from public.app_settings;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@test.dev'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@test.dev');

insert into public.categories (id, label) values ('veg', 'Vegetables');
insert into public.products (id, name, unit, price_paise, mrp_paise, is_active) values
  ('tomato', 'Tomato', 'kg', 4000, 5200, true),
  ('retired', 'Retired', 'kg', 1000, 1000, false);
insert into public.coupons (code, title, detail, type, value, min_paise, active) values
  ('LIVE', 'Live', 'd', 'pct', 30, 19900, true),
  ('OLD', 'Old', 'd', 'pct', 30, 19900, false);
insert into public.service_status default values;
insert into public.app_settings default values;

insert into public.addresses (user_id, name, line1, city, pincode, phone) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'A', 'l1', 'Hyderabad', '500034', '1'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'B', 'l1', 'Hyderabad', '500034', '2');
insert into public.cart_items (user_id, product_id, qty) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'tomato', 1),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'tomato', 2);

insert into public.orders (id, user_id, status, address, slot_label, slot_date, payment_method, subtotal_paise, total_paise) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'delivered', '{}', '7-9 AM', current_date, 'upi', 4000, 4000),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'placed', '{}', '7-9 AM', current_date, 'upi', 4000, 4000);
insert into public.order_items (order_id, product_id, name, unit, price_paise, qty) values
  ('a0000000-0000-0000-0000-000000000001', 'tomato', 'Tomato', 'kg', 4000, 1),
  ('b0000000-0000-0000-0000-000000000001', 'tomato', 'Tomato', 'kg', 4000, 1);
insert into public.rider_locations (order_id, lat, lng) values
  ('a0000000-0000-0000-0000-000000000001', 17.4, 78.4),
  ('b0000000-0000-0000-0000-000000000001', 17.4, 78.4);
insert into public.notifications (user_id, kind, title, body) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'order', 'Hi', 'x');
insert into public.support_threads (id, user_id, subject) values
  ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'help');

-- ---------------------------------------------------------------- anon: catalog is public, nothing else
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select is((select count(*) from public.products), 1::bigint, 'anon: sees active products only');
select is((select count(*) from public.categories), 1::bigint, 'anon: reads categories');
select is((select count(*) from public.service_status), 1::bigint, 'anon: reads service_status');
select is((select count(*) from public.app_settings), 1::bigint, 'anon: reads app_settings');
select is((select count(*) from public.coupons_public), 1::bigint, 'anon: coupons_public shows active coupons only');
select throws_ok($$select * from public.coupons$$, '42501', 'permission denied for table coupons',
  'anon: cannot read the coupons table');
select throws_ok($$select * from public.cart_items$$, '42501', 'permission denied for table cart_items',
  'anon: cannot read carts');
select throws_ok(
  $$insert into public.orders (user_id, address, slot_label, slot_date, payment_method, subtotal_paise, total_paise)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '{}', '7-9 AM', current_date, 'upi', 1, 1)$$,
  '42501', 'permission denied for table orders', 'anon: cannot insert orders');

-- ---------------------------------------------------------------- user A: isolated from user B
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*) from public.cart_items), 1::bigint, 'A: sees only own cart');
select is((select count(*) from public.cart_items where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0::bigint,
  'A: cannot read B''s cart');
with u as (update public.cart_items set qty = 9 where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' returning 1)
  select is(count(*), 0::bigint, 'A: cannot update B''s cart') from u;
with d as (delete from public.cart_items where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' returning 1)
  select is(count(*), 0::bigint, 'A: cannot delete B''s cart') from d;
select throws_ok(
  $$insert into public.cart_items (user_id, product_id, qty) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'retired', 1)$$,
  '42501', 'new row violates row-level security policy for table "cart_items"', 'A: cannot add to B''s cart');

select is((select count(*) from public.addresses), 1::bigint, 'A: sees only own addresses');
with u as (update public.addresses set line1 = 'hacked' where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' returning 1)
  select is(count(*), 0::bigint, 'A: cannot update B''s address') from u;
select throws_ok(
  $$insert into public.addresses (user_id, name, line1, city, pincode, phone)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'x', 'x', 'x', 'x', 'x')$$,
  '42501', 'new row violates row-level security policy for table "addresses"', 'A: cannot add an address for B');

select is((select count(*) from public.orders), 1::bigint, 'A: sees only own orders');
with u as (update public.orders set status = 'cancelled' where id = 'a0000000-0000-0000-0000-000000000001' returning 1)
  select is(count(*), 0::bigint, 'A: cannot update even own order') from u;
select throws_ok(
  $$insert into public.orders (user_id, address, slot_label, slot_date, payment_method, subtotal_paise, total_paise)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '{}', '7-9 AM', current_date, 'upi', 1, 1)$$,
  '42501', 'new row violates row-level security policy for table "orders"', 'authenticated: cannot insert orders');
select throws_ok(
  $$insert into public.order_items (order_id, product_id, name, unit, price_paise, qty)
    values ('a0000000-0000-0000-0000-000000000001', 'tomato', 'Tomato', 'kg', 1, 1)$$,
  '42501', 'new row violates row-level security policy for table "order_items"', 'authenticated: cannot insert order_items');
select is((select count(*) from public.order_items), 1::bigint, 'A: sees only own order items');
select is((select count(*) from public.rider_locations), 1::bigint, 'A: sees rider location of own order only');
select is((select count(*) from public.coupons), 0::bigint, 'A: coupons table is admin-only');

-- reviews: only after a delivered order containing the product
select lives_ok(
  $$insert into public.reviews (product_id, user_id, rating) values ('tomato', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 5)$$,
  'A: can review a delivered product');
select throws_ok(
  $$insert into public.reviews (product_id, user_id, rating) values ('retired', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 5)$$,
  '42501', 'new row violates row-level security policy for table "reviews"', 'A: cannot review a product never delivered');
select throws_ok(
  $$insert into public.reviews (product_id, user_id, rating) values ('tomato', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 5)$$,
  '42501', 'new row violates row-level security policy for table "reviews"', 'A: cannot review as B');

-- notifications: read_at only
select throws_ok($$update public.notifications set title = 'changed'$$, '42501', 'notifications: only read_at can be changed',
  'A: cannot edit notification content');
select lives_ok($$update public.notifications set read_at = now()$$, 'A: can mark a notification read');

-- support: user messages only
select throws_ok(
  $$insert into public.support_messages (thread_id, user_id, sender, body)
    values ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'agent', 'x')$$,
  '42501', 'new row violates row-level security policy for table "support_messages"', 'A: cannot post as agent');
-- Customers write only through the support-message Edge Function (20261223090000_support_chat.sql), so a bot reply
-- can't be forged and the rate limit holds: even their own 'user' messages are refused when inserted directly.
select throws_ok(
  $$insert into public.support_messages (thread_id, user_id, sender, body)
    values ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'user', 'hello')$$,
  '42501', 'new row violates row-level security policy for table "support_messages"', 'A: cannot post directly, even as user');

-- ---------------------------------------------------------------- admin: app_metadata.role = admin
reset role;
select set_config('request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated","app_metadata":{"role":"admin"}}', true);
set local role authenticated;

select is((select count(*) from public.orders), 2::bigint, 'admin: sees every order');

select * from finish();
rollback;
