import { useMutation, useQueryClient } from '@tanstack/react-query';
import { callFunction } from '@/lib/functions';
import type { OrderRow } from './queries';

type Result = { public_id: string; status: string };

// Same order the update-order-status function walks. The server stays the authority: a rejection rolls the list back.
const NEXT: Record<string, string> = { placed: 'confirmed', confirmed: 'packed', packed: 'out_for_delivery', out_for_delivery: 'delivered' };

/** Everything an order change can move: the board, KPIs, refund queue, rider board and the sidebar badges. */
const AFFECTED = [['orders'], ['dashboard'], ['refund-orders'], ['rider-board'], ['nav-status'], ['slot-load'], ['item-refunds']];

function useOrderWrite<V>(fn: string, body: (v: V) => Record<string, unknown>) {
  const qc = useQueryClient();
  const settle = () => Promise.all(AFFECTED.map((queryKey) => qc.invalidateQueries({ queryKey })));
  return { qc, settle, mutationFn: (v: V) => callFunction<Result>(fn, body(v)) };
}

/** Optimistic: moving an order forward is routine and reversible by the server's answer, so the row updates at once. */
export function useAdvanceOrder() {
  const { qc, settle, mutationFn } = useOrderWrite<{ orderId: string; riderId?: string }>('update-order-status', (v) => ({ order_id: v.orderId, rider_id: v.riderId }));
  return useMutation({
    mutationFn,
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: ['orders'] });
      const previous = qc.getQueryData<OrderRow[]>(['orders']);
      qc.setQueryData<OrderRow[]>(['orders'], (rows) => rows?.map((o) => (o.id === v.orderId && NEXT[o.status]
        ? { ...o, status: NEXT[o.status], rider_id: v.riderId ?? o.rider_id } : o)));
      return { previous };
    },
    onError: (_e, _v, ctx) => { if (ctx?.previous) qc.setQueryData(['orders'], ctx.previous); },
    onSettled: settle,
  });
}

/** Not optimistic: cancelling refunds money and notifies the customer, so wait for the server before showing it. */
export function useCancelOrder() {
  const { settle, mutationFn } = useOrderWrite<{ orderId: string; reason?: string }>('cancel-order', (v) => ({ order_id: v.orderId, reason: v.reason }));
  return useMutation({ mutationFn, onSuccess: settle });
}

export type ItemRefundResult = { amount_paise: number; destination: 'original' | 'wallet'; item_name: string; public_id: string };

/** Not optimistic: refund-item moves money (wallet or Razorpay) and decides the amount and destination itself. */
export function useRefundItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { orderItemId: string; qty: number; reason: string }) =>
      callFunction<ItemRefundResult>('refund-item', { order_item_id: v.orderItemId, qty: v.qty, reason: v.reason }),
    // A Razorpay failure still leaves a 'failed' row to show, so refresh either way.
    onSettled: () => Promise.all(AFFECTED.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}
