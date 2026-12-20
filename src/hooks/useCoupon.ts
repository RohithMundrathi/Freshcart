import { useEffect, useState } from 'react';
import { ApiError, api } from '../api/client';
import { CART } from '../data/cart';
import type { Coupon } from '../models/types';
import { useCart, useToast } from '../state';

/** Apply / remove a coupon against the API. Validation errors show next to the field; network failures show a Toast. */
export function useCoupon() {
  const cart = useCart();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [offers, setOffers] = useState<Coupon[]>([]);

  // The offer chips under the field. A failure just leaves them out.
  useEffect(() => {
    let on = true;
    api.coupons.list().then((l) => { if (on) setOffers(l); }, () => undefined);
    return () => { on = false; };
  }, []);

  const apply = async (code: string) => {
    setBusy(true); setErr('');
    try {
      const c = await api.coupons.validate(code, cart.totals.subtotal, cart.items);
      cart.applyCoupon(c);
      toast.show({ type: 'success', message: CART.couponApplied(c.code).message, detail: c.title });
    } catch (e) {
      if (e instanceof ApiError && e.kind === 'network') toast.show({ type: 'error', message: CART.couponNetwork, detail: e.message });
      else { setErr((e as Error).message); toast.show({ type: 'error', message: CART.couponFailed, detail: (e as Error).message }); }
    }
    setBusy(false);
  };

  return { applied: cart.coupon, offers, busy, err, apply, remove: () => { setErr(''); cart.applyCoupon(null); } };
}
