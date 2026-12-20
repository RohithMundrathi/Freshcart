import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistOptions } from './persist';
import { useUIStore } from './ui';

interface WishlistState {
  ids: string[];
  toggle: (id: string) => void;
  remove: (id: string) => void;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: ['carrot', 'apple', 'broccoli', 'lemon'],
      toggle: (id) => {
        const had = get().ids.includes(id);
        set((s) => ({ ids: had ? s.ids.filter((x) => x !== id) : [id, ...s.ids] }));
        useUIStore.getState().showToast({ type: had ? 'info' : 'success', message: had ? 'Removed from wishlist' : 'Saved to wishlist' });
      },
      remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
    }),
    persistOptions('wishlist', (s: WishlistState) => ({ ids: s.ids })),
  ),
);

export const useIsWished = (id: string) => useWishlistStore((s) => s.ids.includes(id));
