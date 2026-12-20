import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database.types';
import { safeNext } from '@/lib/redirect';
import { roleFromClaims } from '@/lib/rbac';

const PUBLIC = ['/login', '/auth/callback'];

/**
 * Refreshes the session cookie, then decides where the request may go:
 * signed out -> /login?next=..., signed in but not staff -> /staff-only, staff before two-step (aal2) -> /login only.
 */
export async function updateSession(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (all) => {
        all.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        all.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, any> | undefined;
  const { pathname, search } = req.nextUrl;
  const isPublic = PUBLIC.some((p) => pathname.startsWith(p));

  // Redirects must carry the refreshed session cookies too.
  const go = (to: string) => {
    const out = NextResponse.redirect(new URL(to, req.url));
    res.cookies.getAll().forEach((c) => out.cookies.set(c));
    return out;
  };
  const toLogin = () => go(pathname === '/' ? '/login' : `/login?next=${encodeURIComponent(pathname + search)}`);

  if (!claims) return isPublic ? res : toLogin();
  if (!roleFromClaims(claims)) return pathname === '/staff-only' ? res : go('/staff-only');
  if (claims.aal !== 'aal2') return isPublic ? res : toLogin();
  if (pathname.startsWith('/login') || pathname === '/staff-only') return go(safeNext(req.nextUrl.searchParams.get('next')));
  return res;
}
