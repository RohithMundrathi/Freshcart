-- Staff access through PostgREST, Storage and Realtime follows the role table (security audit 2026-12-26, findings
-- X-ed1c8226b6 and X-4f34a6374c). Until now every "admin full access" policy used is_admin() alone, which ignores
-- app_metadata.app_role, so a support, finance or inventory login could read every customer's data and write prices,
-- coupons, fees, service mode and order payment state directly, around the role checks of the edge functions.
--
-- 1. Staff policies are SELECT only. Every staff write goes through an edge function, which runs as the service role
--    (bypasses RLS) after its own STAFF check (supabase/functions/_shared/staff.ts). Nothing writes these tables with a
--    staff token: the admin web app has no direct insert, update, delete or RPC (freshkart-admin/CLAUDE.md, rule 3).
-- 2. Reads are scoped by role with staff_can(), which mirrors the view column of PERMISSIONS in
--    freshkart-admin/src/lib/rbac.ts. Catalogue and settings tables stay readable by every staff role.
-- 3. Write grants that no client policy uses are revoked on the catalogue and settings tables.

-- Which staff roles can read which area. Mirrors the role resolution of _shared/auth.ts (a missing or empty app_role is
-- super_admin, the legacy admin) and the view column of PERMISSIONS in freshkart-admin/src/lib/rbac.ts: keep all three
-- in step. Reads auth.users, like is_admin(), so a role change counts at once, not at token expiry.
create or replace function public.staff_can(p_area text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.is_admin()
    and coalesce(nullif((select u.raw_app_meta_data ->> 'app_role' from auth.users u where u.id = (select auth.uid())), ''), 'super_admin')
      = any (case p_area
        -- Orders, riders, customers and refunds (rbac.ts: orders and refunds are viewable by all but inventory).
        when 'orders' then array['super_admin', 'operations', 'support', 'finance']
        when 'offers' then array['super_admin', 'operations']
        when 'support' then array['super_admin', 'support']
        else array['super_admin']
      end)
$$;
revoke execute on function public.staff_can(text) from public, anon;
grant execute on function public.staff_can(text) to authenticated, service_role;

-- ---------------------------------------------------------------- drop the old read-write staff policies

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'addresses', 'categories', 'products', 'product_categories', 'orders', 'order_items',
    'rider_locations', 'reviews', 'wishlist_items', 'cart_items', 'coupons', 'delivery_slots',
    'service_status', 'app_settings', 'faqs', 'notifications', 'support_threads', 'support_messages',
    'riders', 'coupon_redemptions', 'rain_suggestions', 'order_ratings', 'wallet_transactions', 'order_item_feedback'
  ] loop
    execute format('drop policy if exists "admin full access" on public.%I', t);
  end loop;
end $$;
drop policy if exists "admin select" on public.order_item_refunds;

-- ---------------------------------------------------------------- staff read, by area

do $$
declare t text;
begin
  -- Catalogue and settings: every staff role (the dashboard and navigation of every role read them).
  foreach t in array array['categories', 'products', 'product_categories', 'reviews', 'delivery_slots', 'service_status', 'app_settings', 'faqs'] loop
    execute format('create policy "staff read" on public.%I for select to authenticated using ((select public.is_admin()))', t);
  end loop;
  -- Customers, orders, riders, refunds and wallets: the roles that can view orders.
  foreach t in array array['profiles', 'addresses', 'orders', 'order_items', 'rider_locations', 'riders', 'order_ratings',
                           'order_item_feedback', 'order_item_refunds', 'wallet_transactions'] loop
    execute format('create policy "staff read" on public.%I for select to authenticated using ((select public.staff_can(''orders'')))', t);
  end loop;
  -- Coupons and service-mode suggestions: the roles that run offers and service modes.
  foreach t in array array['coupons', 'coupon_redemptions', 'rain_suggestions'] loop
    execute format('create policy "staff read" on public.%I for select to authenticated using ((select public.staff_can(''offers'')))', t);
  end loop;
  -- Support chats: the roles that answer them.
  foreach t in array array['support_threads', 'support_messages'] loop
    execute format('create policy "staff read" on public.%I for select to authenticated using ((select public.staff_can(''support'')))', t);
  end loop;
end $$;
-- notifications, cart_items and wishlist_items: no staff reader, so no staff policy.

-- ---------------------------------------------------------------- storage and realtime

-- Product photos are written only by edge functions (service role); the bucket is public for reading.
drop policy if exists "product-images admin write" on storage.objects;

drop policy if exists "invoices admin read" on storage.objects;
create policy "invoices staff read" on storage.objects for select to authenticated
  using (bucket_id = 'invoices' and (select public.staff_can('orders')));

drop policy if exists "admin receives live location" on realtime.messages;
create policy "staff receives live location" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and (select realtime.topic()) like 'order:%' and (select public.staff_can('orders')));

-- ---------------------------------------------------------------- write grants nobody uses

-- No customer policy writes these, and staff now write only through edge functions.
revoke insert, update, delete on
  public.categories, public.products, public.product_categories, public.coupons, public.delivery_slots,
  public.service_status, public.app_settings, public.faqs
from authenticated;
