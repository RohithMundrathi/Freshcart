-- Onboarding (screen 2) is shown once per account; the app sets this after the last slide.
-- Existing profiles update policy already lets a user change their own row.
alter table public.profiles add column onboarded boolean not null default false;
