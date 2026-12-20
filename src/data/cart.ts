// Copy for the Cart screen (orders.jsx · CartScreen).

export const CART = {
  title: 'My cart',
  clear: 'Clear',
  skeletons: 3,
  empty: { title: 'Your cart is empty', message: 'Fresh vegetables and fruits are just a tap away. Start adding your favourites.', action: 'Start shopping' },
  rain: { title: 'Rain mode.', message: (delay: string) => `Deliveries may take ${delay} longer.`, meta: (fee: number) => `+₹${fee}` },
  closed: { title: 'We’re closed.', message: (slot: string) => `Check out now and we’ll deliver ${slot}.` },
  saveForLater: 'Save for later',
  remove: 'Remove',
  couponsTitle: 'Coupons & offers',
  billTitle: 'Bill details',
  bill: {
    itemTotal: 'Item total', mrp: (v: string) => `MRP ${v}`, coupon: 'Coupon discount', delivery: 'Delivery fee', free: 'FREE',
    handling: 'Handling charge', rain: 'Rain fee', rainNote: '100% goes to your delivery partner', toPay: 'To pay',
    saving: (v: string) => `You’re saving ${v} on this order`,
  },
  saved: (n: number) => `Saved for later (${n})`,
  moveToCart: 'Move to cart',
  totalLabel: 'Total',
  checkout: 'Checkout',
  confirmAll: { title: 'Clear your cart?', message: 'All items will be removed from your cart.', cancel: 'Keep' },
  confirmOne: { title: 'Remove item?', message: (name: string) => `${name} will be removed from your cart. You can save it for later instead.`, cancel: 'Cancel' },
  confirmLabel: 'Remove',
  couponApplied: (code: string) => ({ message: `${code} applied` }),
  couponFailed: 'Coupon not applied',
  couponNetwork: 'Couldn’t check the coupon',
} as const;
