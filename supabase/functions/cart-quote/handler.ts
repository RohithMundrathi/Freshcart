import { z } from '../_shared/deps.ts';
import { handle } from '../_shared/http.ts';
import { loadQuote } from '../_shared/loaders.ts';

/** Prices the signed-in person's cart (cart_items) with the current fees, service mode and an optional coupon. A bad coupon comes back as `coupon_error`, not an HTTP error, so the cart can show it next to the field. */
export const handler = handle({
  schema: z.object({ coupon_code: z.string().trim().max(32, 'That coupon code is too long.').nullish() }),
  run: async ({ admin, user, body, deps }) => (await loadQuote(admin, user.id, body.coupon_code, deps.now())).quote,
});
