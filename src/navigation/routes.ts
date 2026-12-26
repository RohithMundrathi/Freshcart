import type { IconName } from '../components/Icon';

/** Expo Router paths. Navigate with these, never with string literals. */
export const ROUTES = {
  splash: '/',
  onboarding: '/onboarding',
  login: '/login',
  home: '/home',
  rider: '/rider',
  categories: '/categories',
  cart: '/cart',
  orders: '/orders',
  profile: '/profile',
  product: (id: string) => ({ pathname: '/product/[id]', params: { id } }) as const,
  /** Checkout is part of the Cart tab; `/checkout` (old deep links) redirects there. */
  checkout: '/cart',
  /** The cart with the address picker open. */
  checkoutAddress: { pathname: '/cart', params: { focus: 'address' } } as const,
  /** Add a delivery address; `detect` starts "use my location" as soon as it opens. */
  addAddress: (detect?: boolean) => ({ pathname: '/address-new', params: detect ? { detect: '1' } : {} }) as const,
  /** Edit a saved address (the same screen, filled in, with the map on its saved pin). */
  editAddress: (id: string) => ({ pathname: '/address-new', params: { id } }) as const,
  /** Coupon list opened from the cart's Savings corner. */
  coupons: '/coupons',
  /** The Categories tab with a search, category, sort or the filter sheet preselected. */
  listing: (params: { q?: string; category?: string; sort?: string; openFilters?: '1' }) => ({ pathname: '/categories', params }) as const,
  /** `fresh` marks an order that was just placed (the tracking screen celebrates it). */
  tracking: (id: string, fresh?: boolean) => ({ pathname: '/tracking/[id]', params: fresh ? { id, fresh: '1' } : { id } }) as const,
  /** Bill and delivery summary of a delivered or cancelled order. */
  orderSummary: (id: string) => ({ pathname: '/order/[id]/summary', params: { id } }) as const,
  /** Rate a delivered order; `delivery` shows only the delivery partner section. */
  rateOrder: (id: string, focus?: 'delivery') => ({ pathname: '/order/[id]/rate', params: focus ? { id, focus } : { id } }) as const,
  /** Shown after checkout; `preorder` makes the title "Pre-order confirmed!". */
  orderPlaced: (id: string, preorder?: boolean) => ({ pathname: '/order-placed/[id]', params: preorder ? { id, preorder: '1' } : { id } }) as const,
  wishlist: '/wishlist',
  notifications: '/notifications',
  support: '/support',
  rainMode: '/rain-mode',
  shopClosed: '/shop-closed',
  terms: '/terms',
  privacy: '/privacy',
  designCheck: '/design-check',
} as const;

/** Tab order for the bottom nav. `id` matches the route file name inside app/(tabs). */
export const TABS: { id: 'home' | 'categories' | 'cart' | 'orders' | 'profile'; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'basket' },
  { id: 'categories', label: 'Categories', icon: 'category' },
  { id: 'cart', label: 'Cart', icon: 'cart' },
  { id: 'orders', label: 'Orders', icon: 'receipt' },
  { id: 'profile', label: 'Profile', icon: 'user' },
];
