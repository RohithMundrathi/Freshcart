import { HttpError } from './errors.ts';
import { safeEqual } from './razorpay.ts';

// The value in supabase/.env.example and seed.sql: public, so it must never guard a hosted project.
const LOCAL_DEFAULT = 'local-dev-internal-secret';

/** For functions the database (or cron) calls: the shared secret must arrive in `x-internal-secret`. Fails closed if unset, or if a hosted project still uses the public local default. */
export function requireInternalSecret(req: Request) {
  const secret = Deno.env.get('INTERNAL_WEBHOOK_SECRET') ?? '';
  const hosted = (Deno.env.get('SUPABASE_URL') ?? '').startsWith('https://');
  if (!secret || (hosted && secret === LOCAL_DEFAULT) || !safeEqual(req.headers.get('x-internal-secret') ?? '', secret)) throw new HttpError(401, 'UNAUTHORIZED', 'Not allowed.');
}
