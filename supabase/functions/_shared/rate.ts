import { HttpError } from './errors.ts';
import type { Db } from './supabase.ts';

/**
 * Coupon codes a customer may get wrong per minute, across validate-coupon, cart-quote and place-order (one shared key),
 * so no endpoint can be used to guess codes. Only unknown codes count in cart-quote and place-order: re-pricing a cart
 * with a code that works is not a guess.
 */
export const couponGuessLimit = (admin: Db, userId: string) => rateLimit(admin, `coupon:${userId}`, 20, 60);

/** Counts one call under `key` and refuses (429) once more than `max` land in `windowSec` seconds. Uses take_rate_token (service role only). */
export async function rateLimit(admin: Db, key: string, max: number, windowSec: number) {
  const { data, error } = await admin.rpc('take_rate_token', { p_key: key, p_max: max, p_window_sec: windowSec });
  if (error) throw new Error(error.message);
  if (data === false) throw new HttpError(429, 'RATE_LIMITED', 'Too many requests. Wait a minute and try again.');
}
