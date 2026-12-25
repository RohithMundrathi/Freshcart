'use client';
import { Center } from '@astryxdesign/core/Center';
import { Spinner } from '@astryxdesign/core/Spinner';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { safeNext } from '@/lib/redirect';
import { createClient } from '@/lib/supabase/browser';

/** Magic-link landing: swap the code for a session in the browser, then the login page asks for the two-step code. */
function Exchange() {
  const router = useRouter();
  const params = useSearchParams();
  useEffect(() => {
    const code = params.get('code');
    const next = safeNext(params.get('next'));
    (async () => {
      const ok = code && !(await createClient().auth.exchangeCodeForSession(code)).error;
      router.replace(ok ? `/login/?next=${encodeURIComponent(next)}` : '/login/?error=link');
    })();
  }, [params, router]);
  return <Center height="100dvh"><Spinner label="Signing you in" /></Center>;
}

export default function AuthCallback() {
  return <Suspense><Exchange /></Suspense>;
}
