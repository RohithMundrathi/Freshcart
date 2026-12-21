import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { getProduct, useCartStore } from '../state';

/**
 * Cart totals only count products already in the product cache, so a cart restored from storage (or filled from a screen
 * that never loaded the catalogue) could read as empty while the tab badge counts its items. This loads the catalogue
 * once when the cart holds ids the cache doesn't know. Returns false while that load runs.
 */
export function useCartProducts(): boolean {
  const missing = useCartStore((s) => Object.keys(s.items).filter((id) => !getProduct(id)).sort().join(','));
  const [tried, setTried] = useState('');
  useEffect(() => {
    if (!missing || tried === missing) return;
    let live = true;
    // Whatever happens, stop waiting: a product that is deleted or hidden stays unknown, and the quote handles it.
    api.catalog.products().finally(() => { if (live) setTried(missing); });
    return () => { live = false; };
  }, [missing, tried]);
  return !missing || tried === missing;
}
