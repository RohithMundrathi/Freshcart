import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage, type PersistOptions } from 'zustand/middleware';
import { useEffect, useState } from 'react';

/** Bump when a persisted shape changes, and add a `migrate` to the store that changed. */
const VERSION = 1;

/** Shared AsyncStorage config. Each store persists only its data (`partialize`), never its actions. */
export function persistOptions<S, P>(name: string, partialize: (state: S) => P): PersistOptions<S, P> {
  return {
    name: `freshkart.${name}`,
    version: VERSION,
    storage: createJSONStorage(() => AsyncStorage),
    partialize,
  };
}

interface Persisted { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } }

/** True once every given persisted store has loaded from AsyncStorage. */
export function useHydrated(stores: Persisted[]): boolean {
  const check = () => stores.every((s) => s.persist.hasHydrated());
  const [ready, setReady] = useState(check);
  useEffect(() => {
    if (check()) { setReady(true); return; }
    const unsubs = stores.map((s) => s.persist.onFinishHydration(() => check() && setReady(true)));
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ready;
}
