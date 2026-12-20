import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/redirect';
import { createClient } from '@/lib/supabase/server';

/** Magic-link landing: swap the code for a session, then continue at the login page, which asks for the two-step code. */
export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl;
  const code = searchParams.get('code');
  const next = safeNext(searchParams.get('next'));
  if (code) {
    const { error } = await (await createClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(next)}`);
  }
  return NextResponse.redirect(`${origin}/login?error=link`);
}
