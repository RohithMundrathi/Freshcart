-- Live delivery tracking, built to spend Realtime messages only when someone is watching.
--   * Customers watching the tracking screen send a heartbeat (watch_order). Riders learn "watched" from the answer to their
--     location post and publish every few seconds only then; otherwise they just checkpoint (see functions/rider-location).
--   * Live positions travel as Realtime Broadcast on the private topic `order:<order id>`; only the order's owner (and admins)
--     may listen. Nothing but the Edge Function (service role) can publish.
--   * Every ~30 s the position is checkpointed to rider_locations (the state a customer sees first and after a reconnect)
--     and a 50 m arrival check sends one "arriving" notification.

alter table public.orders
  add column dest_lat double precision,
  add column dest_lng double precision,
  add column arrived_notified_at timestamptz;

-- ---------------------------------------------------------------- who is watching
-- A table of its own, not a column on orders: heartbeats every 30 s must not fire the orders realtime publication.
create table public.order_watch (
  order_id uuid primary key references public.orders (id) on delete cascade,
  watched_until timestamptz not null
);
alter table public.order_watch enable row level security;   -- no policies: only the functions below touch it

create function public.watch_order(p_order uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.orders where id = p_order and user_id = (select auth.uid())) then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  insert into public.order_watch (order_id, watched_until) values (p_order, now() + interval '45 seconds')
  on conflict (order_id) do update set watched_until = excluded.watched_until;
end $$;

-- ---------------------------------------------------------------- destination
-- Addresses carry no coordinates, so the customer's phone geocodes the address and reports it once for its own order.
create function public.set_order_destination(p_order uuid, p_lat double precision, p_lng double precision) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'BAD_COORDINATES';
  end if;
  -- First report wins, and only while the order is still open: nobody can move the pin later.
  update public.orders set dest_lat = p_lat, dest_lng = p_lng
  where id = p_order and user_id = (select auth.uid()) and dest_lat is null and status not in ('delivered', 'cancelled');
end $$;

-- ---------------------------------------------------------------- distance and checkpoint
-- Great-circle distance in metres. Plain trigonometry: one check per checkpoint does not justify installing PostGIS.
create function public.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision) returns double precision
language sql immutable parallel safe
as $$
  select 2 * 6371000 * asin(sqrt(
    sin(radians(lat2 - lat1) / 2) ^ 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2))
$$;

-- Called by the rider-location Edge Function (service role) at most every ~30 s per order. The upsert refuses a second write
-- inside 25 s, so a buggy or hostile client cannot turn it into a write storm. Returns whether the rider is within 50 m.
create function public.update_rider_checkpoint(p_order uuid, p_lat double precision, p_lng double precision) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  o record;
  v_dist double precision;
  v_first boolean := false;
begin
  insert into public.rider_locations (order_id, lat, lng, recorded_at) values (p_order, p_lat, p_lng, now())
  on conflict (order_id) do update set lat = excluded.lat, lng = excluded.lng, recorded_at = excluded.recorded_at
  where public.rider_locations.recorded_at < now() - interval '25 seconds';

  select user_id, public_id, dest_lat, dest_lng, arrived_notified_at into o from public.orders where id = p_order;
  if o.dest_lat is null then return jsonb_build_object('arrived', false, 'distance_m', null); end if;

  v_dist := public.distance_m(p_lat, p_lng, o.dest_lat, o.dest_lng);
  if v_dist <= 50 then
    update public.orders set arrived_notified_at = now() where id = p_order and arrived_notified_at is null;
    v_first := found;   -- true only for the call that flipped it, so the notification goes out once
    if v_first then
      insert into public.notifications (user_id, kind, title, body, data)
      values (o.user_id, 'arrival', 'Your delivery is arriving', o.public_id || ': your delivery partner is almost at your door.',
              jsonb_build_object('order_id', p_order));
    end if;
  end if;
  return jsonb_build_object('arrived', v_dist <= 50, 'distance_m', round(v_dist));
end $$;

-- ---------------------------------------------------------------- who may call what
revoke execute on function public.watch_order(uuid) from public, anon;
grant execute on function public.watch_order(uuid) to authenticated;
revoke execute on function public.set_order_destination(uuid, double precision, double precision) from public, anon;
grant execute on function public.set_order_destination(uuid, double precision, double precision) to authenticated;
revoke execute on function public.update_rider_checkpoint(uuid, double precision, double precision) from public, anon, authenticated;
grant execute on function public.update_rider_checkpoint(uuid, double precision, double precision) to service_role;

-- ---------------------------------------------------------------- private order channels (Realtime Authorization)
-- Receive only. There is no INSERT policy: clients cannot publish, so a position on this topic always came from the function.
create policy "order owner receives live location" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and exists (select 1 from public.orders o where o.user_id = (select auth.uid()) and (select realtime.topic()) = 'order:' || o.id::text)
  );

create policy "admin receives live location" on realtime.messages
  for select to authenticated
  using (realtime.messages.extension = 'broadcast' and (select realtime.topic()) like 'order:%' and public.is_admin());
