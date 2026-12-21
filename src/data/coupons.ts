// Copy for the Coupons screen and its coupon cards.
import type { Coupon } from '../models/types';
import { formatINR } from '../models/product';

const above = (min: number) => (min > 0 ? `on orders above ${formatINR(min)}` : 'on any order');

export const COUPONS_SCREEN = {
  title: 'Apply coupon',
  available: 'Available coupons',
  unavailable: 'More offers',
  empty: { title: 'No coupons right now', message: 'Check back soon for new offers.' },
  failed: { title: 'Couldn’t load coupons', message: 'Check your connection and try again.', action: 'Try again' },
  apply: 'Apply',
  applied: 'Applied',
  /** Rendered uppercase on the card's strip. */
  strip: (c: Coupon) => (c.type === 'pct' ? `${c.value}% off` : c.type === 'flat' ? `${formatINR(c.value)} off` : 'Free delivery'),
  headline: (c: Coupon) => (c.type === 'pct' ? `Get ${c.value}% off` : c.type === 'flat' ? `Get ${formatINR(c.value)} off` : 'Get free delivery'),
  detail: (c: Coupon) => {
    const what = c.type === 'pct' ? `${c.value}% off` : c.type === 'flat' ? `${formatINR(c.value)} off` : 'free delivery';
    const cap = c.type === 'pct' && c.cap ? ` Maximum discount: ${formatINR(c.cap)}.` : '';
    return `Use code ${c.code} & get ${what} ${above(c.min)}.${cap}`;
  },
  addMore: (v: string) => `Add ${v} more to avail this offer`,
} as const;
