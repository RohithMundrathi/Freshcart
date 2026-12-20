-- Realtime publication, order-status notifications and the cron job functions. Uses the seeded catalog.
begin;
select plan(26);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@test.dev');

-- ---------------------------------------------------------------- realtime and cron are wired up
select is((select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
           and tablename in ('orders', 'rider_locations', 'notifications', 'support_messages', 'service_status')), 5::bigint,
  'the five tables are in the realtime publication');
select is((select count(*) from cron.job where jobname in ('service-hours', 'expire-unpaid-orders', 'prune-rider-locations', 'refresh-popularity', 'weather-check')), 5::bigint,
  'the five cron jobs are scheduled');

-- ---------------------------------------------------------------- order status -> notification
create temp table o (id uuid, n int);
with ins as (
  insert into public.orders (user_id, status, address, slot_label, slot_date, payment_method, payment_status, subtotal_paise, total_paise, placed_at)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'placed', '{}', '7-9 AM', current_date, 'upi', 'paid', 1000, 1000, now())
  returning id)
insert into o (id) select id from ins;
update public.orders set status = 'out_for_delivery' where id = (select id from o);
select is((select title from public.notifications where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and data ->> 'order_id' = (select id::text from o) order by created_at desc limit 1),
  'Out for delivery', 'a status change inserts a notification');
select is((select deep_link from public.notifications where data ->> 'order_id' = (select id::text from o) limit 1),
  '/tracking/' || (select public_id from public.orders where id = (select id from o)), '... with a deep link to the tracking screen');
update public.orders set status = 'delivered' where id = (select id from o);
select is((select kind from public.notifications where title = 'Delivered' and data ->> 'order_id' = (select id::text from o)), 'delivery', 'delivered is a delivery notification');
update public.orders set subtotal_paise = 2000 where id = (select id from o);
select is((select count(*) from public.notifications where data ->> 'order_id' = (select id::text from o)), 2::bigint, 'changes that are not status changes do not notify');

insert into public.orders (id, user_id, status, address, slot_label, slot_date, payment_method, payment_status, subtotal_paise, total_paise)
values ('c0c0c0c0-c0c0-c0c0-c0c0-c0c0c0c0c0c0', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'placed', '{}', '7-9 AM', current_date, 'upi', 'pending', 1000, 1000);
update public.orders set status = 'cancelled', payment_status = 'failed' where id = 'c0c0c0c0-c0c0-c0c0-c0c0-c0c0c0c0c0c0';
select is((select title from public.notifications where data ->> 'order_id' = 'c0c0c0c0-c0c0-c0c0-c0c0-c0c0c0c0c0c0'), 'Payment failed', 'a failed payment says so');

-- ---------------------------------------------------------------- service hours (sync_service_mode)
update public.service_status set opens_at = '00:00', closes_at = '00:00:01';   -- effectively always closed
update public.service_status set mode = 'normal', in_hours = true, auto_closed = false;
select is(public.sync_service_mode(), 'closed', 'leaving opening hours closes the shop');
select is((select mode || '/' || auto_closed::text from public.service_status), 'closed/true', '... and marks it as an automatic closure');

update public.service_status set mode = 'normal';                                -- an admin opens late
select is(public.sync_service_mode(), 'unchanged', 'an admin override outside hours is not undone');
select is((select mode from public.service_status), 'normal', '... the mode stays normal');

update public.service_status set opens_at = '00:00', closes_at = '23:59:59', mode = 'closed', auto_closed = true, in_hours = false;
select is(public.sync_service_mode(), 'opened', 'reaching opening time reopens an automatic closure');
select is((select mode from public.service_status), 'normal', '... back to normal');

update public.service_status set mode = 'closed', auto_closed = false, in_hours = false;   -- an admin closed it on purpose
select is(public.sync_service_mode(), 'unchanged', 'a closure set by an admin is not reopened');

update public.service_status set mode = 'rain', auto_closed = false, in_hours = false;
select is(public.sync_service_mode(), 'unchanged', 'rain set by an admin is left alone at opening');
select is((select mode from public.service_status), 'rain', '... still rain');

-- ---------------------------------------------------------------- expire_unpaid_orders
insert into public.orders (id, user_id, status, address, slot_label, slot_date, payment_method, payment_status, subtotal_paise, total_paise, placed_at) values
  ('e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'placed', '{}', '7-9 AM', current_date, 'upi', 'pending', 1, 1, now() - interval '45 minutes'),
  ('e2e2e2e2-e2e2-e2e2-e2e2-e2e2e2e2e2e2', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'placed', '{}', '7-9 AM', current_date, 'upi', 'pending', 1, 1, now() - interval '5 minutes'),
  ('e3e3e3e3-e3e3-e3e3-e3e3-e3e3e3e3e3e3', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'placed', '{}', '7-9 AM', current_date, 'cod', 'pending', 1, 1, now() - interval '45 minutes'),
  ('e4e4e4e4-e4e4-e4e4-e4e4-e4e4e4e4e4e4', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'confirmed', '{}', '7-9 AM', current_date, 'upi', 'paid', 1, 1, now() - interval '45 minutes');
insert into public.order_items (order_id, product_id, name, unit, price_paise, qty)
values ('e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1', 'tomato', 'Tomato', 'kg', 4000, 2);
select is(public.expire_unpaid_orders(30), 1, 'one stale unpaid online order is expired');
select is((select status || '/' || payment_status from public.orders where id = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1'), 'cancelled/failed', '... cancelled with payment failed');
select is((select stock from public.products where id = 'tomato'), 44, '... and its stock is restored');
select is((select count(*) from public.orders where id in ('e2e2e2e2-e2e2-e2e2-e2e2-e2e2e2e2e2e2', 'e3e3e3e3-e3e3-e3e3-e3e3-e3e3e3e3e3e3', 'e4e4e4e4-e4e4-e4e4-e4e4-e4e4e4e4e4e4') and status <> 'cancelled'), 3::bigint,
  'recent, cash-on-delivery and paid orders are untouched');

-- ---------------------------------------------------------------- refresh_popularity
select is(public.refresh_popularity() >= 0, true, 'refresh_popularity runs');
select is((select popularity from public.products where id = 'potato'), 96, 'with no recent sales the starting popularity is kept');
insert into public.order_items (order_id, product_id, name, unit, price_paise, qty) values
  ('e2e2e2e2-e2e2-e2e2-e2e2-e2e2e2e2e2e2', 'tomato', 'Tomato', 'kg', 4000, 1), ('e2e2e2e2-e2e2-e2e2-e2e2-e2e2e2e2e2e2', 'potato', 'Potato', 'kg', 3000, 1),
  ('e4e4e4e4-e4e4-e4e4-e4e4-e4e4e4e4e4e4', 'tomato', 'Tomato', 'kg', 4000, 1);
select public.refresh_popularity();
select is((select popularity from public.products where id = 'tomato'), 100, 'the best seller is 100');
select is((select popularity from public.products where id = 'potato'), 50, 'others are scaled to it');
select is((select popularity from public.products where id = 'apple'), 0, 'unsold products drop to 0');

-- ---------------------------------------------------------------- permissions
set local role authenticated;
select throws_ok($$select public.expire_unpaid_orders(30)$$, '42501', 'permission denied for function expire_unpaid_orders', 'clients cannot run the job functions');

select * from finish();
rollback;
