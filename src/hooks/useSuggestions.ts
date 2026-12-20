import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Product } from '../models/types';

/** Debounce before asking the API, so typing doesn't fire a request per keystroke. */
const DEBOUNCE_MS = 200;

/** Product suggestions for a search box. Stale answers are dropped; a failed lookup just shows no suggestions. */
export function useSuggestions(query: string): Product[] {
  const [list, setList] = useState<Product[]>([]);
  useEffect(() => {
    const q = query.trim();
    if (!q) { setList([]); return; }
    let live = true;
    const t = setTimeout(() => {
      api.catalog.suggestions(q).then((r) => { if (live) setList(r); }, () => { if (live) setList([]); });
    }, DEBOUNCE_MS);
    return () => { live = false; clearTimeout(t); };
  }, [query]);
  return list;
}
