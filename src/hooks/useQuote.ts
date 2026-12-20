import { useEffect } from 'react';
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { DELIVERY } from '../data/catalog';
import type { ServerQuote } from '../models/types';
import { useCart, useUser } from '../state';
import { useQuoteStore } from '../state/quote';
import { useUIStore } from '../state/ui';

const DEBOUNCE_MS = 300;

/** Fetches the server quote for `key` unless that is already loaded or loading. Shared by every screen that shows the bill. */
async function ensure(key: string, items: Record<string, number>, code: string | null) {
  const s = useQuoteStore.getState();
  if (s.key === key && (s.status === 'loading' || s.status === 'ready')) return;
  s.set({ key, status: 'loading', error: '' });
  try {
    const quote = await api.cart.quote(items, code);
    if (useQuoteStore.getState().key !== key) return;
    useQuoteStore.getState().set({ status: 'ready', quote });
    // The server decides rain and closed, so the whole app follows it.
    useUIStore.getState().setService(quote.service_mode);
  } catch (e) {
    if (useQuoteStore.getState().key !== key) return;
    useQuoteStore.getState().set({ status: 'error', error: e instanceof Error ? e.message : 'Couldn’t price your cart.' });
  }
}

/** Re-prices after something changed on the server side (a failed order, a slot that filled up). */
export const refreshQuote = () => useQuoteStore.getState().set({ key: '' });

const rupees = (paise: number) => paise / 100;

/** The numbers of a bill from the server's quote, in rupees, in the shape `BillDetails` takes. */
function fromQuote(q: ServerQuote) {
  const subtotal = rupees(q.subtotal_paise);
  return {
    subtotal, mrpTotal: rupees(q.mrp_total_paise), couponOff: rupees(q.discount_paise), deliveryFee: rupees(q.delivery_paise),
    handling: rupees(q.handling_paise), rainFee: rupees(q.rain_paise), total: rupees(q.total_paise), savings: rupees(q.savings_paise),
    toFree: rupees(q.amount_to_free_delivery_paise),
    freeAbove: q.free_delivery ? Math.max(subtotal, 1) : subtotal + rupees(q.amount_to_free_delivery_paise),
  };
}

/**
 * The bill for the current cart. With Supabase configured the server prices it (cart-quote, debounced and shared between screens);
 * until the first answer, and without Supabase, it is the local estimate. `pending` is true while a newer price is on its way.
 */
export function useQuote() {
  const cart = useCart();
  const user = useUser();
  const { key: doneKey, status, quote, error } = useQuoteStore();
  const live = !!supabase;
  const code = cart.coupon?.code ?? null;
  const key = JSON.stringify([cart.items, code]);
  const empty = cart.totals.count === 0;

  useEffect(() => {
    if (!live || !user.loggedIn || empty) return;
    const t = setTimeout(() => { ensure(key, cart.items, code); }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [live, user.loggedIn, empty, key, doneKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const local = { ...cart.totals, freeAbove: DELIVERY.freeAbove };
  if (!live || empty || !quote) {
    return { totals: local, pending: live && !empty && status !== 'error', failed: live && status === 'error', error, warnings: [] as ServerQuote['warnings'], couponError: '' };
  }
  return {
    totals: { ...cart.totals, ...fromQuote(quote) },
    pending: doneKey !== key || status === 'loading',
    failed: status === 'error',
    error,
    warnings: quote.warnings,
    couponError: quote.coupon_error?.message ?? '',
  };
}
