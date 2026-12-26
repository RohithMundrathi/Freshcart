import { z } from '../_shared/deps.ts';
import { handle } from '../_shared/http.ts';
import { setServiceMode } from '../_shared/service.ts';
import { STAFF } from '../_shared/staff.ts';

const schema = z.object({
  mode: z.enum(['normal', 'rain', 'closed'], { errorMap: () => ({ message: 'Choose normal, rain or closed.' }) }),
  message: z.string().trim().max(200, 'Keep the message under 200 characters.').nullish(),
  /** The weather-check suggestion this answers: rain confirms it, any other mode dismisses it. */
  suggestion_id: z.string().uuid('That suggestion isn’t valid.').nullish(),
});

/**
 * Admin only. Sets the service mode (normal, rain, closed) with an optional message. Switching to rain sends an
 * "offer"-style notification to active customers in the rain area; switching away from rain removes those notifications.
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.offers,
  run: async ({ admin, user, body, deps }) => {
    const out = await setServiceMode(admin, { mode: body.mode, message: body.message, now: deps.now(), source: 'admin' });
    if (body.suggestion_id) {
      await admin.from('rain_suggestions')
        .update({ status: body.mode === 'rain' ? 'confirmed' : 'dismissed', resolved_by: user.id, resolved_at: deps.now().toISOString() })
        .eq('id', body.suggestion_id).eq('status', 'pending');
    }
    return out;
  },
});
