// Product model helpers — pure functions, no UI.
import type { Product, ProductQuery, RawProduct, Unit } from './types';

export const UNIT_LABEL: Record<Unit, string> = { kg: 'kg', '500g': '500 g', '250g': '250 g', piece: 'piece', bunch: 'bunch', dozen: 'dozen' };

/** ₹ with Indian digit grouping, no decimals. Grouped manually so output never depends on the device's ICU data. */
export const formatINR = (n: number): string => {
  const s = String(Math.round(Math.abs(n)));
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3;
  return (n < 0 ? '-' : '') + '₹' + grouped;
};

export const discountPct = (p: Pick<Product, 'price' | 'mrp'>): number =>
  p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;

/** Most of one product an order may hold; the server refuses more (MAX_LINE_QTY in supabase/functions/_shared/pricing.ts). */
export const MAX_LINE_QTY = 20;

export const unitLabel = (p: Pick<Product, 'unit'>): string => UNIT_LABEL[p.unit] || p.unit;

/** The quantity one tap adds: the pack ("5 kg") if set, else the unit with a count ("1 kg", "500 g", "1 bunch"). */
export const packLabel = (p: Pick<Product, 'unit' | 'pack'>): string => {
  if (p.pack) return p.pack;
  const u = unitLabel(p);
  return /^\d/.test(u) ? u : `1 ${u}`;
};

export type StockState = 'out' | 'low' | 'in';
export const stockState = (p: Pick<Product, 'stock'>): StockState => (p.stock <= 0 ? 'out' : p.stock <= 8 ? 'low' : 'in');

export const stockText = (p: Pick<Product, 'stock'>): string => {
  const s = stockState(p);
  return s === 'out' ? 'Out of stock' : s === 'low' ? `Only ${p.stock} left` : 'In stock';
};

/** Normalise a raw API record into the Product shape the UI expects. */
export function toProduct(raw: RawProduct): Product {
  return {
    id: raw.id, name: raw.name, art: raw.art, tint: raw.tint || 'neutral',
    category: raw.category, price: raw.price, mrp: raw.mrp ?? raw.price, unit: raw.unit,
    rating: raw.rating ?? 0, reviews: raw.reviews ?? 0, stock: raw.stock ?? 0,
    organic: !!raw.organic, fresh: !!raw.fresh, origin: raw.origin || '', description: raw.description || '',
    quality: raw.quality || [], tags: raw.tags || [], popularity: raw.popularity ?? 0,
  };
}

/** Apply listing filters + sort. Mirrors what a backend /products?… endpoint would do. */
export function queryProducts(
  list: Product[],
  { q = '', category = 'all', organic = false, inStock = false, minDiscount = 0, maxPrice = Infinity, sort = 'popular' }: ProductQuery = {},
): Product[] {
  const needle = q.trim().toLowerCase();
  let out = list.filter((p) =>
    (!needle || p.name.toLowerCase().includes(needle) || p.category.some((c) => c.includes(needle))) &&
    (category === 'all' || p.category.includes(category)) &&
    (!organic || p.organic) && (!inStock || p.stock > 0) &&
    discountPct(p) >= minDiscount && p.price <= maxPrice);
  const by: Record<string, (a: Product, b: Product) => number> = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    popular: (a, b) => b.popularity - a.popularity,
    rating: (a, b) => b.rating - a.rating,
    discount: (a, b) => discountPct(b) - discountPct(a),
  };
  if (by[sort]) out = [...out].sort(by[sort]);
  return out;
}

export const SORT_OPTIONS = [
  { value: 'popular', label: 'Popularity' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'discount', label: 'Biggest discount' },
];
