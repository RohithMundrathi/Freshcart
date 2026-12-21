import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

/** No refunds table: the queue is cancelled orders plus orders whose payment_status is refund_pending or refunded. */
export const useRefundOrders = () =>
  useQuery({
    queryKey: ['refund-orders'],
    queryFn: async () => {
      const { data, error } = await createClient().from('orders')
        .select('id, public_id, status, payment_status, payment_method, total_paise, placed_at, cancel_reason, address, refund_error')
        .or('status.eq.cancelled,payment_status.in.(refund_pending,refunded)')
        .order('placed_at', { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });
export type RefundOrder = NonNullable<ReturnType<typeof useRefundOrders>['data']>[number];

/** Item refunds made from the Orders panel (refund-item): pending until Razorpay confirms, processed, or failed. */
export const useItemRefundList = () =>
  useQuery({
    queryKey: ['item-refunds', 'all'],
    queryFn: async () => {
      const { data, error } = await createClient().from('order_item_refunds')
        .select('id, qty, amount_paise, destination, status, reason, created_at, orders(public_id), order_items(name)')
        .order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });
