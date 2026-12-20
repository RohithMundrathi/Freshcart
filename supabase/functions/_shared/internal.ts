import { HttpError } from './errors.ts';
import { safeEqual } from './razorpay.ts';

/** For functions the database (or cron) calls: the shared secret must arrive in `x-internal-secret`. Fails closed if unset. */
export function requireInternalSecret(req: Request) {
  const secret = Deno.env.get('INTERNAL_WEBHOOK_SECRET') ?? '';
  if (!secret || !safeEqual(req.headers.get('x-internal-secret') ?? '', secret)) throw new HttpError(401, 'UNAUTHORIZED', 'Not allowed.');
}
