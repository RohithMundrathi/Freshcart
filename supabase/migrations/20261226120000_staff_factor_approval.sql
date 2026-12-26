-- Staff second factor: approve one factor, and check the factor this session used (security audit 2026-12-26).
--
-- X-1c84242d17: an enrollment window counted every TOTP factor created inside it, and the window shows in the JWT. Whoever
-- held a staff member's password or inbox could watch for it and enrol their own factor first. Now opening a window also
-- issues a one-time setup code that a super admin hands over out of band; a factor counts only after the person who
-- enrolled it presents that code (approve_staff_factor, through the staff-enroll-confirm function). That approves
-- exactly one factor id and closes the window.
--
-- F-904af56386: staff_factor_ok asked whether the account had any approved factor, not whether this session reached aal2
-- with one. A factor added next to an approved one would have passed. It now checks auth.sessions.factor_id of the
-- session in the token.

create extension if not exists pgcrypto with schema extensions;

-- One-time setup codes. Service role only: the hash must never reach a client (app_metadata is in the JWT).
create table public.staff_enrollments (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code_hash bytea not null,
  expires_at timestamptz not null,
  attempts int not null default 0
);
alter table public.staff_enrollments enable row level security;
revoke all on public.staff_enrollments from public, anon, authenticated;

-- The factor that raised this session to aal2 is verified TOTP, and is either from before invite-only enrollment
-- (existing staff) or the one factor a setup code approved.
create function public.staff_factor_ok(p_user uuid, p_session uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.sessions s
    join auth.mfa_factors f on f.id = s.factor_id
    join auth.users u on u.id = f.user_id
    where s.id = p_session and s.user_id = p_user and f.user_id = p_user
      and f.factor_type = 'totp' and f.status = 'verified'
      and (f.created_at < timestamptz '2026-12-24 00:00:00+00' or f.id::text = u.raw_app_meta_data ->> 'mfa_factor_id')
  )
$$;
revoke execute on function public.staff_factor_ok(uuid, uuid) from public, anon, authenticated;
grant execute on function public.staff_factor_ok(uuid, uuid) to service_role;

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
        and public.staff_factor_ok(u.id, nullif((select auth.jwt()) ->> 'session_id', '')::uuid)
    )
$$;

-- The account-wide check is gone: nothing may ask "does this user have some approved factor" any more.
drop function public.staff_factor_ok(uuid);

-- Opens a window for one staff account to enrol, and returns its one-time setup code. Run it as the service role (SQL
-- editor) and give the code to the person in person or by phone, never by the email that a password reset reaches.
-- Reopening replaces the code and withdraws an earlier approval (a lost phone: delete the old factor first).
drop function public.open_staff_enrollment(uuid, int);
create function public.open_staff_enrollment(p_user uuid, p_hours int default 24) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_until timestamptz := now() + make_interval(hours => least(greatest(p_hours, 1), 72));
  v_code text := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 100000000)::text, 8, '0');
begin
  update auth.users
  set raw_app_meta_data = (coalesce(raw_app_meta_data, '{}'::jsonb) - 'mfa_factor_id')
    || jsonb_build_object('mfa_enroll_from', now(), 'mfa_enroll_until', v_until)
  where id = p_user;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  insert into public.staff_enrollments (user_id, code_hash, expires_at)
  values (p_user, extensions.digest(v_code, 'sha256'), v_until)
  on conflict (user_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0;
  return v_code;
end $$;
revoke execute on function public.open_staff_enrollment(uuid, int) from public, anon, authenticated;
grant execute on function public.open_staff_enrollment(uuid, int) to service_role;

-- Approves the factor this session used, if it was enrolled inside the open window and the setup code matches. Five
-- wrong codes end the window. Returns APPROVED, NO_WINDOW, NO_FACTOR, BAD_CODE or TOO_MANY.
create function public.approve_staff_factor(p_user uuid, p_session uuid, p_code text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  e public.staff_enrollments;
  v_factor uuid;
begin
  select * into e from public.staff_enrollments where user_id = p_user for update;
  if not found or e.expires_at < now() then return 'NO_WINDOW'; end if;
  if e.attempts >= 5 then
    delete from public.staff_enrollments where user_id = p_user;
    return 'TOO_MANY';
  end if;
  select f.id into v_factor
  from auth.sessions s
  join auth.mfa_factors f on f.id = s.factor_id
  join auth.users u on u.id = p_user
  where s.id = p_session and s.user_id = p_user and s.aal::text = 'aal2'
    and f.user_id = p_user and f.factor_type = 'totp' and f.status = 'verified'
    and f.created_at between (u.raw_app_meta_data ->> 'mfa_enroll_from')::timestamptz and e.expires_at;
  if v_factor is null then return 'NO_FACTOR'; end if;
  if extensions.digest(coalesce(p_code, ''), 'sha256') <> e.code_hash then
    update public.staff_enrollments set attempts = attempts + 1 where user_id = p_user;
    return 'BAD_CODE';
  end if;
  update auth.users
  set raw_app_meta_data = (raw_app_meta_data - 'mfa_enroll_from' - 'mfa_enroll_until') || jsonb_build_object('mfa_factor_id', v_factor)
  where id = p_user;
  delete from public.staff_enrollments where user_id = p_user;
  return 'APPROVED';
end $$;
revoke execute on function public.approve_staff_factor(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.approve_staff_factor(uuid, uuid, text) to service_role;

-- Staff who enrolled through a window before this migration keep access: approve the first verified factor made inside
-- their recorded window, and close it. shortcut: this trusts that nobody raced them; if in doubt, delete their factor
-- and open a new window, which issues a setup code.
with first_in_window as (
  select distinct on (f.user_id) f.user_id, f.id
  from auth.mfa_factors f
  join auth.users u on u.id = f.user_id
  where f.factor_type = 'totp' and f.status = 'verified' and f.created_at >= timestamptz '2026-12-24 00:00:00+00'
    and u.raw_app_meta_data ? 'mfa_enroll_from'
    and f.created_at between (u.raw_app_meta_data ->> 'mfa_enroll_from')::timestamptz and (u.raw_app_meta_data ->> 'mfa_enroll_until')::timestamptz
  order by f.user_id, f.created_at
)
update auth.users u
set raw_app_meta_data = (u.raw_app_meta_data - 'mfa_enroll_from' - 'mfa_enroll_until') || jsonb_build_object('mfa_factor_id', w.id)
from first_in_window w
where u.id = w.user_id and not (u.raw_app_meta_data ? 'mfa_factor_id');
