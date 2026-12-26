// The only place prices, fees, discounts and totals are computed. Everything is integer paise.
// Mirrors the app's cartTotals (src/state/selectors.ts): same rounding, same free-delivery rule.

export type ServiceMode = 'normal' | 'rain' | 'closed';

export interface PriceSettings {
  delivery_fee_paise: number;
  free_above_paise: number;
  handling_fee_paise: number;
  rain_fee_paise: number;
}

export interface CartLine {
  product_id: string;
  name: string;
  unit: string;
  qty: number;
  price_paise: number;
  mrp_paise: number;
  stock: number;
  is_active: boolean;
}

export interface CouponRule {
  code: string;
  title: string;
  detail: string;
  type: 'pct' | 'flat' | 'delivery';
  /** pct: percent, flat: paise. */
  value: number;
  cap_paise: number | null;
  min_paise: number;
  first_order_only: boolean;
  active: boolean;
  starts_at: string | null;
  expires_at: string | null;
  max_uses: number | null;
  per_user_limit: number | null;
}

export interface CouponUsage {
  /** Redemptions by everyone, not released. */
  total: number;
  /** Redemptions by this user, not released. */
  byUser: number;
  /** This user's orders that were not cancelled. */
  userOrders: number;
}

export interface CouponError { code: string; message: string }
export type CouponCheck = { ok: true; discount_paise: number; free_delivery: boolean } | ({ ok: false } & CouponError);

/** ₹1,240 with Indian digit grouping. Rounds to whole rupees. */
export function inr(paise: number): string {
  const s = String(Math.round(Math.abs(paise) / 100));
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  return (paise < 0 ? '-' : '') + '₹' + (rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3);
}

/** Whether `c` can be used right now by this person on a cart worth `subtotal` paise, and what it takes off. */
export function checkCoupon(c: CouponRule | null, code: string, subtotal: number, usage: CouponUsage, now: Date): CouponCheck {
  const bad = (code: string, message: string): CouponCheck => ({ ok: false, code, message });
  if (!c || !c.active) return bad('COUPON_INVALID', 'This coupon code isn’t valid');
  if (c.starts_at && new Date(c.starts_at) > now) return bad('COUPON_NOT_STARTED', `${c.code} isn’t live yet`);
  if (c.expires_at && new Date(c.expires_at) <= now) return bad('COUPON_EXPIRED', `${c.code} has expired`);
  if (c.first_order_only && usage.userOrders > 0) return bad('COUPON_FIRST_ORDER', `${c.code} is for your first order only`);
  if (c.max_uses !== null && usage.total >= c.max_uses) return bad('COUPON_EXHAUSTED', `${c.code} has been fully claimed`);
  if (c.per_user_limit !== null && usage.byUser >= c.per_user_limit) return bad('COUPON_USER_LIMIT', `You’ve already used ${c.code}`);
  if (subtotal < c.min_paise) {
    const need = Math.ceil((c.min_paise - subtotal) / 100) * 100;
    return bad('COUPON_MIN_SUBTOTAL', `Add ${inr(need)} more to use ${c.code}`);
  }
  if (c.type === 'delivery') return { ok: true, discount_paise: 0, free_delivery: true };
  const off = c.type === 'pct' ? Math.min(Math.round((subtotal * c.value) / 100), c.cap_paise ?? Infinity) : c.value;
  return { ok: true, discount_paise: Math.min(off, subtotal), free_delivery: false };
}

export interface QuoteLine {
  product_id: string;
  name: string;
  unit: string;
  qty: number;
  price_paise: number;
  mrp_paise: number;
  line_total_paise: number;
  /** False when the product is inactive or there is less stock than `qty`; such lines are left out of the totals. */
  available: boolean;
}

/**
 * Most of one product a single order may hold, so one account cannot buy up a product's whole stock. The app's quantity
 * stepper stops here too (MAX_LINE_QTY in src/models/product.ts), and order_items has the same check (20261226130000).
 */
export const MAX_LINE_QTY = 20;

export interface StockWarning {
  product_id: string;
  name: string;
  code: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'UNAVAILABLE' | 'QTY_LIMIT';
  message: string;
  /** How many can be ordered now. */
  available_qty: number;
}

export interface Quote {
  lines: QuoteLine[];
  subtotal_paise: number;
  mrp_total_paise: number;
  discount_paise: number;
  delivery_paise: number;
  handling_paise: number;
  rain_paise: number;
  total_paise: number;
  savings_paise: number;
  free_delivery: boolean;
  /** The delivery fee that free delivery saved (0 when delivery is charged or the cart is empty). */
  delivery_waived_paise: number;
  /** How much more to add for free delivery (0 once reached or with a free-delivery coupon). */
  amount_to_free_delivery_paise: number;
  coupon: { code: string; title: string; detail: string; type: CouponRule['type']; discount_paise: number; free_delivery: boolean } | null;
  coupon_error: CouponError | null;
  warnings: StockWarning[];
  service_mode: ServiceMode;
}

export interface QuoteInput {
  lines: CartLine[];
  /** The code the person typed, its row (null if no such coupon), and their usage. */
  coupon: { code: string; rule: CouponRule | null; usage: CouponUsage } | null;
  settings: PriceSettings;
  mode: ServiceMode;
  now: Date;
}

export function computeQuote({ lines, coupon, settings, mode, now }: QuoteInput): Quote {
  const warnings: StockWarning[] = [];
  const out: QuoteLine[] = lines.map((l) => {
    const available = l.is_active && l.stock >= l.qty && l.qty <= MAX_LINE_QTY;
    if (!l.is_active) {
      warnings.push({ product_id: l.product_id, name: l.name, code: 'UNAVAILABLE', available_qty: 0, message: `${l.name} isn’t available any more. Remove it to continue.` });
    } else if (l.stock <= 0) {
      warnings.push({ product_id: l.product_id, name: l.name, code: 'OUT_OF_STOCK', available_qty: 0, message: `${l.name} is out of stock. Remove it to continue.` });
    } else if (l.stock < l.qty && l.stock <= MAX_LINE_QTY) {
      warnings.push({ product_id: l.product_id, name: l.name, code: 'LOW_STOCK', available_qty: l.stock, message: `Only ${l.stock} ${l.name} left. Reduce the quantity to order it.` });
    } else if (l.qty > MAX_LINE_QTY) {
      warnings.push({ product_id: l.product_id, name: l.name, code: 'QTY_LIMIT', available_qty: MAX_LINE_QTY, message: `You can order up to ${MAX_LINE_QTY} of ${l.name}. Reduce the quantity to continue.` });
    }
    return {
      product_id: l.product_id, name: l.name, unit: l.unit, qty: l.qty, price_paise: l.price_paise, mrp_paise: l.mrp_paise,
      line_total_paise: l.price_paise * l.qty, available,
    };
  });

  const buy = out.filter((l) => l.available);
  const subtotal = buy.reduce((s, l) => s + l.line_total_paise, 0);
  const mrpTotal = buy.reduce((s, l) => s + l.mrp_paise * l.qty, 0);

  let discount = 0;
  let couponFreeDelivery = false;
  let couponOut: Quote['coupon'] = null;
  let couponError: CouponError | null = null;
  if (coupon) {
    const r = checkCoupon(coupon.rule, coupon.code, subtotal, coupon.usage, now);
    if (r.ok && coupon.rule) {
      discount = r.discount_paise;
      couponFreeDelivery = r.free_delivery;
      couponOut = { code: coupon.rule.code, title: coupon.rule.title, detail: coupon.rule.detail, type: coupon.rule.type, discount_paise: discount, free_delivery: r.free_delivery };
    } else if (!r.ok) {
      couponError = { code: r.code, message: r.message };
    }
  }

  const freeDelivery = subtotal > 0 && (couponFreeDelivery || subtotal >= settings.free_above_paise);
  const delivery = subtotal === 0 || freeDelivery ? 0 : settings.delivery_fee_paise;
  const handling = subtotal > 0 ? settings.handling_fee_paise : 0;
  const rain = subtotal > 0 && mode === 'rain' ? settings.rain_fee_paise : 0;
  const total = Math.max(0, subtotal - discount + delivery + handling + rain);

  return {
    lines: out,
    subtotal_paise: subtotal,
    mrp_total_paise: mrpTotal,
    discount_paise: discount,
    delivery_paise: delivery,
    handling_paise: handling,
    rain_paise: rain,
    total_paise: total,
    savings_paise: mrpTotal - subtotal + discount,
    free_delivery: freeDelivery,
    delivery_waived_paise: freeDelivery ? settings.delivery_fee_paise : 0,
    amount_to_free_delivery_paise: couponFreeDelivery ? 0 : Math.max(0, settings.free_above_paise - subtotal),
    coupon: couponOut,
    coupon_error: couponError,
    warnings,
    service_mode: mode,
  };
}
