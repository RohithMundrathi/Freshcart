import { z } from '../_shared/deps.ts';
import { handle } from '../_shared/http.ts';
import { loadSlotDays } from '../_shared/loaders.ts';
import { instantOption } from '../_shared/slots.ts';

/**
 * The next 5 days of delivery slots with an `available` flag (and why not: passed, full or closed) and the first available
 * one, plus `instant` (id 'instant', label, minutes) when the admin has instant delivery on and the shop is open, else null.
 */
export const handler = handle({
  schema: z.object({}),
  run: async ({ admin, deps }) => {
    const now = deps.now();
    const { shop_open, days, first_available, status } = await loadSlotDays(admin, now);
    return { shop_open, days, first_available, instant: instantOption(status, now) };
  },
});
