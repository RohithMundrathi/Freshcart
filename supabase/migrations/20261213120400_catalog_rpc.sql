-- Catalog RPCs: search_products, search_suggestions, home_feed, product_detail.
-- All SECURITY INVOKER (RLS applies) except frequent_bundle, which must aggregate other users' orders and
-- returns product ids only. Money is paise. Product ids are the slugs.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------- search support
alter table public.products
  add column discount_pct int generated always as (
    case when mrp_paise > price_paise then round((mrp_paise - price_paise) * 100.0 / mrp_paise)::int else 0 end
  ) stored,
  add column search tsvector generated always as (
    to_tsvector('simple', name || ' ' || coalesce(description, '') || ' ' || coalesce(origin, ''))
  ) stored;

create index products_search_idx on public.products using gin (search);
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);

-- ---------------------------------------------------------------- helpers

-- One product as the app's card/detail object.
create function public.product_json(p public.products) returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'art', p.art, 'tint', p.tint, 'unit', p.unit,
    'price_paise', p.price_paise, 'mrp_paise', p.mrp_paise, 'discount_pct', p.discount_pct,
    'stock', p.stock, 'organic', p.organic, 'fresh', p.fresh, 'popularity', p.popularity,
    'tags', p.tags, 'origin', p.origin, 'description', p.description, 'quality', p.quality,
    'rating', p.rating, 'review_count', p.review_count, 'image_paths', p.image_paths,
    'categories', coalesce(
      (select array_agg(pc.category_id order by pc.category_id) from public.product_categories pc where pc.product_id = p.id),
      '{}')
  )
$$;

-- Active products for the given ids, as a JSON array in the order of `ids`.
create function public.product_cards(ids text[]) returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(public.product_json(p) order by array_position(ids, p.id)), '[]'::jsonb)
  from public.products p
  where p.id = any(ids) and p.is_active
$$;

-- ---------------------------------------------------------------- search_products
-- Rows are product_json objects (same shape as home_feed and product_detail); total_count is the match count before paging.
-- A page past the end returns no rows, so no total_count.

create function public.search_products(
  q text default null,
  category_slug text default null,
  organic boolean default false,
  in_stock boolean default false,
  min_discount int default 0,
  max_price_paise int default null,
  sort text default 'popular',
  page int default 1,
  page_size int default 20
) returns table (product jsonb, total_count bigint)
language sql stable
set search_path = ''
as $$
  with prm as (
    select nullif(btrim(q), '') as needle,
           greatest(coalesce(page, 1), 1) as pg,
           least(greatest(coalesce(page_size, 20), 1), 100) as sz
  ), pat as (
    -- Escape LIKE wildcards in what the user typed.
    select needle, pg, sz, replace(replace(replace(needle, '\', '\\'), '%', '\%'), '_', '\_') as esc from prm
  )
  select public.product_json(p) as product, count(*) over () as total_count
  from public.products p, pat
  where p.is_active
    and (
      pat.needle is null
      or p.search @@ websearch_to_tsquery('simple', pat.needle)               -- whole words in name/description/origin
      or p.name ilike pat.esc || '%'                                           -- prefix of the name
      or p.name ilike '% ' || pat.esc || '%'                                   -- prefix of a later word
      or extensions.similarity(p.name, pat.needle) > 0.3                       -- typos
      or exists (select 1 from public.product_categories pc where pc.product_id = p.id and pc.category_id ilike pat.esc || '%')
    )
    and (category_slug is null or category_slug = 'all'
         or exists (select 1 from public.product_categories pc where pc.product_id = p.id and pc.category_id = category_slug))
    and (not coalesce(search_products.organic, false) or p.organic)
    and (not coalesce(in_stock, false) or p.stock > 0)
    and p.discount_pct >= coalesce(min_discount, 0)
    and (max_price_paise is null or p.price_paise <= max_price_paise)
  order by
    case search_products.sort when 'price-asc' then p.price_paise end asc,
    case search_products.sort when 'price-desc' then p.price_paise end desc,
    case search_products.sort when 'rating' then p.rating end desc,
    case search_products.sort when 'discount' then p.discount_pct end desc,
    p.popularity desc, p.name
  limit (select sz from prm)
  offset (select (pg - 1) * sz from prm)
$$;

-- ---------------------------------------------------------------- search_suggestions

create function public.search_suggestions(q text)
returns table (id text, name text, art text, tint text, unit text, price_paise int)
language sql stable
set search_path = ''
as $$
  with pat as (
    select btrim(q) as needle, replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_') as esc
  )
  select p.id, p.name, p.art, p.tint, p.unit, p.price_paise
  from public.products p, pat
  where length(pat.needle) > 0
    and p.is_active
    and (p.name ilike pat.esc || '%' or p.name ilike '% ' || pat.esc || '%' or extensions.similarity(p.name, pat.needle) > 0.3)
  order by (p.name ilike pat.esc || '%') desc, extensions.similarity(p.name, pat.needle) desc, p.popularity desc, p.name
  limit 5
$$;

-- ---------------------------------------------------------------- frequent_bundle (SECURITY DEFINER, ids only)

-- Most-ordered in-stock product of the last 90 days plus the two products most often in the same orders
-- (each at least 3 orders together). NULL when there is not enough history; home_feed then uses the fixed bundle.
-- shortcut: scans 90 days of order_items on every call; cache it (materialized view + pg_cron) when order volume grows.
create function public.frequent_bundle() returns text[]
language sql stable security definer
set search_path = ''
as $$
  with recent as (
    select oi.order_id, oi.product_id
    from public.order_items oi
    join public.orders o on o.id = oi.order_id and o.status <> 'cancelled' and o.placed_at > now() - interval '90 days'
    join public.products p on p.id = oi.product_id and p.is_active and p.stock > 0
  ), anchor as (
    select product_id from recent group by product_id order by count(distinct order_id) desc, product_id limit 1
  ), partners as (
    select r.product_id
    from recent r
    join recent a on a.order_id = r.order_id and a.product_id = (select product_id from anchor)
    where r.product_id <> (select product_id from anchor)
    group by r.product_id
    having count(distinct r.order_id) >= 3
    order by count(distinct r.order_id) desc, r.product_id
    limit 2
  )
  select case when (select count(*) from partners) = 2
              then array(select product_id from anchor) || array(select product_id from partners)
         end
$$;
revoke execute on function public.frequent_bundle() from public;
grant execute on function public.frequent_bundle() to anon, authenticated;

-- ---------------------------------------------------------------- home_feed

create function public.home_feed() returns jsonb
language sql stable
set search_path = ''
as $$
  with act as (
    select id, name, popularity, tags, discount_pct, created_at from public.products where is_active
  ), popular as (
    select array_agg(id order by popularity desc, name) as ids
    from (select * from act order by popularity desc, name limit 6) s
  ), best as (
    select array_agg(id order by popularity desc, name) as ids
    from (select * from act where 'bestseller' = any(tags) order by popularity desc, name limit 10) s
  ), arr as (
    select array_agg(id order by created_at desc, popularity desc, name) as ids
    from (select * from act where 'arrival' = any(tags) order by created_at desc, popularity desc, name limit 10) s
  ), deals as (
    select array_agg(id order by discount_pct desc, popularity desc, name) as ids
    from (select * from act where 'deal' = any(tags) order by discount_pct desc, popularity desc, name limit 10) s
  ), fb as (
    select public.frequent_bundle() as ids
  )
  select jsonb_build_object(
    'categories', coalesce((select jsonb_agg(to_jsonb(c) order by c.sort) from public.categories c), '[]'::jsonb),
    'popular', public.product_cards((select ids from popular)),
    'bestsellers', public.product_cards((select ids from best)),
    'arrivals', public.product_cards((select ids from arr)),
    'deals', public.product_cards((select ids from deals)),
    -- Fixed fallback mirrors HOME.bundle in the app (Tomato, Onion, Coriander, Rs 10 off).
    'bundle', jsonb_build_object(
      'source', case when (select ids from fb) is null then 'fixed' else 'orders' end,
      'discount_paise', 1000,
      'products', public.product_cards(coalesce((select ids from fb), array['tomato', 'onion', 'coriander']))
    ),
    'service_status', (select to_jsonb(s) - 'id' from public.service_status s limit 1)
  )
$$;

-- ---------------------------------------------------------------- product_detail

-- NULL when the slug does not exist or the product is inactive.
create function public.product_detail(slug text) returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'product', public.product_json(p),
    'related', public.product_cards((
      select array_agg(x.id order by x.shared desc, x.popularity desc, x.name)
      from (
        select p2.id, p2.popularity, p2.name, count(*) as shared
        from public.product_categories a
        join public.product_categories b on b.category_id = a.category_id and b.product_id <> a.product_id
        join public.products p2 on p2.id = b.product_id and p2.is_active
        where a.product_id = p.id
        group by p2.id, p2.popularity, p2.name
        order by shared desc, p2.popularity desc, p2.name
        limit 6
      ) x
    )),
    -- Share of reviews per star, 5 down to 1.
    'histogram', (
      select jsonb_agg(h.pct order by h.star desc)
      from (
        select s.star,
               case when t.n = 0 then 0
                    else round(100.0 * (select count(*) from public.reviews r where r.product_id = p.id and r.rating = s.star) / t.n)::int
               end as pct
        from generate_series(1, 5) as s(star),
             (select count(*) as n from public.reviews where product_id = p.id) t
      ) h
    ),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'author_name', r.author_name, 'rating', r.rating, 'body', r.body, 'created_at', r.created_at)
                       order by r.created_at desc)
      from (select * from public.reviews where product_id = p.id order by created_at desc limit 10) r
    ), '[]'::jsonb)
  )
  from public.products p
  where p.id = slug and p.is_active
$$;
