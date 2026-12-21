// Copy for the Checkout screen (orders.jsx · CheckoutScreen).
import type { Address } from '../models/types';

export const CHECKOUT = {
  title: 'Checkout',
  skeletons: 4,
  empty: { title: 'Nothing to check out', message: 'Your cart is empty. Add a few items to place an order.', action: 'Browse products' },
  steps: { address: 'Delivery address', change: 'Change', when: 'Delivery date & time', coupons: 'Coupons & discounts', payment: 'Payment method' },
  summary: (n: number) => `Order summary · ${n} item${n > 1 ? 's' : ''}`,
  view: 'View', hide: 'Hide',
  lineTotal: (qty: number, price: string) => `${qty} × ${price}`,
  rain: (delay: string) => `It’s raining — slots may run ${delay} late. A later slot is often smoother.`,
  closed: (reopens: string) => `Same-day slots are closed. We reopen at ${reopens}.`,
  arriving: (day: string, slot: string) => `Arriving ${day}, ${slot}`,
  secure: '100% secure payments · Easy refunds',
  payable: 'Payable amount',
  pickSlot: { message: 'Pick a delivery slot', detail: 'Choose a time that works for you.' },
  placed: (id: string, total: string) => ({ message: 'Order placed!', detail: `${id} · ${total}` }),
  placeFailed: 'Couldn’t place your order',
  /** Full-screen wait while the order is placed. */
  placing: { normal: 'Placing your order…', preorder: 'Booking your pre-order…', hint: 'Please don’t close the app' },
  payCancelled: { message: 'Payment cancelled', detail: 'No money was taken. Your cart is still here.' },
  payFailed: 'Payment didn’t go through',
  pickAddress: { message: 'Choose a delivery address', detail: 'Add or select where we should deliver.' },
  slotsFailed: { title: 'Couldn’t load delivery slots', message: 'Check your connection and try again.', action: 'Try again' },
  retry: 'Try again',
  addressSheet: 'Select delivery address',
  addAddress: 'Add new address',
  addressAdded: 'New address added',
  wallet: {
    use: (balance: string) => `Use wallet balance (${balance})`,
    covers: 'Covers this whole order',
    off: (amount: string) => `${amount} off this order`,
  },
  button: {
    pay: (amount: string) => `Pay ${amount}`, cod: 'Place Order', preorder: 'Pre-order', preorderPay: (amount: string) => `Pre-order · ${amount}`,
  },
  /** Address created by "Add new address" (demo; a real form comes with the address screen). */
  newAddress: (name: string, phone: string, id: string): Address => ({
    id, tag: 'Other', name, line1: 'Plot 7, Jubilee Enclave', line2: 'Madhapur', city: 'Hyderabad 500033', phone,
  }),
} as const;
