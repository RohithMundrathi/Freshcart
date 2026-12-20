-- On signup (phone OTP or Google): create the profile and a welcome notification.

create function public.handle_new_user() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, name, phone, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    case when coalesce(new.phone, '') = '' then null else '+' || new.phone end,
    new.email
  )
  on conflict (user_id) do nothing;

  insert into public.notifications (user_id, kind, title, body)
  values (
    new.id,
    'offer',
    'Welcome to FreshKart',
    'Fresh from partner farms to your door. Use WELCOME50 for ₹50 off your first order above ₹149.'
  );

  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
