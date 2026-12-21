import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Product } from '../models/types';

/**
 * Other pack sizes of the cart's items, by variant group (each pack is its own product). Loaded when the set of groups
 * changes. A failure just leaves the dropdowns out: the line still shows its own pack.
 */
export function usePackSizes(groups: string[]): Record<string, Product[]> {
  const key = [...new Set(groups)].sort().join(',');
  const [packs, setPacks] = useState<Record<string, Product[]>>({});
  useEffect(() => {
    if (!key) return;
    let on = true;
    api.catalog.packs(key.split(',')).then((list) => {
      if (!on) return;
      const by: Record<string, Product[]> = {};
      for (const p of list) if (p.variantGroup) (by[p.variantGroup] ??= []).push(p);
      // Smallest pack first.
      Object.values(by).forEach((l) => l.sort((a, b) => a.price - b.price));
      setPacks(by);
    }, () => undefined);
    return () => { on = false; };
  }, [key]);
  return packs;
}
