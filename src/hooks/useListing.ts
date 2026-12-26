import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '../api/client';
import type { Filters } from '../models/filters';
import { toQuery } from '../models/filters';
import type { Product } from '../models/types';
import { useToast } from '../state';

/**
 * Products for a search and filter set. `items` is null while loading (show Skeletons). A failed call raises an error
 * Toast with "Try again" and reports `failed` so the screen can show an EmptyState instead of "no matches".
 */
export function useListing(q: string, filters: Filters) {
  const toast = useToast();
  const [items, setItems] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    setItems(null); setFailed(false);
    api.catalog.products(toQuery(filters, q)).then(
      (r) => { if (live) setItems(r); },
      (e) => {
        if (!live) return;
        setItems([]); setFailed(true);
        toast.show({
          type: 'error', message: 'Couldn’t load products', detail: e instanceof Error ? e.message : 'Check your connection and try again.',
          action: 'Try again', onAction: reload, duration: 4000,
        });
      },
    );
    return () => { live = false; };
  }, [q, filters, nonce, toast, reload]);

  // Coming back to the tab re-checks quietly (no Skeleton), so products hidden or restored by the admin meanwhile update.
  const args = useRef({ q, filters }); args.current = { q, filters };
  const seen = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!seen.current) { seen.current = true; return; }
    let live = true;
    api.catalog.products(toQuery(args.current.filters, args.current.q)).then((r) => { if (live) setItems(r); }, () => undefined);
    return () => { live = false; };
  }, []));

  /** Pull-to-refresh: re-check without a Skeleton. */
  const refresh = useCallback(() => api.catalog.products(toQuery(args.current.filters, args.current.q)).then((r) => { setItems(r); setFailed(false); }, () => undefined), []);

  return { items, failed, reload, refresh };
}
