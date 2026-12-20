import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Category } from '../models/types';

/** Category list for chips and the filter sheet. A failure leaves it empty; the screen's own product call reports the error. */
export function useCategories(): Category[] {
  const [list, setList] = useState<Category[]>([]);
  useEffect(() => {
    let live = true;
    api.catalog.categories().then((r) => { if (live) setList(r); }, () => {});
    return () => { live = false; };
  }, []);
  return list;
}
