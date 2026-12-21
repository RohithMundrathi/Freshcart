import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '../api/supabase';
import type { Coupon } from '../models/types';
import { persistOptions } from './persist';
import { getProduct, cartTotals } from './selectors';
import { useUIStore } from './ui';

interface CartState {
  items: Record<string, number>;
  saved: string[];
  /** Quantity each saved-for-later item had in the cart, restored when it moves back. */
  savedQty: Record<string, number>;
  coupon: Coupon | null;
  /** Last payment method and wallet choice at checkout, kept for the next order. */
  payMethod: string;
  useWallet: boolean;
  add: (id: string, qty?: number) => void;
  set: (id: string, qty: number) => void;
  remove: (id: string) => void;
  /** Pack change: `to` takes `from`'s place and quantity (added to any `to` already in the cart). */
  swap: (from: string, to: string) => void;
  saveForLater: (id: string) => void;
  moveToCart: (id: string) => void;
  applyCoupon: (coupon: Coupon | null) => void;
  setPayMethod: (id: string) => void;
  setUseWallet: (on: boolean) => void;
  clear: () => void;
}

const without = (items: Record<string, number>, id: string) => {
  const next = { ...items };
  delete next[id];
  return next;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      // The prototype's demo cart only exists in mock mode; a real account starts empty.
      items: supabase ? ({} as Record<string, number>) : { tomato: 2, spinach: 1, broccoli: 1 },
      saved: supabase ? [] : ['apple'],
      savedQty: {},
      coupon: null,
      payMethod: 'upi',
      useWallet: true,
      add: (id, qty = 1) => {
        set((s) => ({ items: { ...s.items, [id]: (s.items[id] || 0) + qty } }));
        useUIStore.getState().showToast({ type: 'success', message: `${getProduct(id)?.name ?? 'Item'} added to cart` });
      },
      set: (id, qty) => set((s) => ({ items: qty <= 0 ? without(s.items, id) : { ...s.items, [id]: qty } })),
      remove: (id) => set((s) => ({ items: without(s.items, id) })),
      swap: (from, to) => set((s) => {
        if (from === to || !s.items[from]) return s;
        const items: Record<string, number> = {};
        // Rebuilt in order so the line stays where it was.
        for (const [id, q] of Object.entries(s.items)) {
          if (id === from) items[to] = q + (s.items[to] || 0);
          else if (id !== to) items[id] = q;
        }
        return { items };
      }),
      saveForLater: (id) => {
        set((s) => ({ items: without(s.items, id), saved: [...new Set([id, ...s.saved])], savedQty: { ...s.savedQty, [id]: s.items[id] || 1 } }));
        useUIStore.getState().showToast({ type: 'info', message: 'Saved for later' });
      },
      moveToCart: (id) => set((s) => ({
        saved: s.saved.filter((x) => x !== id), savedQty: without(s.savedQty, id), items: { ...s.items, [id]: (s.items[id] || 0) + (s.savedQty[id] || 1) },
      })),
      applyCoupon: (coupon) => set({ coupon }),
      setPayMethod: (payMethod) => set({ payMethod }),
      setUseWallet: (useWallet) => set({ useWallet }),
      clear: () => set({ items: {}, coupon: null }),
    }),
    persistOptions(
      'cart',
      (s: CartState) => ({ items: s.items, saved: s.saved, savedQty: s.savedQty, coupon: s.coupon, payMethod: s.payMethod, useWallet: s.useWallet }),
      // v1 had no savedQty / payment choice: saved items come back as 1, payment starts at the defaults.
      (state, version) => (version < 2 ? { savedQty: {}, payMethod: 'upi', useWallet: true, ...(state as object) } : state) as Pick<CartState, 'items' | 'saved' | 'savedQty' | 'coupon' | 'payMethod' | 'useWallet'>,
    ),
  ),
);

/** Derived bill for the current cart and service mode (rain adds the partner fee). */
export function useCartTotals() {
  const items = useCartStore((s) => s.items);
  const coupon = useCartStore((s) => s.coupon);
  const service = useUIStore((s) => s.service);
  return cartTotals(items, coupon, service);
}

export const useCartQty = (id: string) => useCartStore((s) => s.items[id] || 0);
