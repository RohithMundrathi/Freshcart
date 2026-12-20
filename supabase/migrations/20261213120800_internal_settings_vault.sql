-- Hosted Supabase refuses `alter database ... set app.*`, so the push trigger and call_edge_function could never be configured there.
-- internal_setting() reads Vault first (secrets named functions_url and internal_secret) and falls back to the app.* database
-- setting, which local dev still uses (seed.sql). Hosted projects set the values once, outside migrations so the secret stays out of git:
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1', 'functions_url');
--   select vault.create_secret('<same value as INTERNAL_WEBHOOK_SECRET>', 'internal_secret');
create extension if not exists supabase_vault;

create function public.internal_setting(p_name text) returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select decrypted_secret from vault.decrypted_secrets where name = p_name order by created_at desc limit 1),
    current_setting(case p_name when 'functions_url' then 'app.functions_url' else 'app.internal_secret' end, true)
  )
$$;

revoke execute on function public.internal_setting(text) from public, anon, authenticated;
grant execute on function public.internal_setting(text) to service_role;

create or replace function public.push_on_notification() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_url text := public.internal_setting('functions_url'); v_secret text := public.internal_setting('internal_secret');
begin
  if coalesce(v_url, '') <> '' and coalesce(v_secret, '') <> '' then
    begin
      perform net.http_post(
        url := v_url || '/send-push',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', v_secret),
        body := jsonb_build_object('type', 'INSERT', 'table', 'notifications', 'record', to_jsonb(new))
      );
    exception when others then null;
    end;
  end if;
  return new;
end $$;

create or replace function public.call_edge_function(p_name text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare v_url text := public.internal_setting('functions_url'); v_secret text := public.internal_setting('internal_secret');
begin
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then return; end if;
  perform net.http_post(
    url := v_url || '/' || p_name,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', v_secret),
    body := '{}'::jsonb
  );
end $$;
