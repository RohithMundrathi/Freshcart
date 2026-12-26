import { z } from '../_shared/deps.ts';
import { HttpError } from '../_shared/errors.ts';
import { handle } from '../_shared/http.ts';
import { STAFF } from '../_shared/staff.ts';

const time = (what: string) =>
  z.string({ required_error: `Enter the ${what} time.`, invalid_type_error: `Enter the ${what} time.` })
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, `Enter the ${what} time as HH:MM, for example 06:30.`);

const schema = z.object({
  opens_at: time('opening'),
  last_order_at: time('last same-day order'),
  closes_at: time('closing'),
})
  // HH:MM strings compare correctly as text. Hours stay within one day: no overnight opening.
  .refine((b) => b.opens_at < b.last_order_at, { message: 'The last same-day order must be after opening.', path: ['last_order_at'] })
  .refine((b) => b.last_order_at <= b.closes_at, { message: 'The last same-day order can’t be after closing.', path: ['last_order_at'] });

/**
 * Admin only. Sets opening, last same-day order and closing times (Asia/Kolkata, same day). Slots and checkout read them on
 * every request; the cron that opens and closes the store acts the next time the clock crosses opens_at or closes_at.
 */
export const handler = handle({
  schema,
  roles: ['admin'],
  staff: STAFF.offers,
  run: async ({ admin, body, deps }) => {
    const { error } = await admin.from('service_status').update({ ...body, updated_at: deps.now().toISOString() }).eq('id', true);
    if (error) throw new HttpError(500, 'UPDATE_FAILED', 'We couldn’t save the store hours. Try again.');
    return body;
  },
});
