import { DELIVERY } from '../data/catalog';
import { productCache } from '../api/client';
import type { Coupon, Product, ServiceMode } from '../models/types';

// The cache fills as the catalog loads (Splash warms it), so lines for products not seen yet resolve once it has.
export const getProduct = (id: string): Product | undefined => productCache[id];
export const allProducts = (): Product[] => Object.values(productCache);

export interface CartLine { product: Product; qty: number }

export function cartTotals(items: Record<string, number>, coupon: Coupon | null, service: ServiceMode = 'normal') {
  const lines: CartLine[] = Object.entries(items)
    .map(([id, qty]) => ({ product: getProduct(id), qty }))
    .filter((l): l is CartLine => !!l.product);
  const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
  const mrpTotal = lines.reduce((s, l) => s + l.product.mrp * l.qty, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  let couponOff = 0;
  let freeDelivery = false;
  if (coupon) {
    if (coupon.type === 'pct') couponOff = Math.min(Math.round((subtotal * coupon.value) / 100), coupon.cap ?? Infinity);
    if (coupon.type === 'flat') couponOff = coupon.value;
    if (coupon.type === 'delivery') freeDelivery = true;
  }
  const deliveryFee = subtotal === 0 || freeDelivery || subtotal >= DELIVERY.freeAbove ? 0 : DELIVERY.fee;
  const handling = subtotal ? DELIVERY.handling : 0;
  const rainFee = subtotal && service === 'rain' ? DELIVERY.rainFee : 0;
  const total = Math.max(0, subtotal - couponOff + deliveryFee + handling + rainFee);
  return {
    lines, subtotal, mrpTotal, savings: mrpTotal - subtotal + couponOff, couponOff, deliveryFee, handling, rainFee, total, count,
    toFree: Math.max(0, DELIVERY.freeAbove - subtotal),
  };
}
