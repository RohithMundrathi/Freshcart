-- Product ratings come only from real reviews. The catalogue seed gave every product a made-up rating and count
-- (e.g. Tomato 4.6 from 1,284), and the old trigger added real reviews on top of those figures and accumulated rounding
-- error. Now: recount every product from public.reviews once, and the trigger recounts the changed product exactly
-- (the unique (product_id, user_id) index makes this a cheap lookup). No reviews = rating 0, review_count 0 ("New").

create or replace function public.review_product_average() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_product text := coalesce(new.product_id, old.product_id);
begin
  update public.products p
  set rating = coalesce((select round(avg(r.rating)::numeric, 1) from public.reviews r where r.product_id = v_product), 0),
      review_count = (select count(*) from public.reviews r where r.product_id = v_product)
  where p.id = v_product;
  -- A review moved to another product (admin edit): recount the old one too.
  if tg_op = 'UPDATE' and old.product_id <> new.product_id then
    update public.products p
    set rating = coalesce((select round(avg(r.rating)::numeric, 1) from public.reviews r where r.product_id = old.product_id), 0),
        review_count = (select count(*) from public.reviews r where r.product_id = old.product_id)
    where p.id = old.product_id;
  end if;
  return null;
end $$;

update public.products p
set rating = coalesce(x.avg_rating, 0), review_count = coalesce(x.n, 0)
from (select pr.id, round(avg(r.rating)::numeric, 1) as avg_rating, count(r.id)::int as n
      from public.products pr left join public.reviews r on r.product_id = pr.id group by pr.id) x
where x.id = p.id;
