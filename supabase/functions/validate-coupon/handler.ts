import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { rateLimit } from '../_shared/rate.ts';
import { loadQuote } from '../_shared/loaders.ts';

/** Checks a coupon against the signed-in person's own cart: code, dates, minimum spend, max uses, per-user limit. */
export const handler = handle({
  schema: z.object({ code: z.string({ required_error: 'Enter a coupon code.' }).trim().min(1, 'Enter a coupon code.').max(32, 'That coupon code is too long.') }),
  run: async ({ admin, user, body, deps }) => {
    await rateLimit(admin, `coupon:${user.id}`, 20, 60); // stops code guessing
    const { quote } = await loadQuote(admin, user.id, body.code, deps.now());
    if (quote.coupon_error) throw new HttpError(400, quote.coupon_error.code, quote.coupon_error.message);
    return { ...quote.coupon, subtotal_paise: quote.subtotal_paise };
  },
});
