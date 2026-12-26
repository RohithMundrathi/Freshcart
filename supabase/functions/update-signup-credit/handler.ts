import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { STAFF } from '../_shared/staff.ts';

export const MAX_SIGNUP_CREDIT_PAISE = 100_000; // ₹1,000; the column's check constraint uses the same limit

const schema = z.object({
  signup_credit_paise: z.number({ required_error: 'Enter the signup credit in rupees.', invalid_type_error: 'Enter the signup credit in rupees.' })
    .int('Enter the signup credit in whole paise.')
    .min(0, 'The signup credit can’t be below ₹0.')
    .max(MAX_SIGNUP_CREDIT_PAISE, 'The signup credit can be at most ₹1,000.'),
});

/**
 * Sets the wallet credit every new customer gets once at signup (admins only); 0 turns it off. Applies to accounts
 * created after the change: the `handle_new_user` trigger reads it at signup, existing customers are not credited.
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.offers,
  run: async ({ admin, body }) => {
    // Upsert: app_settings is one row (id = true); this also works on a database where it was never seeded.
    const { data, error } = await admin.from('app_settings').upsert({ id: true, signup_credit_paise: body.signup_credit_paise }).select('signup_credit_paise').single();
    if (error || !data) throw new HttpError(500, 'UPDATE_FAILED', 'We couldn’t save the signup credit. Try again.');
    return { signup_credit_paise: data.signup_credit_paise as number };
  },
});
