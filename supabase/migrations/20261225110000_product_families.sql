-- Product families: the item a customer thinks of ("Tomato"), parent of its pack sizes. Each products row stays one
-- sellable pack with its own price and stock, so carts, orders, wishlists and reviews keep pointing at the pack they
-- were for. products.variant_group becomes a real reference to the family instead of free text.
create table public.product_families (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

insert into public.product_families (id, name)
select variant_group, min(name) from public.products where variant_group is not null group by variant_group;

-- The admin screens set variant_group as before: a group that doesn't exist yet becomes a family, named after its first pack.
create function public.ensure_product_family() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.variant_group is not null then
    insert into public.product_families (id, name) values (new.variant_group, left(new.name, 80)) on conflict (id) do nothing;
  end if;
  return new;
end $$;

revoke execute on function public.ensure_product_family() from public, anon, authenticated;

create trigger products_ensure_family
  before insert or update of variant_group on public.products
  for each row execute function public.ensure_product_family();

-- Renaming a family's id carries its packs along; a family with packs can't be deleted out from under them.
alter table public.products
  add constraint products_variant_group_fkey foreign key (variant_group) references public.product_families (id) on update cascade;

alter table public.product_families enable row level security;
grant select on public.product_families to anon, authenticated;
create policy "public read families" on public.product_families for select to anon, authenticated using (true);
