import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';

export const ORDER_STATUSES = ['placed', 'confirmed', 'packed', 'out_for_delivery', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const COLS = 'id, public_id, order_number::text, status, payment_status, payment_method, total_paise, subtotal_paise, discount_paise, delivery_paise, handling_paise, rain_paise, coupon_code, placed_at, slot_label, slot_date, rider_id, cancel_reason, address, wallet_paise, razorpay_payment_id, order_items(qty)';

export const useOrders = () =>
  useQuery({
    queryKey: ['orders'],
    queryFn: async () => {
      const { data, error } = await createClient().from('orders').select(COLS).order('placed_at', { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });
export type OrderRow = NonNullable<ReturnType<typeof useOrders>['data']>[number];

export const useOrderItems = (orderId: string | null) =>
  useQuery({
    queryKey: ['order-items', orderId],
    enabled: !!orderId,
    queryFn: async () => {
      const { data, error } = await createClient().from('order_items').select('id, name, unit, qty, price_paise').eq('order_id', orderId!);
      if (error) throw error;
      return data;
    },
  });

export const useRiders = () =>
  useQuery({
    queryKey: ['riders'],
    queryFn: async () => {
      const { data, error } = await createClient().from('riders').select('id, name, vehicle').order('name');
      if (error) throw error;
      return data;
    },
  });

/** Item refunds on one order (refund-item writes them; RLS lets admins read all). Failed ones stay listed. */
export const useItemRefunds = (orderId: string | null) =>
  useQuery({
    queryKey: ['item-refunds', orderId],
    enabled: !!orderId,
    queryFn: async () => {
      const { data, error } = await createClient().from('order_item_refunds')
        .select('id, order_item_id, qty, amount_paise, destination, status, reason, created_at').eq('order_id', orderId!).order('created_at');
      if (error) throw error;
      return data;
    },
  });
export type ItemRefund = NonNullable<ReturnType<typeof useItemRefunds>['data']>[number];
