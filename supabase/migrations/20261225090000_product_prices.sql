-- Price history. products.price_paise / mrp_paise stay the current price that every read and place_order use; each
-- change is also kept here (never overwritten), so staff can see what a product cost at any moment, when it changed,
-- and roll a mistake back. Triggers record it, so admin edits, new products and SQL changes are all covered.
create table public.product_prices (
  id bigint generated always as identity primary key,
  product_id text not null references public.products (id) on delete cascade,
  price_paise int not null check (price_paise >= 0),
  mrp_paise int not null check (mrp_paise >= 0),
  valid_from timestamptz not null default now(),
  valid_to timestamptz,
  check (valid_to is null or valid_to >= valid_from)
);

-- One current price per product; history newest first.
create unique index product_prices_current_idx on public.product_prices (product_id) where valid_to is null;
create index product_prices_history_idx on public.product_prices (product_id, valid_from desc);

create function public.record_product_price() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.product_prices set valid_to = now() where product_id = new.id and valid_to is null;
  insert into public.product_prices (product_id, price_paise, mrp_paise) values (new.id, new.price_paise, new.mrp_paise);
  return null;
end $$;

revoke execute on function public.record_product_price() from public, anon, authenticated;

create trigger products_record_price_insert
  after insert on public.products
  for each row execute function public.record_product_price();

-- A save that leaves price and MRP as they were is not a change.
create trigger products_record_price_update
  after update of price_paise, mrp_paise on public.products
  for each row
  when (old.price_paise is distinct from new.price_paise or old.mrp_paise is distinct from new.mrp_paise)
  execute function public.record_product_price();

-- Today's prices are the starting point of the history.
insert into public.product_prices (product_id, price_paise, mrp_paise)
select id, price_paise, mrp_paise from public.products;

-- Staff only: customers see the current price on products, never the history.
alter table public.product_prices enable row level security;
grant select on public.product_prices to authenticated;
create policy "admin read price history" on public.product_prices for select to authenticated using ((select public.is_admin()));
