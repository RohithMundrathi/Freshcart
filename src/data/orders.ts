// Copy for the My Orders screen (orders.jsx · OrdersScreen).
import type { Order } from '../models/types';

export type OrderTab = 'active' | 'past';

export const ORDERS = {
  title: 'My orders',
  tabs: [
    { value: 'active', label: 'Active' },
    { value: 'past', label: 'Past orders' },
  ] as { value: OrderTab; label: string }[],
  empty: {
    title: (tab: OrderTab) => (tab === 'active' ? 'No active orders' : 'No past orders'),
    active: 'Orders on their way to you will show up here.',
    other: 'Nothing here yet.',
    action: 'Start shopping',
  },
  order: (id: string) => `Order #${id}`,
  items: (n: number) => `${n} item${n === 1 ? '' : 's'}`,
  delivered: (at?: string) => `Delivered ${at ?? ''}`.trim(),
  cancelledOn: (at?: string) => `Cancelled ${at ?? ''}`.trim(),
  line: (qty: number, name: string) => `${qty} x ${name}`,
  moreItems: (n: number) => `+${n} more item${n === 1 ? '' : 's'}`,
  yourRating: 'Your rating', deliveryRating: 'Delivery', rateOrder: 'Rate order',
  rateLabel: (n?: number) => (n ? `Your rating ${n} of 5. Rate order` : 'Rate order'),
  rateRiderLabel: (n?: number) => (n ? `Delivery rating ${n} of 5. Rate delivery` : 'Rate delivery'),
  total: 'Bill total',
  track: 'Track order', reorder: 'Reorder', invoice: 'Invoice', help: 'Get help',
  cancelledLabel: 'Cancelled', deliveredLabel: 'Delivered',
  reordered: (n: number) => ({ message: `${n} item${n === 1 ? '' : 's'} added to cart` }),
  reorderSkipped: (n: number) => ({ type: 'info' as const, message: `${n} item${n === 1 ? ' is' : 's are'} out of stock`, detail: 'We left them out of your cart.' }),
  reorderNone: { type: 'warning' as const, message: 'Nothing to reorder', detail: 'Every item in this order is out of stock.' },
  invoiceDone: (name: string) => ({ message: 'Invoice downloaded', detail: name }),
  invoiceSaved: (name: string) => ({ message: 'Invoice saved', detail: `${name} · sharing isn’t available on this device` }),
  invoiceFailed: 'Couldn’t download the invoice',
  invoiceOpened: { message: 'Invoice ready', detail: 'Opening your PDF invoice.' },
  reorderFailed: 'Couldn’t reorder',
  retry: 'Try again',
  shareTitle: (id: string) => `Invoice ${id}`,
} as const;

/** Mock orders carry no payment status: keep them visible. */
const moneyMoved = (o: Order) => o.paymentStatus === undefined || !!o.wallet || ['paid', 'refund_pending', 'refunded'].includes(o.paymentStatus);

export const groupOrders = (list: Order[]): Record<OrderTab, Order[]> => ({
  active: list.filter((o) => o.status >= 0 && o.status < 4),
  // Delivered orders, plus cancelled ones where money moved (a refund or wallet return the customer will want to follow).
  // Cancellations with no payment (abandoned or failed payment, unpaid COD) are hidden: nothing for the customer to track.
  past: list.filter((o) => o.status === 4 || (o.status < 0 && moneyMoved(o))),
});
