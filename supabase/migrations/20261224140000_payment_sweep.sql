-- Razorpay's advice for money that matters: don't rely on the webhook alone, poll the payments API. payment-sweep asks
-- Razorpay about online orders still unpaid after 5 minutes (marks them paid if a payment was captured) and about orders
-- expire_unpaid_orders cancelled in the last 26 hours (queues a refund if money was taken anyway; refund-sweep sends it).
select cron.schedule('payment-sweep', '*/5 * * * *', $$select public.call_edge_function('payment-sweep')$$);
