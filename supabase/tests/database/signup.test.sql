begin;
select plan(4);

insert into auth.users (id, phone, raw_user_meta_data) values
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', '919999900001', '{}'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', null, '{"full_name":"Asha Rao"}');

select is((select phone from public.profiles where user_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd'), '+919999900001',
  'signup creates a profile with the phone in E.164');
select is((select name from public.profiles where user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'), 'Asha Rao',
  'signup copies the Google name into the profile');
select is((select count(*) from public.notifications where user_id = 'dddddddd-dddd-dddd-dddd-dddddddddddd'), 1::bigint,
  'signup inserts one welcome notification');
select is((select title from public.notifications where user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'), 'Welcome to FreshKart',
  'welcome notification has the expected title');

select * from finish();
rollback;
