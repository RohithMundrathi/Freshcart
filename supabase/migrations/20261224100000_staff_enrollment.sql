-- Invite-only authenticator enrollment for staff (audit #6). Anyone with a staff member's password or inbox could enrol
-- their own TOTP factor on an account that had none and reach aal2. Now a factor only counts if it was enrolled inside a
-- window that a super admin opened for that account (open_staff_enrollment), or before this migration (existing staff).

create function public.staff_factor_ok(p_user uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.mfa_factors f
    join auth.users u on u.id = f.user_id
    where f.user_id = p_user and f.factor_type = 'totp' and f.status = 'verified'
      and (
        f.created_at < timestamptz '2026-12-24 00:00:00+00'
        or (u.raw_app_meta_data ->> 'mfa_enroll_from' is not null
            and f.created_at between (u.raw_app_meta_data ->> 'mfa_enroll_from')::timestamptz
                                 and (u.raw_app_meta_data ->> 'mfa_enroll_until')::timestamptz)
      )
  )
$$;
revoke execute on function public.staff_factor_ok(uuid) from public, anon, authenticated;
grant execute on function public.staff_factor_ok(uuid) to service_role;

-- Opens a window for one staff account to enrol (or re-enrol, after the old factor was removed). Run it as the service role,
-- then give the person the go-ahead out of band. Closes by itself.
create function public.open_staff_enrollment(p_user uuid, p_hours int default 24) returns void
language sql security definer
set search_path = ''
as $$
  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('mfa_enroll_from', now(), 'mfa_enroll_until', now() + make_interval(hours => least(greatest(p_hours, 1), 72)))
  where id = p_user
$$;
revoke execute on function public.open_staff_enrollment(uuid, int) from public, anon, authenticated;
grant execute on function public.open_staff_enrollment(uuid, int) to service_role;

create or replace function public.is_admin() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (
      select 1 from auth.users u
      where u.id = (select auth.uid())
        and u.raw_app_meta_data ->> 'role' = 'admin'
        and (u.banned_until is null or u.banned_until < now())
        and u.deleted_at is null
        and public.staff_factor_ok(u.id)
    )
$$;
