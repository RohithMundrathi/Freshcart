import { z } from '../_shared/deps.ts';
import { handle } from '../_shared/http.ts';
import { loadSlotDays } from '../_shared/loaders.ts';

/** The next 5 days of delivery slots with an `available` flag (and why not: passed, full or closed) and the first available one. */
export const handler = handle({
  schema: z.object({}),
  run: async ({ admin, deps }) => {
    const { shop_open, days, first_available } = await loadSlotDays(admin, deps.now());
    return { shop_open, days, first_available };
  },
});
