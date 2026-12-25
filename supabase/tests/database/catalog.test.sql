-- Runs against the seeded catalog (supabase/seed.sql). Everything is rolled back at the end.
begin;
select plan(28);

insert into public.products (id, name, unit, price_paise, mrp_paise, is_active)
values ('ghost', 'Tomato Ghost', 'kg', 100, 100, false);

-- ---------------------------------------------------------------- search_products
select is((select max(total_count) from public.search_products(q => 'tom')), 1::bigint, 'search: prefix finds Tomato, hides inactive Tomato Ghost');
select is((select product ->> 'id' from public.search_products(q => 'tomto')), 'tomato', 'search: trigram similarity tolerates a typo');
select is((select count(*) from public.search_products(q => 'ghost')), 0::bigint, 'search: inactive products are never returned');
select is((select max(total_count) from public.search_products(category_slug => 'root')), 4::bigint, 'search: category filter');
select is((select max(total_count) from public.search_products(organic => true)), 4::bigint, 'search: organic filter');
select is((select max(total_count) from public.search_products(in_stock => true)), 14::bigint, 'search: in_stock drops Capsicum');
select is((select max(total_count) from public.search_products(max_price_paise => 3000)), 4::bigint, 'search: max price (Potato, Spinach, Lemon, Coriander at or under Rs 30)');
select is((select product ->> 'id' from public.search_products(sort => 'price-asc') limit 1), 'coriander', 'sort price-asc');
select is((select product ->> 'id' from public.search_products(sort => 'price-desc') limit 1), 'apple', 'sort price-desc');
-- Coriander, broccoli and lemon are all 25% off; coriander is the most popular of them (84 vs 80 vs 76 in the seed).
select is((select product ->> 'id' from public.search_products(sort => 'discount') limit 1), 'coriander', 'sort discount (ties by popularity)');
select is((select count(*) from public.search_products(page => 2, page_size => 5)), 5::bigint, 'paging returns page_size rows');
select is((select max(total_count) from public.search_products(page => 2, page_size => 5)), 15::bigint, 'total_count ignores paging');

-- ---------------------------------------------------------------- search_suggestions
select is((select id from public.search_suggestions('spin') limit 1), 'spinach', 'suggestions: best match first');
select is((select count(*) from public.search_suggestions('  ')), 0::bigint, 'suggestions: blank query returns nothing');

-- ---------------------------------------------------------------- home_feed
select is(jsonb_array_length(public.home_feed() -> 'categories'), 6, 'home: 6 categories');
select is(jsonb_array_length(public.home_feed() -> 'popular'), 6, 'home: top 6 popular');
select is(public.home_feed() -> 'popular' -> 0 ->> 'id', 'tomato', 'home: most popular first');
select is(public.home_feed() -> 'deals' -> 0 ->> 'id', 'broccoli', 'home: deals sorted by discount');
select is(public.home_feed() -> 'bundle' ->> 'source', 'fixed', 'home: fixed bundle without order history');
select is(jsonb_array_length(public.home_feed() -> 'bundle' -> 'products'), 3, 'home: fixed bundle has 3 products');
select is(public.home_feed() -> 'service_status' ->> 'mode', 'normal', 'home: service status included');

-- ---------------------------------------------------------------- product_detail
select is(public.product_detail('tomato') -> 'histogram' ->> 0, '67', 'detail: 5-star share (2 of 3 demo reviews)');
select is(jsonb_array_length(public.product_detail('tomato') -> 'reviews'), 3, 'detail: reviews');
select is(jsonb_array_length(public.product_detail('tomato') -> 'related'), 6, 'detail: 6 related products');
select is(public.product_detail('nope'), null::jsonb, 'detail: unknown slug returns null');

-- ---------------------------------------------------------------- anon can call the public RPCs
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is((select max(total_count) from public.search_products(q => 'tom')), 1::bigint, 'anon: can search');
reset role;

-- ---------------------------------------------------------------- bundle from order history
insert into auth.users (id, email) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@test.dev');
insert into public.orders (id, user_id, status, address, slot_label, slot_date, payment_method, subtotal_paise, total_paise)
select gen_random_uuid(), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'delivered', '{}', '7-9 AM', current_date, 'upi', 1, 1
from generate_series(1, 3);
insert into public.order_items (order_id, product_id, name, unit, price_paise, qty)
select o.id, p.id, p.name, p.unit, p.price_paise, 1
from public.orders o, public.products p
where p.id in ('potato', 'spinach', 'tomato');

select is(public.home_feed() -> 'bundle' ->> 'source', 'orders', 'home: bundle comes from order co-occurrence');
select is(
  (select array_agg(x ->> 'id' order by x ->> 'id') from jsonb_array_elements(public.home_feed() -> 'bundle' -> 'products') x),
  array['potato', 'spinach', 'tomato'],
  'home: bundle is the anchor plus its two most frequent partners');

select * from finish();
rollback;
