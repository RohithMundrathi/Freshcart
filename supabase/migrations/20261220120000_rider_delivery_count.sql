-- riders.deliveries never moved: count each order as it is delivered, so the admin's rider cards stay true.

create function public.count_rider_delivery() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.riders set deliveries = deliveries + 1 where id = new.rider_id;
  return new;
end $$;

create trigger on_order_delivered after update of status on public.orders
  for each row
  when (new.status = 'delivered' and old.status is distinct from 'delivered' and new.rider_id is not null)
  execute function public.count_rider_delivery();

-- Orders delivered before this trigger existed (seeded counts are kept and added to).
update public.riders r
set deliveries = r.deliveries + d.n
from (select rider_id, count(*)::int as n from public.orders where status = 'delivered' and rider_id is not null group by rider_id) d
where d.rider_id = r.id;
