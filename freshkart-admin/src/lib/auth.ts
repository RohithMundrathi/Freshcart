import { redirect } from 'next/navigation';
import { roleFromClaims } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/server';

/**
 * Server-side gate for layouts and pages: a verified JWT, a staff role, and aal2 (two-step done).
 * The middleware does the same on every request; this is the second check, so hidden UI is never the only guard.
 */
export async function requireStaff() {
  const { data } = await (await createClient()).auth.getClaims();
  const claims = data?.claims as Record<string, any> | undefined;
  if (!claims) redirect('/login');
  const role = roleFromClaims(claims);
  if (!role) redirect('/staff-only');
  if (claims.aal !== 'aal2') redirect('/login');
  return { role, email: (claims.email as string | undefined) ?? 'Staff' };
}
