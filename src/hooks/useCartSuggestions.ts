import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Product } from '../models/types';

const MAX = 8;

/**
 * "Goes well with your cart": in-stock products from the category most of the cart's items share, minus what is
 * already in the cart (and other packs of it). The category list is fetched when that category changes; the rest is local.
 */
export function useCartSuggestions(lines: { product: Product }[]): Product[] {
  const counts: Record<string, number> = {};
  lines.forEach(({ product }) => product.category.forEach((c) => { counts[c] = (counts[c] || 0) + 1; }));
  const category = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b))[0] ?? '';
  const [list, setList] = useState<Product[]>([]);
  useEffect(() => {
    if (!category) return;
    let on = true;
    api.catalog.products({ category, inStock: true }).then((l) => { if (on) setList(l); }, () => undefined);
    return () => { on = false; };
  }, [category]);
  const inCart = new Set(lines.map((l) => l.product.id));
  const groups = new Set(lines.map((l) => l.product.variantGroup).filter(Boolean));
  return list.filter((p) => !inCart.has(p.id) && p.stock > 0 && !(p.variantGroup && groups.has(p.variantGroup))).slice(0, MAX);
}
