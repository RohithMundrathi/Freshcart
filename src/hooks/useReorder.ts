import { useRouter } from 'expo-router';
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { ORDERS } from '../data/orders';
import type { Order } from '../models/types';
import { ROUTES } from '../navigation/routes';
import { getProduct, useCartStore, useToast } from '../state';

/** Puts an order's in-stock items back in the cart (one Toast for the lot), then opens the cart. Failures show a Toast with Try again. */
export function useReorder() {
  const router = useRouter();
  const toast = useToast();

  const reorder = async (o: Order) => {
    const cart = useCartStore.getState();
    if (supabase && o.uuid) {
      // The server decides what is in stock; the local cart (what the app prices from) is set to match.
      try {
        const r = await api.orders.reorder(o.uuid);
        if (r.added.length === 0) { toast.show(ORDERS.reorderNone); return; }
        r.added.forEach((a) => cart.set(a.product_id, a.cart_qty));
        toast.show({ type: 'success', ...ORDERS.reordered(r.added.length) });
        if (r.skipped.length) toast.show(ORDERS.reorderSkipped(r.skipped.length));
        router.navigate(ROUTES.cart);
      } catch (e) {
        toast.show({ type: 'error', message: ORDERS.reorderFailed, detail: e instanceof Error ? e.message : undefined, action: ORDERS.retry, onAction: () => reorder(o) });
      }
      return;
    }
    const lines = o.items.flatMap((i) => { const p = getProduct(i.id); return p && p.stock > 0 ? [{ id: i.id, qty: i.qty }] : []; });
    const skipped = o.items.length - lines.length;
    if (lines.length === 0) { toast.show(ORDERS.reorderNone); return; }
    lines.forEach((l) => cart.set(l.id, (cart.items[l.id] || 0) + l.qty));
    toast.show({ type: 'success', ...ORDERS.reordered(lines.length) });
    if (skipped) toast.show(ORDERS.reorderSkipped(skipped));
    router.navigate(ROUTES.cart);
  };

  return reorder;
}
