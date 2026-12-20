-- Product images, riders, opening hours on service_status, demo-friendly reviews, and storage buckets.

-- ---------------------------------------------------------------- column changes
alter table public.products add column image_paths text[] not null default '{}'; -- object paths in bucket product-images

-- Store hours belong with the live service state; move them off app_settings (no other readers yet).
alter table public.app_settings drop column opens_at, drop column closes_at;
alter table public.service_status
  add column opens_at time not null default '06:00',
  add column closes_at time not null default '23:00',
  add column last_order_at time not null default '21:30';

-- Seeded demo reviews have no account behind them. The unique (product_id, user_id) allows many NULLs.
alter table public.reviews alter column user_id drop not null;

-- ---------------------------------------------------------------- riders
create table public.riders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  rating numeric(2, 1) not null default 0,
  vehicle text,
  phone text,
  deliveries int not null default 0
);
alter table public.orders add column rider_id uuid references public.riders (id) on delete set null;
create index on public.orders (rider_id);

alter table public.riders enable row level security;
grant select, insert, update, delete on public.riders to authenticated;
create policy "admin full access" on public.riders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- A customer sees only the rider assigned to one of their own orders.
create policy "rider of own order" on public.riders for select to authenticated
  using (exists (select 1 from public.orders o where o.rider_id = riders.id and o.user_id = (select auth.uid())));

-- ---------------------------------------------------------------- buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', true, 2097152, array['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('invoices', 'invoices', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Object names: avatars -> {uid}/<file>, invoices -> {uid}/{order_id}.pdf (the bucket is the first path segment).

-- product-images: public read, admin write
create policy "product-images public read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'product-images');
create policy "product-images admin write" on storage.objects
  for all to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

-- avatars: public read, each user writes only under their own uid folder
create policy "avatars public read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'avatars');
create policy "avatars own insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars own update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars own delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- invoices: private. Owner may read (so they can request a signed URL); only the service role writes.
create policy "invoices own read" on storage.objects
  for select to authenticated
  using (bucket_id = 'invoices' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "invoices admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'invoices' and public.is_admin());
