import type { ProductQuery } from './types';

/** Listing filters as the Filter sheet edits them. `maxPrice` at `PRICE_MAX` means "any price". */
export interface Filters {
  category: string;
  organic: boolean;
  inStock: boolean;
  /** Minimum discount in percent; 0 = any. */
  minDiscount: number;
  maxPrice: number;
  sort: string;
}

export const PRICE_MIN = 20;
export const PRICE_MAX = 200;
export const PRICE_STEP = 10;
export const DISCOUNT_STEPS = [0, 10, 20, 25] as const;

export const DEFAULT_FILTERS: Filters = { category: 'all', organic: false, inStock: false, minDiscount: 0, maxPrice: PRICE_MAX, sort: 'popular' };

/** Active filters, counting category. The sort is not a filter. */
export const countFilters = (f: Filters): number =>
  Number(f.category !== 'all') + Number(f.organic) + Number(f.inStock) + Number(f.minDiscount > 0) + Number(f.maxPrice < PRICE_MAX);

/** Filters plus a search string, as the products query. "Any price" sends no price cap. */
export const toQuery = (f: Filters, q: string): ProductQuery => ({
  q, category: f.category, organic: f.organic, inStock: f.inStock, minDiscount: f.minDiscount, sort: f.sort,
  ...(f.maxPrice < PRICE_MAX ? { maxPrice: f.maxPrice } : null),
});
