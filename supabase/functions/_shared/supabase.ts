import { createClient, type SupabaseClient } from './deps.ts';

/** Untyped until the generated database types are wired into the functions. */
export type Db = SupabaseClient;

const env = (k: string) => Deno.env.get(k) ?? '';
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

let admin: Db | undefined;
/** Service-role client: bypasses RLS, so every query that touches a user's data must filter by that user. */
export const adminClient = (): Db => (admin ??= createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), opts));

/** Client that acts as the caller (RLS applies). */
export const userClient = (token: string): Db =>
  createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { ...opts, global: { headers: { Authorization: `Bearer ${token}` } } });
