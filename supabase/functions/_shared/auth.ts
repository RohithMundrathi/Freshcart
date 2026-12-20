import { HttpError } from './errors.ts';
import { adminClient } from './supabase.ts';

export type Role = 'user' | 'admin' | 'rider';
export interface AuthedUser { id: string; role: Role; token: string }

/** Verifies the bearer JWT with Supabase Auth. The role comes from app_metadata.role, which only the server can set. */
export async function verifyJwt(req: Request): Promise<AuthedUser> {
  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new HttpError(401, 'UNAUTHORIZED', 'Log in to continue.');
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'UNAUTHORIZED', 'Your session has expired. Log in again.');
  const role = data.user.app_metadata?.role;
  return { id: data.user.id, role: role === 'admin' || role === 'rider' ? role : 'user', token };
}
