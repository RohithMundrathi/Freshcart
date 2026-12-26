import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// SecureStore keeps each value in the Keychain / Keystore but is only dependable for small ones, and a Supabase session
// (access + refresh token + user) is bigger. So a value is split into pieces under CHUNK characters.
const CHUNK = 1800;
const key = (name: string, i: number) => `${name.replace(/[^\w.-]/g, '_')}.${i}`;

async function readAll(name: string): Promise<string | null> {
  const count = Number(await SecureStore.getItemAsync(key(name, 0)));
  if (!Number.isInteger(count) || count < 1) return null;
  const parts = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(key(name, i + 1))));
  return parts.some((p) => p == null) ? null : parts.join('');
}

async function removeAll(name: string) {
  const count = Number(await SecureStore.getItemAsync(key(name, 0)));
  if (Number.isInteger(count)) await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.deleteItemAsync(key(name, i + 1))));
  await SecureStore.deleteItemAsync(key(name, 0));
}

/**
 * Auth storage for supabase-js backed by the OS secure store, so the refresh token is not readable from app storage or a backup.
 * shortcut: SecureStore has no web build, so the web preview keeps the session in localStorage (it is not a shipped target).
 */
export const secureSession = Platform.OS === 'web' ? undefined : {
  getItem: readAll,
  setItem: async (name: string, value: string) => {
    await removeAll(name);
    const parts = value.match(new RegExp(`.{1,${CHUNK}}`, 'gs')) ?? [''];
    await Promise.all(parts.map((p, i) => SecureStore.setItemAsync(key(name, i + 1), p)));
    await SecureStore.setItemAsync(key(name, 0), String(parts.length));
  },
  removeItem: removeAll,
};
