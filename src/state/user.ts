import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '../api/supabase';
import { ADDRESSES, USER } from '../data/catalog';
import type { Address, UserProfile } from '../models/types';
import { useCartStore } from './cart';
import { useWishlistStore } from './wishlist';
import { persistOptions } from './persist';

const live = !!supabase;

interface UserState {
  loggedIn: boolean;
  onboarded: boolean;
  profile: UserProfile;
  addresses: Address[];
  addressId: string;
  login: (profile?: Partial<UserProfile>) => void;
  logout: () => void;
  update: (patch: Partial<UserProfile>) => void;
  selectAddress: (id: string) => void;
  addAddress: (address: Address) => void;
  /** Drops a saved address; if it was the selected one, the first remaining address is selected. */
  removeAddress: (id: string) => void;
  /** Replaces a saved address (same id) after an edit; the selection stays as it was. */
  updateAddress: (address: Address) => void;
  /** Replaces the saved addresses with the server's list, keeping the selection if it still exists. */
  setAddresses: (addresses: Address[]) => void;
  finishOnboarding: () => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      // Mock mode starts as the signed-in demo user; live mode starts as a stranger and fills in from the account (useAuthSync).
      loggedIn: !live,
      onboarded: !live,
      profile: live ? { name: '', phone: '', email: '', memberSince: '' } : { ...USER },
      addresses: live ? [] : ADDRESSES,
      addressId: live ? '' : 'home',
      login: (profile) => set((s) => ({ loggedIn: true, profile: { ...s.profile, ...profile } })),
      logout: () => {
        set({ loggedIn: false });
        if (!live) return; // the demo account keeps its sample data
        // A real account's name, phone, addresses, cart and coupon must not stay on the device for the next person.
        set({ profile: { name: '', phone: '', email: '', memberSince: '' }, addresses: [], addressId: '' });
        useCartStore.setState({ items: {}, saved: [], savedQty: {}, coupon: null, payMethod: 'upi', useWallet: true });
        useWishlistStore.setState({ ids: [] });
      },
      update: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
      selectAddress: (addressId) => set({ addressId }),
      addAddress: (address) => set((s) => ({ addresses: [...s.addresses, address], addressId: address.id })),
      removeAddress: (id) => set((s) => {
        const addresses = s.addresses.filter((a) => a.id !== id);
        return { addresses, addressId: s.addressId === id ? (addresses[0]?.id ?? '') : s.addressId };
      }),
      updateAddress: (address) => set((s) => ({ addresses: s.addresses.map((a) => (a.id === address.id ? address : a)) })),
      setAddresses: (addresses) => set((s) => ({ addresses, addressId: addresses.some((a) => a.id === s.addressId) ? s.addressId : (addresses[0]?.id ?? '') })),
      finishOnboarding: () => set({ onboarded: true }),
    }),
    persistOptions('user', (s: UserState) => ({
      loggedIn: s.loggedIn, onboarded: s.onboarded, profile: s.profile, addresses: s.addresses, addressId: s.addressId,
    })),
  ),
);

export const useCurrentAddress = () => useUserStore((s) => s.addresses.find((a) => a.id === s.addressId));
