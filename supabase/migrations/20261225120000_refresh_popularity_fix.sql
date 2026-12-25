-- refresh_popularity failed on every run ("column reference n is ambiguous"): its row-count variable had the same name
-- as the per-product order count in the query, so the 15-minute cron never updated products.popularity. Same function
-- as 20261213120600_realtime_jobs.sql with the variable renamed.
create or replace function public.refresh_popularity() returns int
language plpgsql security definer
set search_path = ''
as $$
declare v_rows int;
begin
  if not exists (
    select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
    where o.status <> 'cancelled' and o.placed_at > now() - interval '30 days' and oi.product_id is not null
  ) then return 0; end if;

  with s as (
    select oi.product_id, count(distinct oi.order_id) as n
    from public.order_items oi join public.orders o on o.id = oi.order_id
    where o.status <> 'cancelled' and o.placed_at > now() - interval '30 days' and oi.product_id is not null
    group by oi.product_id
  ), m as (select max(n) as mx from s),
  new as (
    select p.id, coalesce(round(100.0 * s.n / m.mx)::int, 0) as pop
    from public.products p cross join m left join s on s.product_id = p.id
  )
  update public.products p set popularity = new.pop from new where new.id = p.id and p.popularity is distinct from new.pop;
  get diagnostics v_rows = row_count;
  return v_rows;
end $$;
