import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { secureSession } from '../services/secureSession';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/**
 * Supabase client. `null` when the env vars are missing: the app then keeps using the mocks in `client.ts`.
 * Pass the `Database` type from `./database.types` as the generic once `npm run gen:types` has produced it.
 */
export const supabase = url && anonKey
  ? createClient(url, anonKey, {
    auth: {
      // Keychain / Keystore, not plain app storage (the web preview falls back to AsyncStorage).
      storage: secureSession ?? AsyncStorage,
      storageKey: 'freshkart.session',
      persistSession: true,
      autoRefreshToken: true,
      // No URL redirects in a native app: sign-in is a phone OTP (delivered on WhatsApp).
      detectSessionInUrl: false,
    },
  })
  : null;

// Sessions used to live in plain AsyncStorage: drop the old copy (people sign in once more).
if (secureSession) AsyncStorage.removeItem('freshkart.session').catch(() => undefined);

// Tokens only refresh while the app is in the foreground; pause the timer in the background.
if (supabase) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
