// Copy and demo timings for the Order tracking screen (orders.jsx · OrderTrackingScreen).
import { AGENT } from './catalog';

export const TRACKING = {
  title: 'Track order',
  skeletons: 3,
  empty: { title: 'Order not found', message: 'We couldn’t find this order. Check your orders list instead.', action: 'View orders' },
  mapLabel: 'Live map showing delivery partner approaching your address',
  mapOpen: 'Open the full map',
  mapTitle: 'Live map',
  mapClose: 'Close the map',
  openInGoogleMaps: 'Open in Google Maps',
  googleMapsFailed: 'Couldn’t open Google Maps.',
  mapCaption: 'Live · updated just now',
  /** Map badge once the order is delivered: nothing is live any more. */
  mapDelivered: 'Delivered',
  live: {
    unavailable: 'Waiting for the delivery partner’s location',
    atStore: 'Your order is being prepared at the store',
    updated: (s: number) => (s < 5 ? 'Updated just now' : s < 60 ? `Updated ${s} s ago` : `Updated ${Math.floor(s / 60)} min ago`),
    away: (n: number) => `${n} min away`,
  },
  /** Milliseconds between automatic status steps (demo). */
  advanceMs: 5000,
  eta: {
    normal: ['25–30 min', '20–25 min', '15–20 min', '8–12 min'],
    rain: ['40–50 min', '35–45 min', '30–40 min', '18–25 min'],
    delivered: 'Delivered',
  },
  times: ['9:42 AM', '9:44 AM', '10:05 AM', '12:48 PM', '1:21 PM'],
  deliveredAtFallback: '1:21 PM',
  /** Instant orders: the latest promised arrival instead of the generic ETA list. */
  instantBy: (time: string) => `By ${time}`,
  labels: { delivered: 'Delivered at', status: 'Status', arrival: 'Estimated arrival', cancelled: 'Cancelled' },
  rainNote: `Heavy rain on the route. ${AGENT.name.split(' ')[0]} is riding safely — thanks for your patience.`,
  agent: { message: 'Message delivery partner', call: (n: string) => `Call ${n}` },
  items: (n: number) => `Items · ${n}`,
  paidVia: (m: string) => `Paid via ${m}`,
  toPay: (m: string) => `To pay · ${m}`,
  wallet: 'Wallet',
  rate: {
    cta: 'Rate your order',
    ctaBody: 'Tell us how it went. It takes 10 seconds.',
  },

  deliveringTo: 'Delivering to',
  cancel: 'Cancel order',
  confirm: {
    title: 'Cancel this order?', message: 'You can cancel until your order is packed. Any amount paid will be refunded to the original method.',
    confirm: 'Cancel order', cancel: 'Keep order',
  },
  cancelled: { message: 'Order cancelled', detail: 'Refund initiated' },
  cancelFailed: 'Couldn’t cancel the order',
  callFailed: 'Couldn’t open the dialler',
  step: (name: string, id: string) => ({ message: name, detail: `Order ${id}` }),
} as const;
