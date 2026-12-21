-- Item refunds: an admin refunds one line (or part of its quantity) of a DELIVERED order, e.g. a missing or damaged item.
-- Cancelling a whole order stays cancel_order_tx. The refund-item Edge Function calls refund_order_item_tx, then, for
-- the 'original' destination, asks Razorpay to refund that amount and stores the Razorpay refund id here; the
-- razorpay-webhook marks the row processed (or failed). Wallet refunds are credited and processed at once.

create table public.order_item_refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  qty int not null check (qty > 0),
  amount_paise int not null check (amount_paise > 0),
  destination text not null check (destination in ('original', 'wallet')),
  status text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  razorpay_refund_id text unique,
  reason text not null check (char_length(reason) between 1 and 200),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index on public.order_item_refunds (order_id);
create index on public.order_item_refunds (order_item_id);

-- Read only for clients; every write is refund_order_item_tx or an Edge Function with the service role.
alter table public.order_item_refunds enable row level security;
grant select on public.order_item_refunds to authenticated;
create policy "admin select" on public.order_item_refunds for select to authenticated using (public.is_admin());
create policy "own order refunds select" on public.order_item_refunds for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

-- Refunds one item line. The order row lock serialises refunds on the same order, so two at once can't over-refund.
-- Errors: ITEM_NOT_FOUND, NOT_REFUNDABLE (not delivered / not paid), QTY_TOO_HIGH, REFUND_TOO_HIGH.
create function public.refund_order_item_tx(p_item uuid, p_qty int, p_reason text, p_admin uuid) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.order_items;
  o public.orders;
  r public.order_item_refunds;
  v_done int;
  v_amount int;
  v_all int;
  v_orig int;
  v_online int;
  v_dest text;
begin
  select * into i from public.order_items where id = p_item;
  if not found then raise exception 'ITEM_NOT_FOUND'; end if;
  select * into o from public.orders where id = i.order_id for update;
  -- COD becomes 'paid' on delivery (advance_order); refund_pending / refunded orders were already refunded whole.
  if o.status <> 'delivered' or o.payment_status <> 'paid' then raise exception 'NOT_REFUNDABLE'; end if;

  select coalesce(sum(qty), 0) into v_done from public.order_item_refunds where order_item_id = i.id and status <> 'failed';
  if p_qty is null or p_qty < 1 or p_qty > i.qty - v_done then raise exception 'QTY_TOO_HIGH:%', i.qty - v_done; end if;
  v_amount := i.price_paise * p_qty;

  select coalesce(sum(amount_paise), 0), coalesce(sum(amount_paise) filter (where destination = 'original'), 0)
    into v_all, v_orig
  from public.order_item_refunds where order_id = o.id and status <> 'failed';
  -- Never more than the items cost after the discount (fees are not refunded here).
  if v_all + v_amount > o.total_paise - o.delivery_paise - o.handling_paise - o.rain_paise then raise exception 'REFUND_TOO_HIGH'; end if;

  -- Back to the card/UPI while the online part still covers it; otherwise (COD, wallet, used up) to the wallet.
  v_online := case when o.razorpay_payment_id is not null then o.total_paise - o.wallet_paise else 0 end;
  v_dest := case when v_online - v_orig >= v_amount then 'original' else 'wallet' end;

  insert into public.order_item_refunds (order_id, order_item_id, qty, amount_paise, destination, status, reason, created_by, processed_at)
  values (o.id, i.id, p_qty, v_amount, v_dest, case when v_dest = 'wallet' then 'processed' else 'pending' end, p_reason, p_admin,
          case when v_dest = 'wallet' then now() end)
  returning * into r;

  if v_dest = 'wallet' then
    insert into public.wallet_transactions (user_id, amount_paise, reason, order_id) values (o.user_id, v_amount, 'item_refund', o.id);
    insert into public.notifications (user_id, kind, title, body, data)
    values (o.user_id, 'order', 'Refund added to your wallet',
            'Refund of ₹' || round(v_amount / 100.0)::bigint || ' for ' || i.name || ' (' || o.public_id || ') is in your FreshKart wallet.',
            jsonb_build_object('order_id', o.id));
  end if;
  -- The 'original' notification is sent by refund-item once Razorpay accepts the refund.

  return to_jsonb(r) || jsonb_build_object('item_name', i.name, 'public_id', o.public_id, 'user_id', o.user_id,
    'payment_id', o.razorpay_payment_id);
end $$;
revoke execute on function public.refund_order_item_tx(uuid, int, text, uuid) from public, anon, authenticated;
grant execute on function public.refund_order_item_tx(uuid, int, text, uuid) to service_role;

-- mark_order_refunded from 20261213120500_orders_ops.sql, now only for whole-order refunds (cancel-order and the
-- webhook set 'refund_pending' first). A partial item refund on the same payment must never mark the order refunded.
create or replace function public.mark_order_refunded(p_payment_id text) returns int
language plpgsql security definer
set search_path = ''
as $$
declare o public.orders;
begin
  select * into o from public.orders where razorpay_payment_id = p_payment_id for update;
  if not found or o.payment_status <> 'refund_pending' then return 0; end if;
  update public.orders set payment_status = 'refunded' where id = o.id;
  insert into public.notifications (user_id, kind, title, body, data)
  values (o.user_id, 'order', 'Refund processed', 'Your refund for ' || o.public_id || ' is on its way to your original payment method.',
          jsonb_build_object('order_id', o.id));
  return 1;
end $$;
