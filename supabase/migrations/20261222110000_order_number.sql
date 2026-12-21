-- Long, incremental order numbers customers read out to support ("ORDER #2500000000000123"), next to the short
-- public_id (FK-20484). Named order_no_seq because order_number_seq already feeds public_id.
create sequence public.order_no_seq start 2500000000000001;

alter table public.orders add column order_number bigint unique;

-- Existing orders get numbers in the order they were placed.
update public.orders o set order_number = n.num
from (select id, nextval('public.order_no_seq') as num from (select id from public.orders order by placed_at, id) s) n
where o.id = n.id;

alter table public.orders
  alter column order_number set default nextval('public.order_no_seq'),
  alter column order_number set not null;
alter sequence public.order_no_seq owned by public.orders.order_number;

-- The delivery fee that would have applied but was waived (order above the free-delivery amount, or a free-delivery
-- coupon), so the bill can show it struck through. Set by the place-order Edge Function right after the insert.
alter table public.orders add column delivery_fee_waived_paise int not null default 0 check (delivery_fee_waived_paise >= 0);

-- Orders already placed free: today's fee is the best record of what was waived.
update public.orders
set delivery_fee_waived_paise = (select delivery_fee_paise from public.app_settings)
where delivery_paise = 0 and subtotal_paise > 0;
