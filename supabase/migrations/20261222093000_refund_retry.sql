-- Whole-order refunds that never started (Razorpay 429 / timeout in cancel-order or the webhook) used to stay
-- 'refund_pending' forever. The Razorpay refund id is now stored on the order, and refund-sweep (cron, every 10 min)
-- starts any cancelled order's refund that has none, after first checking Razorpay for one that already exists.
alter table public.orders add column razorpay_refund_id text;

select cron.schedule('refund-sweep', '*/10 * * * *', $$select public.call_edge_function('refund-sweep')$$);
