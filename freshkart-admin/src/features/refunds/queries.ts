import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

/** No refunds table: the queue is cancelled orders plus orders whose payment_status is refund_pending or refunded. */
export const useRefundOrders = () =>
  useQuery({
    queryKey: ['refund-orders'],
    queryFn: async () => {
      const { data, error } = await createClient().from('orders')
        .select('id, public_id, status, payment_status, payment_method, total_paise, placed_at, cancel_reason, address')
        .or('status.eq.cancelled,payment_status.in.(refund_pending,refunded)')
        .order('placed_at', { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });
export type RefundOrder = NonNullable<ReturnType<typeof useRefundOrders>['data']>[number];
