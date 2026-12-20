import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/browser';
import { roleFromClaims } from '@/lib/rbac';

/** The signed-in admin is the only person the browser can see: the role is a JWT claim and users cannot be listed. */
export const useSelf = () =>
  useQuery({
    queryKey: ['team', 'self'],
    queryFn: async () => {
      const auth = createClient().auth;
      const [claims, user, factors] = await Promise.all([auth.getClaims(), auth.getUser(), auth.mfa.listFactors()]);
      if (user.error || !user.data.user) throw user.error ?? new Error('Not signed in');
      if (factors.error) throw factors.error;
      return {
        email: user.data.user.email ?? '–',
        role: roleFromClaims(claims.data?.claims as Record<string, any> | undefined),
        lastSignIn: user.data.user.last_sign_in_at ?? null,
        twoStep: factors.data.totp.length > 0,
      };
    },
  });
