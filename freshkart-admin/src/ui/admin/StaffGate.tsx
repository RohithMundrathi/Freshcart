'use client';
import { HStack } from '@astryxdesign/core/HStack';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/VStack';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { roleFromClaims, type Role } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/browser';
import { RoleProvider } from './RoleProvider';
import { Shell } from './Shell';

/**
 * The static build has no server to check sessions, so the admin screens check in the browser: a verified JWT, a staff
 * role, and aal2 (two-step done), with the same redirects the middleware used to make. This only decides which screen
 * shows; every read and write is still checked by Postgres RLS and the Edge Functions against the staff member's token.
 */
export function StaffGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [staff, setStaff] = useState<{ role: Role; email: string } | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const check = async () => {
      const { data } = await supabase.auth.getClaims();
      const claims = data?.claims as Record<string, any> | undefined;
      const toLogin = () => router.replace(`/login/?next=${encodeURIComponent(pathname)}`);
      if (!claims) return toLogin();
      const role = roleFromClaims(claims);
      if (!role) return router.replace('/staff-only/');
      if (claims.aal !== 'aal2') return toLogin();
      // A new authenticator whose setup code isn't in yet gives no access on the server: finish setup on the login page.
      const meta = claims.app_metadata as Record<string, any> | undefined;
      if (meta?.mfa_enroll_until && Date.parse(meta.mfa_enroll_until) > Date.now() && !meta.mfa_factor_id) return toLogin();
      setStaff({ role, email: (claims.email as string | undefined) ?? 'Staff' });
    };
    check();
    // Signed out in another tab, or the session ended: back to the login page.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') router.replace('/login/'); });
    return () => sub.subscription.unsubscribe();
  }, [router, pathname]);

  // Page-shaped placeholder while the session is checked, so a reload doesn't flash a blank spinner screen.
  if (!staff) return (
    <VStack gap={3} padding={3} height="100dvh" aria-busy="true" aria-label="Checking your access">
      <Skeleton height={40} width={240} />
      <HStack gap={2}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={104} index={i} />)}</HStack>
      <VStack gap={1.5}>{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={48} index={i} />)}</VStack>
    </VStack>
  );
  return <RoleProvider role={staff.role}><Shell email={staff.email} role={staff.role}>{children}</Shell></RoleProvider>;
}
