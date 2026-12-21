// Reads the rows the pricing and slot logic needs. All queries are scoped to the given user (service role bypasses RLS).
import { computeQuote, type CartLine, type CouponRule, type PriceSettings, type Quote } from './pricing.ts';
import { computeSlots, addDays, istNow, type ShopStatus, type SlotRow, type SlotsResult } from './slots.ts';
import { HttpError } from './errors.ts';
import type { Db } from './supabase.ts';

export interface QuoteBundle { quote: Quote; cart: CartLine[]; status: ShopStatus; settings: PriceSettings }

async function one<T>(q: PromiseLike<{ data: T | null; error: { message: string } | null }>, what: string): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  if (!data) throw new Error(`${what} is not configured`);
  return data;
}

export async function loadShopStatus(admin: Db): Promise<ShopStatus> {
  return one(admin.from('service_status').select('mode, opens_at, closes_at, last_order_at, rain_area, rain_delay, message, instant_enabled, instant_min_minutes, instant_max_minutes').single(), 'service_status');
}

/** The user's cart priced with the current settings and, if given, a coupon. This is what cart-quote, validate-coupon and place-order share. */
export async function loadQuote(admin: Db, userId: string, couponCode: string | null | undefined, now: Date): Promise<QuoteBundle> {
  const [cartRes, settings, status] = await Promise.all([
    admin.from('cart_items').select('qty, products(id, name, unit, price_paise, mrp_paise, stock, is_active)').eq('user_id', userId),
    one<PriceSettings>(admin.from('app_settings').select('delivery_fee_paise, free_above_paise, handling_fee_paise, rain_fee_paise').single(), 'app_settings'),
    loadShopStatus(admin),
  ]);
  if (cartRes.error) throw new Error(cartRes.error.message);
  // deno-lint-ignore no-explicit-any
  const cart: CartLine[] = (cartRes.data ?? []).filter((r: any) => r.products).map((r: any) => ({
    product_id: r.products.id, name: r.products.name, unit: r.products.unit, qty: r.qty, price_paise: r.products.price_paise,
    mrp_paise: r.products.mrp_paise, stock: r.products.stock, is_active: r.products.is_active,
  }));

  let coupon = null;
  const code = couponCode?.trim().toUpperCase();
  if (code) {
    const [rule, total, byUser, orders] = await Promise.all([
      admin.from('coupons').select('*').eq('code', code).maybeSingle(),
      admin.from('coupon_redemptions').select('id', { count: 'exact', head: true }).eq('coupon_code', code).is('released_at', null),
      admin.from('coupon_redemptions').select('id', { count: 'exact', head: true }).eq('coupon_code', code).eq('user_id', userId).is('released_at', null),
      admin.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', userId).neq('status', 'cancelled'),
    ]);
    coupon = {
      code,
      rule: (rule.data ?? null) as CouponRule | null,
      usage: { total: total.count ?? 0, byUser: byUser.count ?? 0, userOrders: orders.count ?? 0 },
    };
  }
  return { quote: computeQuote({ lines: cart, coupon, settings, mode: status.mode, now }), cart, status, settings };
}

/** Slots for the next 5 days with capacity taken from live orders. */
export async function loadSlotDays(admin: Db, now: Date): Promise<SlotsResult & { slots: SlotRow[]; status: ShopStatus }> {
  const today = istNow(now).date;
  const [slotsRes, status, ordersRes] = await Promise.all([
    admin.from('delivery_slots').select('id, label, note, cutoff_hour, capacity').order('sort'),
    loadShopStatus(admin),
    admin.from('orders').select('slot_id, slot_date').gte('slot_date', today).lte('slot_date', addDays(today, 4)).neq('status', 'cancelled'),
  ]);
  if (slotsRes.error) throw new Error(slotsRes.error.message);
  if (ordersRes.error) throw new Error(ordersRes.error.message);
  const booked: Record<string, number> = {};
  for (const o of (ordersRes.data ?? []) as { slot_id: string | null; slot_date: string }[]) {
    if (o.slot_id) booked[`${o.slot_date}|${o.slot_id}`] = (booked[`${o.slot_date}|${o.slot_id}`] ?? 0) + 1;
  }
  const slots = (slotsRes.data ?? []) as SlotRow[];
  return { ...computeSlots({ now, slots, booked, status }), slots, status };
}

export function requireNonEmpty(cart: CartLine[]) {
  if (cart.length === 0) throw new HttpError(400, 'CART_EMPTY', 'Your cart is empty. Add something to order.');
}
