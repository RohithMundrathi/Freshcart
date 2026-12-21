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
  const [listed, setListed] = useState<'loading' | 'ready' | 'error'>('loading');
  const [nonce, setNonce] = useState(0);

  // The coupon list (Savings corner and the coupons screen). A failure just leaves them out (the coupons screen offers a retry).
  useEffect(() => {
    let on = true;
    setListed('loading');
    api.coupons.list().then((l) => { if (on) { setOffers(l); setListed('ready'); } }, () => { if (on) setListed('error'); });
    return () => { on = false; };
  }, [nonce]);

  /** Resolves true once the coupon is applied. */
  const apply = async (code: string): Promise<boolean> => {
    setBusy(true); setErr('');
    let ok = false;
    try {
      const c = await api.coupons.validate(code, cart.totals.subtotal, cart.items);
      cart.applyCoupon(c);
      toast.show({ type: 'success', message: CART.couponApplied(c.code).message, detail: c.title });
      ok = true;
    } catch (e) {
      if (e instanceof ApiError && e.kind === 'network') toast.show({ type: 'error', message: CART.couponNetwork, detail: e.message });
      else { setErr((e as Error).message); toast.show({ type: 'error', message: CART.couponFailed, detail: (e as Error).message }); }
    }
    setBusy(false);
    return ok;
  };

  return { applied: cart.coupon, offers, listed, reload: () => setNonce((n) => n + 1), busy, err, apply, remove: () => { setErr(''); cart.applyCoupon(null); } };
}
