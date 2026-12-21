begin;
select plan(5);

insert into public.app_settings default values on conflict (id) do nothing; -- seed.sql normally has it

-- Credit on: ₹75.
update public.app_settings set signup_credit_paise = 7500;
insert into auth.users (id, phone, raw_user_meta_data) values ('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', '919999900011', '{}');

select is((select count(*) from public.wallet_transactions where user_id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1' and reason = 'signup_bonus'), 1::bigint,
  'a new customer gets exactly one signup credit');
select is((select amount_paise from public.wallet_transactions where user_id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'), 7500,
  'the credit equals the admin setting');

select throws_ok(
  $$insert into public.wallet_transactions (user_id, amount_paise, reason) values ('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 7500, 'signup_bonus')$$,
  '23505', null, 'a second signup credit for the same account is refused');

-- Credit off.
update public.app_settings set signup_credit_paise = 0;
insert into auth.users (id, phone, raw_user_meta_data) values ('b2b2b2b2-b2b2-b2b2-b2b2-b2b2b2b2b2b2', '919999900012', '{}');
select is((select count(*) from public.wallet_transactions where user_id = 'b2b2b2b2-b2b2-b2b2-b2b2-b2b2b2b2b2b2'), 0::bigint,
  'a setting of 0 grants nothing');

-- Staff created with a role get nothing even when the credit is on.
update public.app_settings set signup_credit_paise = 7500;
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values ('c3c3c3c3-c3c3-c3c3-c3c3-c3c3c3c3c3c3', 'rider@example.com', '{"role":"rider"}', '{}');
select is((select count(*) from public.wallet_transactions where user_id = 'c3c3c3c3-c3c3-c3c3-c3c3-c3c3c3c3c3c3'), 0::bigint,
  'riders and admins created with a role get no signup credit');

select * from finish();
rollback;
