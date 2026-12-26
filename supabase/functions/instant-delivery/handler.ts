import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { STAFF } from '../_shared/staff.ts';

const minutes = (what: string) =>
  z.number({ required_error: `Enter the ${what} minutes.`, invalid_type_error: `Enter the ${what} minutes.` })
    .int(`Enter the ${what} minutes as a whole number.`).min(1, 'Use at least 1 minute.').max(120, 'Use 120 minutes or less.');

const schema = z.object({
  enabled: z.boolean({ required_error: 'Say whether instant delivery is on.', invalid_type_error: 'Say whether instant delivery is on.' }),
  min_minutes: minutes('minimum'),
  max_minutes: minutes('maximum'),
}).refine((b) => b.min_minutes <= b.max_minutes, { message: 'The minimum can’t be above the maximum.' });

/**
 * Admin only. Turns instant delivery on or off and sets its promised window (1 ≤ min ≤ max ≤ 120 minutes). Customers see
 * it at once through the service_status Realtime feed: the Home ETA, the checkout option and the promise on new orders.
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.offers,
  run: async ({ admin, body, deps }) => {
    const next = { instant_enabled: body.enabled, instant_min_minutes: body.min_minutes, instant_max_minutes: body.max_minutes };
    const { error } = await admin.from('service_status').update({ ...next, updated_at: deps.now().toISOString() }).eq('id', true);
    if (error) throw new HttpError(500, 'UPDATE_FAILED', 'We couldn’t save instant delivery. Try again.');
    return { enabled: body.enabled, min_minutes: body.min_minutes, max_minutes: body.max_minutes };
  },
});
