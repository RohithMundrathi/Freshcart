-- One order may hold at most 20 of a product (security audit 2026-12-26, F-2132556d30: with no cap, one account could
-- take a product's whole stock in one order). place-order already refuses a larger cart line (MAX_LINE_QTY in
-- supabase/functions/_shared/pricing.ts); this is the backstop inside place_order's transaction, which inserts the lines.
-- not valid: older orders are left as they are; every new line is checked.
alter table public.order_items add constraint order_items_qty_cap check (qty <= 20) not valid;
