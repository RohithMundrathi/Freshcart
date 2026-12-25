-- Price history (20261225090000_product_prices.sql). Runs on the seeded catalog (tomato: Rs 40, MRP Rs 52).
begin;
select plan(6);

select is((select count(*) from public.product_prices where valid_to is null),
          (select count(*) from public.products), 'every product starts with one current price');

update public.products set price_paise = 4500 where id = 'tomato';
select is((select price_paise from public.product_prices where product_id = 'tomato' and valid_to is null), 4500,
          'a price change becomes the current price');
select is((select count(*)::int from public.product_prices where product_id = 'tomato' and valid_to is not null), 1,
          'the old price is kept, closed');

update public.products set price_paise = 4500, name = name where id = 'tomato';
select is((select count(*)::int from public.product_prices where product_id = 'tomato'), 2, 'a save with the same price adds nothing');

update public.products set mrp_paise = 6000 where id = 'tomato';
select is((select mrp_paise from public.product_prices where product_id = 'tomato' and valid_to is null), 6000, 'an MRP change is recorded too');

set local role authenticated;
select is((select count(*)::int from public.product_prices), 0, 'customers cannot read the price history');
reset role;

select * from finish();
rollback;
