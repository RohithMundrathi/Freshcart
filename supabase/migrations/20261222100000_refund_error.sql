-- A whole-order refund Razorpay refused outright (a 4xx, e.g. "Payment does not belong to the merchant" after the API keys
-- changed). refund-sweep stores the reason here and stops retrying; staff refund it by hand and the admin Refunds page shows it.
alter table public.orders add column refund_error text;
