// Copy for the Rain mode screen (service.jsx · RainModeScreen).
import { formatINR } from '../models/product';
import { SERVICE } from './catalog';

const r = SERVICE.rain;

export const RAIN = {
  title: 'Rain mode',
  badge: 'Heavy rain · Live',
  heading: `It’s pouring in ${r.area}`,
  sub: 'We’re still delivering — just a little slower, and safely.',
  stats: [
    { icon: 'clock', value: r.eta, label: 'Delivery time' },
    { icon: 'rupee', value: `+${formatINR(r.fee)}`, label: 'Rain fee' },
    { icon: 'truck', value: '42', label: 'Partners riding' },
  ] as const,
  changesTitle: 'What changes while it rains',
  changes: [
    { icon: 'clock', title: `Deliveries take ${r.delay} longer`, body: 'Riders slow down on wet roads. Live tracking stays accurate.' },
    { icon: 'rupee', title: `A ${formatINR(r.fee)} rain fee per order`, body: 'Every rupee goes to your delivery partner. It’s removed automatically when the rain stops.' },
    { icon: 'package', title: 'Extra-sealed packing', body: 'Leafy greens and herbs travel in water-resistant bags so nothing arrives soggy.' },
  ] as const,
  alert: { title: 'Tell me when it clears', body: 'We’ll notify you when rain mode ends.', label: 'Notify when rain mode ends', on: 'We’ll let you know when it clears', off: 'Rain alerts off' },
  tip: 'Please don’t ask riders to hurry in the rain. Tip them in the app if you can.',
  schedule: 'Schedule later',
  keepShopping: 'Continue shopping',
} as const;
