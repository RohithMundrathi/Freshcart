// Hooks with the same names and shapes as the web version's store.jsx, so screens ported from it keep
// working. Each one reads its Zustand store and returns data plus bound actions. Prefer the narrow
// selectors in each store file (useCartQty, useIsWished, …) in hot list items to avoid re-renders.
import { useMemo } from 'react';
import { useCartStore } from './cart';
import { cartTotals, getProduct } from './selectors';
import { useOrdersStore } from './orders';
import { useUIStore } from './ui';
import { useUserStore } from './user';
import { useWishlistStore } from './wishlist';

export function useCart() {
  const store = useCartStore();
  const service = useUIStore((s) => s.service);
  const { items, saved, coupon } = store;
  // Totals skip products the cache hasn't loaded yet; recompute once it has them (see useCartProducts).
  const known = Object.keys(items).filter((id) => getProduct(id)).length;
  return useMemo(() => ({
    items, saved, coupon,
    totals: cartTotals(items, coupon, service),
    qty: (id: string) => items[id] || 0,
    add: store.add,
    set: store.set,
    remove: store.remove,
    swap: store.swap,
    saveForLater: store.saveForLater,
    moveToCart: store.moveToCart,
    applyCoupon: store.applyCoupon,
    clear: store.clear,
  }), [items, saved, coupon, service, known, store.add, store.set, store.remove, store.swap, store.saveForLater, store.moveToCart, store.applyCoupon, store.clear]);
}

export function useWishlist() {
  const { ids, toggle, remove } = useWishlistStore();
  return useMemo(() => ({ ids, has: (id: string) => ids.includes(id), toggle, remove }), [ids, toggle, remove]);
}

export function useUser() {
  const { loggedIn, onboarded, profile, addresses, addressId, login, logout, update, selectAddress, addAddress, updateAddress, removeAddress, setAddresses, finishOnboarding } = useUserStore();
  return useMemo(() => ({
    loggedIn, onboarded, profile, addresses, addressId,
    address: addresses.find((a) => a.id === addressId),
    login, logout, update, selectAddress, addAddress, updateAddress, removeAddress, setAddresses, finishOnboarding,
  }), [loggedIn, onboarded, profile, addresses, addressId, login, logout, update, selectAddress, addAddress, updateAddress, removeAddress, setAddresses, finishOnboarding]);
}

export function useOrders() {
  const { list, get, add, setList, advance, cancel } = useOrdersStore();
  return useMemo(() => ({ list, get, add, setList, advance, cancel }), [list, get, add, setList, advance, cancel]);
}

export function useUI() {
  const ui = useUIStore();
  return useMemo(() => ({
    themeMode: ui.themeMode,
    service: ui.service,
    serviceMessage: ui.serviceMessage,
    instant: ui.instant,
    store: ui.store,
    toasts: ui.toasts,
    notifications: ui.notifications,
    prefs: ui.prefs,
    unread: ui.unreadTotal ?? ui.notifications.filter((n) => !n.read).length,
    setThemeMode: ui.setThemeMode,
    /** Web-parity alias for setThemeMode. */
    setTheme: ui.setThemeMode,
    setService: ui.setService,
    raining: ui.service === 'rain',
    closed: ui.service === 'closed',
    markRead: ui.markRead,
    setNotifications: ui.setNotifications,
    togglePref: ui.togglePref,
  }), [ui]);
}

export function useToast() {
  const show = useUIStore((s) => s.showToast);
  const dismiss = useUIStore((s) => s.dismissToast);
  return useMemo(() => ({ show, dismiss }), [show, dismiss]);
}
