// Product model helpers — pure functions, no UI.

export const UNIT_LABEL = { kg: 'kg', '500g': '500 g', '250g': '250 g', piece: 'piece', bunch: 'bunch', dozen: 'dozen' };

export const formatINR = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

export const discountPct = (p) => (p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0);

export const unitLabel = (p) => UNIT_LABEL[p.unit] || p.unit;

export const stockState = (p) => (p.stock <= 0 ? 'out' : p.stock <= 8 ? 'low' : 'in');

export const stockText = (p) => {
  const s = stockState(p);
  return s === 'out' ? 'Out of stock' : s === 'low' ? `Only ${p.stock} left` : 'In stock';
};

/** Normalise a raw API record into the Product shape the UI expects. */
export function toProduct(raw) {
  return {
    id: raw.id, name: raw.name, art: raw.art, tint: raw.tint || 'neutral',
    category: raw.category, price: raw.price, mrp: raw.mrp ?? raw.price, unit: raw.unit,
    rating: raw.rating ?? 0, reviews: raw.reviews ?? 0, stock: raw.stock ?? 0,
    organic: !!raw.organic, fresh: !!raw.fresh, origin: raw.origin || '', description: raw.description || '',
    quality: raw.quality || [], tags: raw.tags || [], popularity: raw.popularity ?? 0,
  };
}

/** Apply listing filters + sort. Mirrors what a backend /products?… endpoint would do. */
export function queryProducts(list, { q = '', category = 'all', organic = false, inStock = false, minDiscount = 0, maxPrice = Infinity, sort = 'popular' } = {}) {
  const needle = q.trim().toLowerCase();
  let out = list.filter((p) =>
    (!needle || p.name.toLowerCase().includes(needle) || p.category.some((c) => c.includes(needle))) &&
    (category === 'all' || p.category.includes(category)) &&
    (!organic || p.organic) && (!inStock || p.stock > 0) &&
    discountPct(p) >= minDiscount && p.price <= maxPrice);
  const by = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    popular: (a, b) => b.popularity - a.popularity,
    rating: (a, b) => b.rating - a.rating,
    discount: (a, b) => discountPct(b) - discountPct(a),
  }[sort];
  if (by) out = [...out].sort(by);
  return out;
}

export const SORT_OPTIONS = [
  { value: 'popular', label: 'Popularity' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Highest Rated' },
  { value: 'discount', label: 'Biggest Discount' },
];
