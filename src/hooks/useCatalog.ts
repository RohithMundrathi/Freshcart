import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import type { HomeFeed } from '../models/types';
import { useToast, useUIStore } from '../state';

export type CatalogStatus = 'loading' | 'ready' | 'empty' | 'error';

const NO_FEED: HomeFeed = { categories: [], popular: [], best: [], arrival: [], deal: [], bundle: { products: [], discount: 0 } };

/**
 * The Home shelves (categories, popular, best sellers, arrivals, deals, bundle). `status` drives the Skeleton / EmptyState; a failed load raises an
 * error Toast with "Try again" and keeps whatever was already on screen. `refresh` is for pull-to-refresh.
 */
export function useCatalog() {
  const toast = useToast();
  const version = useUIStore((s) => s.catalogVersion);
  const [feed, setFeed] = useState<HomeFeed>(NO_FEED);
  const [status, setStatus] = useState<CatalogStatus>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const alive = useRef(true);
  const seq = useRef(0);
  const hasData = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const load = useCallback(async (mode: 'initial' | 'refresh') => {
    const mine = ++seq.current;
    if (mode === 'initial' && !hasData.current) setStatus('loading');
    if (mode === 'refresh') setRefreshing(true);
    try {
      const f = await api.catalog.home();
      if (!alive.current || mine !== seq.current) return;
      setFeed(f);
      hasData.current = f.categories.length > 0 || f.popular.length > 0;
      setStatus(hasData.current ? 'ready' : 'empty');
    } catch (e) {
      if (!alive.current || mine !== seq.current) return;
      if (!hasData.current) setStatus('error');
      toast.show({
        type: 'error', message: 'Couldn’t load the shelves', detail: e instanceof Error ? e.message : 'Check your connection and try again.',
        action: 'Try again', onAction: () => { load('initial'); }, duration: 4000,
      });
    }
    if (alive.current && mine === seq.current) setRefreshing(false);
  }, [toast]);

  // `version` changes after a rating moves a product's stars: reload quietly (no skeleton once there is data).
  useEffect(() => { load('initial'); }, [load, version]);

  return { feed, categories: feed.categories, status, refreshing, reload: () => load('initial'), refresh: () => load('refresh') };
}
