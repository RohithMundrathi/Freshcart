-- Rate screen: the delivery partner can be rated on their own (before or after the order stars), and each item gets a
-- thumbs up or down. A rating stays final once given: customers may only fill a part they left empty.

-- ---------------------------------------------------------------- order_ratings: partial, fill-in-later
alter table public.order_ratings alter column order_rating drop not null;
alter table public.order_ratings add constraint order_ratings_something_rated check (order_rating is not null or rider_rating is not null);

create policy "complete own rating" on public.order_ratings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()) and o.status = 'delivered')
  );

-- Customers fill empty fields only: stars and comments already given can't be changed. Admins and the service role can.
create function public.order_rating_fill_only() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.is_admin() then return new; end if;
  if new.order_id <> old.order_id or new.user_id <> old.user_id
     or (old.order_rating is not null and new.order_rating is distinct from old.order_rating)
     or (old.rider_rating is not null and new.rider_rating is distinct from old.rider_rating)
     or (old.comment is not null and new.comment is distinct from old.comment) then
    raise exception 'RATING_FINAL' using errcode = '42501', hint = 'A rating can only be added to, not changed.';
  end if;
  return new;
end $$;
create trigger order_rating_fill_only before update on public.order_ratings for each row execute function public.order_rating_fill_only();

-- The rider still comes from the order on an update (a later delivery rating), so it can't be pointed at someone else.
drop trigger order_rating_rider on public.order_ratings;
create trigger order_rating_rider before insert or update on public.order_ratings for each row execute function public.order_rating_rider();

-- Rider average: count a rider rating once, whether it arrives with the insert or in a later update; an admin edit adjusts it.
create or replace function public.order_rating_rider_average() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.rider_id is null then return new; end if;
  if new.rider_rating is not null and (tg_op = 'INSERT' or old.rider_rating is null) then
    update public.riders
    set rating = round((rating * rating_count + new.rider_rating)::numeric / (rating_count + 1), 1), rating_count = rating_count + 1
    where id = new.rider_id;
  elsif tg_op = 'UPDATE' and old.rider_rating is not null and new.rider_rating is not null and new.rider_rating <> old.rider_rating then
    update public.riders
    set rating = least(5, greatest(1, round((rating * greatest(rating_count, 1) - old.rider_rating + new.rider_rating)::numeric / greatest(rating_count, 1), 1)))
    where id = new.rider_id;
  elsif tg_op = 'UPDATE' and old.rider_rating is not null and new.rider_rating is null then
    update public.riders
    set rating = case when rating_count <= 1 then 0 else round((rating * rating_count - old.rider_rating)::numeric / (rating_count - 1), 1) end,
        rating_count = greatest(rating_count - 1, 0)
    where id = new.rider_id;
  end if;
  return new;
end $$;
drop trigger order_rating_rider_average on public.order_ratings;
create trigger order_rating_rider_average after insert or update of rider_rating on public.order_ratings
  for each row execute function public.order_rating_rider_average();

-- ---------------------------------------------------------------- thumbs up / down per item (not product star reviews)
create table public.order_item_feedback (
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id text not null references public.products (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  liked boolean not null,
  created_at timestamptz not null default now(),
  primary key (order_id, product_id)
);
create index on public.order_item_feedback (product_id);

alter table public.order_item_feedback enable row level security;
grant select, insert, update, delete on public.order_item_feedback to authenticated;
create policy "admin full access" on public.order_item_feedback for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "read own feedback" on public.order_item_feedback for select to authenticated using (user_id = (select auth.uid()));
-- Own rows only, on a delivered order of yours, for a product that was in it.
create policy "give own feedback" on public.order_item_feedback for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.orders o join public.order_items i on i.order_id = o.id
      where o.id = order_item_feedback.order_id and o.user_id = (select auth.uid()) and o.status = 'delivered' and i.product_id = order_item_feedback.product_id
    )
  );
create policy "change own feedback" on public.order_item_feedback for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.orders o join public.order_items i on i.order_id = o.id
      where o.id = order_item_feedback.order_id and o.user_id = (select auth.uid()) and o.status = 'delivered' and i.product_id = order_item_feedback.product_id
    )
  );
create policy "clear own feedback" on public.order_item_feedback for delete to authenticated using (user_id = (select auth.uid()));
