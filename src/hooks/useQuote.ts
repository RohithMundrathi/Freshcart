import { useEffect } from 'react';
import { AppState } from 'react-native';
import { api, productCache } from '../api/client';
import { CART } from '../data/cart';
import { supabase } from '../api/supabase';
import { DELIVERY } from '../data/catalog';
import type { ServerQuote } from '../models/types';
import { getProduct, useCart, useCartStore, useUser } from '../state';
import { useQuoteStore } from '../state/quote';
import { useUIStore } from '../state/ui';

const DEBOUNCE_MS = 300;
/** Back from the background after this long, the cart is re-priced: prices, stock and availability may have changed meanwhile. */
const STALE_MS = 2 * 60_000;
/** When the current quote was priced (ms); 0 until the first one. */
let pricedAt = 0;

/** Fetches the server quote for `key` unless that is already loaded or loading. Shared by every screen that shows the bill. */
async function ensure(key: string, items: Record<string, number>, code: string | null) {
  const s = useQuoteStore.getState();
  if (s.key === key && (s.status === 'loading' || s.status === 'ready')) return;
  s.set({ key, status: 'loading', error: '' });
  serverCleared = false;
  try {
    const quote = await api.cart.quote(items, code);
    if (quote.gone?.length) {
      // Deleted products can't be priced or ordered: drop them (this changes the key, so the cart is re-priced) and say so.
      const names = quote.gone.map((id) => getProduct(id)?.name).filter((n): n is string => !!n);
      quote.gone.forEach((id) => useCartStore.getState().remove(id));
      useUIStore.getState().showToast({ type: 'warning', message: CART.gone(names) });
      return;
    }
    if (useQuoteStore.getState().key !== key) return;
    useQuoteStore.getState().set({ status: 'ready', quote, notices: syncPrices(quote) });
    pricedAt = Date.now();
    // The server decides rain and closed, so the whole app follows it.
    useUIStore.getState().setService(quote.service_mode);
  } catch (e) {
    if (useQuoteStore.getState().key !== key) return;
    useQuoteStore.getState().set({ status: 'error', error: e instanceof Error ? e.message : 'Couldn’t price your cart.' });
  }
}

/**
 * Writes the server's price, MRP and stock for each cart line into the product cache, so every screen (cart rows,
 * product cards, tracking) shows what will be charged. Returns a notice for each price that changed.
 */
function syncPrices(quote: ServerQuote): string[] {
  const notices: string[] = [];
  for (const l of quote.lines ?? []) {
    const p = productCache[l.product_id];
    if (!p) continue;
    const price = l.price_paise / 100;
    if (p.price !== price) notices.push(CART.priceChanged(p.name, p.price, price));
    const short = quote.warnings.find((w) => w.product_id === l.product_id);
    productCache[l.product_id] = { ...p, price, mrp: l.mrp_paise / 100, stock: short ? short.available_qty : Math.max(p.stock, l.qty) };
  }
  return notices;
}

/** True once the server cart has been emptied for the current empty spell, so several mounted screens clear it once. */
let serverCleared = false;

/** The local cart is empty: delete the person's cart_items too (the server prices and orders that copy), once. */
async function clearServerCart() {
  if (serverCleared) return;
  serverCleared = true;
  // The next non-empty cart must sync again even if it matches the last priced one.
  refreshQuote();
  try { await api.cart.clear(); } catch { serverCleared = false; }
}

/** Re-prices after something changed on the server side (a failed order, a slot that filled up), or when a price screen opens. */
export const refreshQuote = () => useQuoteStore.getState().set({ key: '' });

const rupees = (paise: number) => paise / 100;

/** The numbers of a bill from the server's quote, in rupees, in the shape `BillDetails` takes. */
function fromQuote(q: ServerQuote) {
  const subtotal = rupees(q.subtotal_paise);
  return {
    subtotal, mrpTotal: rupees(q.mrp_total_paise), couponOff: rupees(q.discount_paise), deliveryFee: rupees(q.delivery_paise),
    handling: rupees(q.handling_paise), rainFee: rupees(q.rain_paise), total: rupees(q.total_paise), savings: rupees(q.savings_paise),
    toFree: rupees(q.amount_to_free_delivery_paise),
    waived: rupees(q.delivery_waived_paise ?? 0),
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
  const { key: doneKey, status, quote, error, notices } = useQuoteStore();
  const service = useUIStore((s) => s.service);
  const live = !!supabase;
  const code = cart.coupon?.code ?? null;
  const key = JSON.stringify([cart.items, code]);
  const empty = cart.totals.count === 0;

  useEffect(() => {
    if (!live || !user.loggedIn) return;
    const t = setTimeout(() => { if (empty) clearServerCart(); else ensure(key, cart.items, code); }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [live, user.loggedIn, empty, key, doneKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // A cart left open in the background shows what it cost then: re-price it when the app comes back.
  useEffect(() => {
    if (!live) return;
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active' && pricedAt && Date.now() - pricedAt > STALE_MS) refreshQuote(); });
    return () => sub.remove();
  }, [live]);

  // Rain or closed switched since this quote was priced: its fees are stale.
  useEffect(() => {
    if (live && quote && quote.service_mode !== service) refreshQuote();
  }, [live, quote, service]);

  // Same rule as the server's delivery_waived_paise: the fee free delivery saved.
  const local = { ...cart.totals, freeAbove: DELIVERY.freeAbove, waived: cart.totals.subtotal > 0 && !cart.totals.deliveryFee ? DELIVERY.fee : 0 };
  if (!live || empty || !quote) {
    return { totals: local, pending: live && !empty && status !== 'error', failed: live && status === 'error', error, warnings: [] as ServerQuote['warnings'], notices: [] as string[], couponError: '' };
  }
  return {
    // Lines re-read the cache, which syncPrices filled with the server's prices.
    totals: { ...cart.totals, ...fromQuote(quote), lines: cart.totals.lines.map((l) => ({ ...l, product: getProduct(l.product.id) ?? l.product })) },
    notices,
    pending: doneKey !== key || status === 'loading',
    failed: status === 'error',
    error,
    warnings: quote.warnings,
    couponError: quote.coupon_error?.message ?? '',
  };
}
