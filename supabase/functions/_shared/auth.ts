import { HttpError } from './errors.ts';
import { adminClient } from './supabase.ts';

export type Role = 'user' | 'admin' | 'rider';
export interface AuthedUser {
  id: string; role: Role; token: string;
  /** Staff role from app_metadata.app_role (server-set). An admin without one is a legacy admin: super_admin. */
  staffRole?: string;
}

/**
 * The `aal` claim of a JWT: `aal1` (one factor) or `aal2` (second factor passed). Only call it on a token that Supabase Auth
 * has already verified; this reads the payload and checks no signature.
 */
export function aalFromToken(token: string): string | null {
  return claimFromToken(token, 'aal');
}

/** The auth session id (`session_id`) of a token that Supabase Auth has already verified. */
export function sessionFromToken(token: string): string | null {
  return claimFromToken(token, 'session_id');
}

function claimFromToken(token: string, key: string): string | null {
  try {
    const part = token.split('.')[1] ?? '';
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const v = JSON.parse(atob(b64))[key];
    return typeof v === 'string' ? v : null;
  } catch {
    return null;
  }
}

/** Verifies the bearer JWT with Supabase Auth. The role comes from app_metadata.role, which only the server can set. */
export async function verifyJwt(req: Request): Promise<AuthedUser> {
  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new HttpError(401, 'UNAUTHORIZED', 'Log in to continue.');
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'UNAUTHORIZED', 'Your session has expired. Log in again.');
  const role = data.user.app_metadata?.role;
  // Admin writes need the second factor, as the admin web app already does: a password-only (aal1) admin token must not work here.
  if (role === 'admin' && aalFromToken(token) !== 'aal2') throw new HttpError(403, 'MFA_REQUIRED', 'Sign in with your authenticator code to continue.');
  // The factor this session used must be an approved one (staff_factor_ok): enrolled with a super admin's setup code, not
  // by whoever held the password, and not merely present on the account next to the approved one.
  if (role === 'admin' && (await adminClient().rpc('staff_factor_ok', { p_user: data.user.id, p_session: sessionFromToken(token) })).data !== true) {
    throw new HttpError(403, 'MFA_NOT_APPROVED', 'Your authenticator setup hasn’t been approved. Ask a super admin.');
  }
  const appRole = data.user.app_metadata?.app_role;
  return {
    id: data.user.id, role: role === 'admin' || role === 'rider' ? role : 'user', token,
    ...(role === 'admin' ? { staffRole: typeof appRole === 'string' && appRole ? appRole : 'super_admin' } : {}),
  };
}

/**
 * For staff-enroll-confirm only: a staff member who has just passed their new authenticator (aal2) but whose factor is
 * not approved yet, so verifyJwt would refuse them. Returns their id and the session that the factor raised to aal2.
 */
export async function verifyEnrollingStaff(req: Request): Promise<{ id: string; session: string }> {
  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new HttpError(401, 'UNAUTHORIZED', 'Log in to continue.');
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'UNAUTHORIZED', 'Your session has expired. Log in again.');
  if (data.user.app_metadata?.role !== 'admin') throw new HttpError(403, 'FORBIDDEN', 'You don’t have access to do that.');
  const session = sessionFromToken(token);
  if (aalFromToken(token) !== 'aal2' || !session) throw new HttpError(403, 'MFA_REQUIRED', 'Enter the code from your authenticator app first.');
  return { id: data.user.id, session };
}
