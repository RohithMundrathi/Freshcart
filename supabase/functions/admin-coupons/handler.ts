import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { STAFF } from '../_shared/staff.ts';

/** Limits in paise; the admin form uses the same ones. pricing.ts takes min(pct of subtotal, cap) for pct, value for flat. */
export const COUPON_LIMITS = { pct_min: 1, pct_max: 90, flat_min: 100, flat_max: 100_000, cap_min: 100, cap_max: 100_000, min_max: 1_000_000 } as const;

const int = (what: string) => z.number({ required_error: `Enter the ${what}.`, invalid_type_error: `Enter the ${what}.` }).int(`Enter the ${what} as a whole number.`);
const count = (what: string) => int(what).min(1, `The ${what} must be at least 1, or left empty for no limit.`).nullable().default(null);
const when = (what: string) => z.string().datetime({ offset: true, message: `Enter a valid ${what} date.` }).nullable().default(null);
const code = z.string({ required_error: 'Enter the coupon code.' }).trim().toUpperCase()
  .regex(/^[A-Z0-9]{3,20}$/, 'Use 3 to 20 letters or digits for the code, no spaces.');

const upsert = z.object({
  action: z.literal('upsert'),
  /** true = new coupon (refused if the code exists); false = edit an existing one (the code can't change). */
  is_new: z.boolean({ required_error: 'Say whether this is a new coupon.' }),
  code,
  title: z.string({ required_error: 'Enter a title.' }).trim().min(2, 'Enter a title.').max(40, 'Keep the title under 40 characters.'),
  detail: z.string({ required_error: 'Enter the detail line.' }).trim().min(2, 'Enter the detail line.').max(120, 'Keep the detail under 120 characters.'),
  type: z.enum(['pct', 'flat', 'delivery'], { errorMap: () => ({ message: 'Choose % off, flat ₹ off or free delivery.' }) }),
  value: int('value').min(0, 'The value can’t be below 0.'),
  cap_paise: int('maximum discount').nullable().default(null),
  min_paise: int('minimum order').min(0, 'The minimum order can’t be below ₹0.').max(COUPON_LIMITS.min_max, 'The minimum order can be at most ₹10,000.'),
  max_uses: count('total uses'),
  per_user_limit: count('uses per customer'),
  first_order_only: z.boolean().default(false),
  starts_at: when('start'),
  expires_at: when('end'),
  active: z.boolean().default(true),
});
export type CouponInput = z.infer<typeof upsert>;

const schema = z.discriminatedUnion('action', [
  upsert,
  z.object({ action: z.literal('set_active'), code, active: z.boolean({ required_error: 'Say whether to pause or resume it.' }) }),
], { errorMap: (issue, ctx) => ({ message: issue.code === 'invalid_union_discriminator' ? 'Unknown coupon action.' : ctx.defaultError }) });

/** Rules that depend on the type or on two fields; the first problem, or null. */
export function couponProblem(c: CouponInput): string | null {
  const L = COUPON_LIMITS;
  if (c.type === 'pct') {
    if (c.value < L.pct_min || c.value > L.pct_max) return `Percent off must be ${L.pct_min} to ${L.pct_max}.`;
    if (c.cap_paise !== null && (c.cap_paise < L.cap_min || c.cap_paise > L.cap_max)) return 'The maximum discount must be ₹1 to ₹1,000, or empty for no cap.';
  } else {
    if (c.cap_paise !== null) return 'Only % off coupons have a maximum discount.';
    if (c.type === 'flat' && (c.value < L.flat_min || c.value > L.flat_max)) return 'Flat discount must be ₹1 to ₹1,000.';
    if (c.type === 'delivery' && c.value !== 0) return 'A free delivery coupon has no value.';
  }
  if (c.starts_at && c.expires_at && new Date(c.expires_at) <= new Date(c.starts_at)) return 'The end date must be after the start date.';
  return null;
}

const COLS = 'code, title, detail, type, value, cap_paise, min_paise, max_uses, per_user_limit, first_order_only, starts_at, expires_at, active';
const failed = () => new HttpError(500, 'UPDATE_FAILED', 'We couldn’t save the coupon. Try again.');
const exists = (code: string) => new HttpError(409, 'COUPON_EXISTS', `${code} already exists. Edit it instead or use a different code.`);

/**
 * Creates, edits and pauses/resumes coupons (admins only). No delete: coupon_redemptions reference coupons, so pausing
 * (active = false) is the remove. Paused coupons leave coupons_public and checkout refuses them (COUPON_INVALID).
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.offers,
  run: async ({ admin, body }) => {
    const { data: row } = await admin.from('coupons').select('code').eq('code', body.code).maybeSingle();

    if (body.action === 'set_active') {
      if (!row) throw new HttpError(404, 'COUPON_NOT_FOUND', 'We couldn’t find that coupon. Refresh the list.');
      const { error } = await admin.from('coupons').update({ active: body.active }).eq('code', body.code);
      if (error) throw failed();
      return { code: body.code, active: body.active };
    }

    const problem = couponProblem(body);
    if (problem) throw new HttpError(400, 'VALIDATION', problem);
    const { action: _a, is_new, ...fields } = body;
    if (is_new) {
      if (row) throw exists(body.code);
      const { data, error } = await admin.from('coupons').insert(fields).select(COLS).single();
      if (error?.code === '23505') throw exists(body.code); // created by someone else between the check and the insert
      if (error || !data) throw failed();
      return data;
    }
    if (!row) throw new HttpError(404, 'COUPON_NOT_FOUND', 'We couldn’t find that coupon. Refresh the list.');
    const { code: _c, ...changes } = fields;
    const { data, error } = await admin.from('coupons').update(changes).eq('code', body.code).select(COLS).single();
    if (error || !data) throw failed();
    return data;
  },
});
