import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { STAFF } from '../_shared/staff.ts';

/** Upper limits in paise; the admin form uses the same ones. */
export const FEE_LIMITS = {
  delivery_fee_paise: 20_000, // ₹200
  free_above_paise: 500_000, // ₹5,000
  handling_fee_paise: 10_000, // ₹100
  rain_fee_paise: 10_000, // ₹100
} as const;

const LABEL: Record<keyof typeof FEE_LIMITS, string> = {
  delivery_fee_paise: 'delivery fee', free_above_paise: 'free-delivery amount', handling_fee_paise: 'platform fee', rain_fee_paise: 'rain fee',
};

const paise = (k: keyof typeof FEE_LIMITS) => z.number({ required_error: `Enter the ${LABEL[k]}.`, invalid_type_error: `Enter the ${LABEL[k]}.` })
  .int(`Enter the ${LABEL[k]} in whole paise.`)
  .min(0, `The ${LABEL[k]} can’t be below ₹0.`)
  .max(FEE_LIMITS[k], `The ${LABEL[k]} can be at most ₹${(FEE_LIMITS[k] / 100).toLocaleString('en-IN')}.`);

const schema = z.object({
  delivery_fee_paise: paise('delivery_fee_paise'),
  free_above_paise: paise('free_above_paise'),
  handling_fee_paise: paise('handling_fee_paise'),
  rain_fee_paise: paise('rain_fee_paise'),
});

/**
 * Sets the fees on every bill (admins only). 0 turns a fee off; free_above 0 makes delivery free for every order.
 * Pricing reads app_settings on each quote, so the next cart refresh and checkout use the new values; placed orders keep theirs.
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.offers,
  run: async ({ admin, body }) => {
    const cols = 'delivery_fee_paise, free_above_paise, handling_fee_paise, rain_fee_paise';
    const { data, error } = await admin.from('app_settings').upsert({ id: true, ...body }).select(cols).single();
    if (error || !data) throw new HttpError(500, 'UPDATE_FAILED', 'We couldn’t save the fees. Try again.');
    return data as z.infer<typeof schema>;
  },
});
