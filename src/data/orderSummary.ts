// Copy for the Order summary screen (a delivered or cancelled order: route, status, rating, bill, Reorder).

/** Where orders leave from: shown at the start of the route row. */
export const STORE = { name: 'FreshKart hub', area: 'Banjara Hills, Hyderabad' } as const;

export const ORDER_SUMMARY = {
  title: (no: string) => `ORDER #${no}`,
  subtitle: (status: string, items: number, total: string) => `${status} · ${items} item${items === 1 ? '' : 's'} · ${total}`,
  delivered: 'Delivered', cancelled: 'Cancelled',
  help: 'Help',
  routeLabel: (from: string, to: string) => `From ${from} to ${to}`,
  deliveredOn: (at?: string) => (at ? `Order delivered on ${at}` : 'Order delivered'),
  cancelledOn: (at?: string) => (at ? `Order cancelled on ${at}` : 'Order cancelled'),
  onTime: 'On time',
  refund: {
    done: (amount: string, method: string) => `Refund of ${amount} to ${method} completed`,
    pending: (amount: string, method: string) => `Refund of ${amount} to ${method} in progress · usually 5–7 working days`,
    wallet: (amount: string) => `${amount} returned to your FreshKart wallet`,
    none: 'No payment was taken for this order',
  },
  by: (rider: string) => `by ${rider}`,
  yourRating: 'Your rating', deliveryRating: 'Delivery',
  rateLabel: (n: number) => (n ? `Your rating ${n} of 5. Rate order` : 'Rate order'),
  rateRiderLabel: (n: number) => (n ? `Delivery rating ${n} of 5. Rate delivery` : 'Rate delivery'),
  bill: {
    title: 'Bill details',
    line: (name: string, qty: number) => `${name} × ${qty}`,
    itemTotal: 'Item total', platform: 'Platform fee', delivery: 'Delivery fee', rain: 'Rain fee',
    coupon: (code?: string) => (code ? `Coupon discount (${code})` : 'Coupon discount'),
    taxes: 'Taxes', free: 'FREE',
    paidVia: (m: string) => `Paid via ${m}`,
    /** Part paid from the wallet, the rest by `m`. */
    paidViaSplit: (m: string) => `Paid via Wallet + ${m}`,
    payment: (m: string) => `Payment · ${m}`,
    total: 'Bill total',
  },
  reorder: 'Reorder',
  skeletons: 4,
  empty: { title: 'Order not found', message: 'We couldn’t find this order. Check your orders list instead.', action: 'View orders' },
} as const;
