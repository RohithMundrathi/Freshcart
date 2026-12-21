-- Coupon cards in the app ("20% OFF", "Add ₹Y more to avail this offer", "Maximum discount: ₹cap") need the offer
-- itself, not just the title. Same view, same filter (active only), extra columns appended at the end.
-- security_invoker = false as in 20261213120100_rls.sql: the coupons table is admin-only, so an invoker view would
-- show customers nothing. Only the columns a customer card needs are exposed (no max_uses / per_user_limit).
create or replace view public.coupons_public with (security_invoker = false) as
  select code, title, detail, min_paise, type, value, cap_paise, first_order_only, starts_at, expires_at
  from public.coupons
  where active;
