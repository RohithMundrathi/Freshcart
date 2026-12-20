// Copy for the Shop closed screen (service.jsx · ShopClosedScreen).
import { SERVICE } from './catalog';

const c = SERVICE.closed;

export const CLOSED = {
  eyebrow: 'Shop closed',
  heading: 'We’re closed for the night',
  sub: 'Our riders and packers are resting. Fresh stock arrives from the farms at dawn.',
  opensAt: `Opens today at ${c.reopens}`,
  earliest: { label: 'Earliest delivery', value: c.firstSlot, badge: 'Pre-order' },
  saved: { title: 'Your cart is saved', summary: (n: number, total: string) => `${n} item${n > 1 ? 's' : ''} · ${total}`, view: 'View' },
  notify: { title: 'Notify me when you open', body: `One alert at ${c.reopens}. No spam.`, label: 'Notify me when the shop opens', on: `We’ll ping you at ${c.reopens}` },
  hoursTitle: 'Store hours',
  hours: [
    ['Every day', `${SERVICE.hours.opens} – ${SERVICE.hours.closes}`],
    ['Last same-day order', '9:30 PM'],
    ['First morning slot', '7:00 – 9:00 AM'],
  ] as const,
  browse: 'Browse',
  preorder: (n: number) => (n ? `Pre-order ${n} item${n > 1 ? 's' : ''}` : 'Start a pre-order'),
  reopensInMin: c.reopensInMin,
} as const;
