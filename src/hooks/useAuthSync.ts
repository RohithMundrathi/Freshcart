import { useEffect, useRef } from 'react';
import { useRootNavigationState, useRouter } from 'expo-router';
import { api } from '../api/client';
import { supabase } from '../api/supabase';
import { ROUTES } from '../navigation/routes';
import { stopTracking } from '../services/riderTracking';
import { clearDestinationCache } from './useDestination';
import { releasePushRegistration } from './usePushRegistration';
import { useUserStore } from '../state';

/**
 * Keeps the user store in step with the Supabase session. Splash reads the store to pick Login or Home;
 * a sign-out later (Log out, or a refresh token that no longer works) sends the person back to Login.
 * Signing in is routed to Home by the Login screen itself. Mount once in the root layout. No-op in mock mode.
 */
export function useAuthSync() {
  const router = useRouter();
  const navReady = useRef(false);
  navReady.current = !!useRootNavigationState()?.key;

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const { login, logout } = useUserStore.getState();
      if (session) {
        // Deferred: Auth callbacks must not await other Supabase calls directly.
        setTimeout(() => {
          api.auth.profile(session.user).then(login).catch(() => undefined);
          // The account's own addresses replace whatever this device had (demo data or another account's).
          api.addresses.list().then(useUserStore.getState().setAddresses).catch(() => undefined);
          // Onboarding is once per account: either side having seen it counts.
          api.auth.onboarded().then((seen) => {
            if (seen) useUserStore.getState().finishOnboarding();
            else if (seen === false && useUserStore.getState().onboarded) api.auth.setOnboarded().catch(() => undefined);
          }).catch(() => undefined);
        }, 0);
        return;
      }
      logout();
      stopTracking().catch(() => undefined);
      // Device data of the account that left: its push registration and its delivery coordinates.
      releasePushRegistration();
      clearDestinationCache().catch(() => undefined);
      if (event === 'SIGNED_OUT' && navReady.current) router.replace(ROUTES.login);
    });
    return () => data.subscription.unsubscribe();
  }, [router]);
}
