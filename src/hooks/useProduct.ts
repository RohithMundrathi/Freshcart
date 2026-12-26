import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { DETAILS } from '../data/details';
import type { Product, Review } from '../models/types';
import { useToast } from '../state';

export type ProductStatus = 'loading' | 'ready' | 'missing' | 'error';

/** One product, its reviews and the related shelf. Failures show a Toast with Try again and leave `status` at `error`. */
export function useProduct(id: string) {
  const toast = useToast();
  const [status, setStatus] = useState<ProductStatus>('loading');
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [histogram, setHistogram] = useState<number[]>([]);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => { setStatus('loading'); setAttempt((n) => n + 1); }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const d = await api.catalog.detail(id);
        if (!live) return;
        if (!d) { setProduct(null); setStatus('missing'); return; }
        setProduct(d.product); setReviews(d.reviews); setRelated(d.related); setHistogram(d.histogram);
        setStatus('ready');
      } catch {
        if (!live) return;
        setStatus('error');
        toast.show({ type: 'error', message: DETAILS.errorToast, action: 'Try again', onAction: reload });
      }
    })();
    return () => { live = false; };
  }, [id, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Pull-to-refresh: reload in place, no Skeleton. A failure keeps what is on screen. */
  const refresh = useCallback(async () => {
    try {
      const d = await api.catalog.detail(id);
      if (!d) return;
      setProduct(d.product); setReviews(d.reviews); setRelated(d.related); setHistogram(d.histogram);
    } catch { /* keep what is on screen */ }
  }, [id]);

  return { status, product, reviews, related, histogram, reload, refresh };
}
