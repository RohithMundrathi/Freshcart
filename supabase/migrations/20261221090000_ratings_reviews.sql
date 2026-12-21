-- Ratings and reviews after delivery, like Swiggy/Zomato: the order, the delivery partner and each item (optional).
-- Product reviews already exist (public.reviews, insert/update only after delivery). This adds order + rider ratings and
-- keeps the shown averages true. Averages move incrementally so the seeded catalogue numbers are kept as the starting point.

-- ---------------------------------------------------------------- order + delivery partner rating (one per order)
alter table public.riders add column rating_count int not null default 0;

create table public.order_ratings (
  order_id uuid primary key references public.orders (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rider_id uuid references public.riders (id) on delete set null,   -- filled from the order, never from the client
  order_rating int not null check (order_rating between 1 and 5),
  rider_rating int check (rider_rating between 1 and 5),
  comment text check (char_length(comment) <= 500),
  created_at timestamptz not null default now()
);
create index on public.order_ratings (rider_id);

alter table public.order_ratings enable row level security;
create policy "admin full access" on public.order_ratings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "read own rating" on public.order_ratings for select to authenticated using (user_id = (select auth.uid()));
create policy "rate own delivered order" on public.order_ratings for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()) and o.status = 'delivered')
  );
-- No update or delete for customers: a rating is final, like the apps it copies.

-- The rider comes from the order, so a customer can't rate someone who didn't deliver to them.
create function public.order_rating_rider() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select o.rider_id into new.rider_id from public.orders o where o.id = new.order_id;
  if new.rider_id is null then new.rider_rating := null; end if;
  return new;
end $$;
create trigger order_rating_rider before insert on public.order_ratings for each row execute function public.order_rating_rider();

create function public.order_rating_rider_average() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.rider_id is not null and new.rider_rating is not null then
    update public.riders
    set rating = round((rating * rating_count + new.rider_rating)::numeric / (rating_count + 1), 1),
        rating_count = rating_count + 1
    where id = new.rider_id;
  end if;
  return new;
end $$;
create trigger order_rating_rider_average after insert on public.order_ratings for each row execute function public.order_rating_rider_average();

-- ---------------------------------------------------------------- product average from reviews
create function public.review_product_average() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.products
    set rating = round((rating * review_count + new.rating)::numeric / (review_count + 1), 1), review_count = review_count + 1
    where id = new.product_id;
  elsif tg_op = 'UPDATE' and new.rating <> old.rating then
    update public.products
    set rating = least(5, greatest(1, round((rating * greatest(review_count, 1) - old.rating + new.rating)::numeric / greatest(review_count, 1), 1)))
    where id = new.product_id;
  elsif tg_op = 'DELETE' then
    update public.products
    set rating = case when review_count <= 1 then 0 else round((rating * review_count - old.rating)::numeric / (review_count - 1), 1) end,
        review_count = greatest(review_count - 1, 0)
    where id = old.product_id;
  end if;
  return null;
end $$;
create trigger review_product_average after insert or update or delete on public.reviews
  for each row execute function public.review_product_average();
