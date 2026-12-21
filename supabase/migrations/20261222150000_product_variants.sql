-- Pack sizes: each pack is its own product row (own price, MRP and stock), linked to its siblings by variant_group.
-- The cart's pack dropdown swaps one product id for another, so pricing and place_order stay per product.
alter table public.products
  add column variant_group text null check (variant_group ~ '^[a-z0-9-]{1,40}$'),
  add column pack_label text null check (char_length(pack_label) between 1 and 20);

create index products_variant_group_idx on public.products (variant_group) where variant_group is not null;

-- Same as 20261213120400_catalog_rpc.sql plus variant_group and pack_label (search_products, home_feed and
-- product_detail all build their rows with it).
create or replace function public.product_json(p public.products) returns jsonb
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
      '{}'),
    'variant_group', p.variant_group, 'pack_label', p.pack_label
  )
$$;

-- coupons_public already carries type, value, cap_paise and dates (20261222140000_coupon_admin.sql); nothing to add here.
