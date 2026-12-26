import { create } from 'zustand';
import { SEED_ORDERS } from '../data/catalog';
import { supabase } from '../api/supabase';
import type { Order } from '../models/types';

interface OrdersState {
  list: Order[];
  /** The list has come from the server at least once (always true in mock mode), so an empty list really means no orders. */
  loaded: boolean;
  get: (id: string) => Order | undefined;
  add: (order: Order) => void;
  /** Replaces the list with what the server has (live mode). */
  setList: (list: Order[]) => void;
  advance: (id: string) => void;
  cancel: (id: string) => void;
}

export const useOrdersStore = create<OrdersState>((set, get) => ({
  list: supabase ? [] : SEED_ORDERS,
  loaded: !supabase,
  get: (id) => get().list.find((o) => o.id === id),
  add: (order) => set((s) => ({ list: [order, ...s.list.filter((o) => o.id !== order.id)] })),
  setList: (list) => set({ list, loaded: true }),
  advance: (id) => set((s) => ({
    list: s.list.map((o) => (o.id === id && o.status >= 0 && o.status < 4 ? { ...o, status: o.status + 1 } : o)),
  })),
  cancel: (id) => set((s) => ({
    list: s.list.map((o) => (o.id === id ? { ...o, status: -1, cancelReason: 'Cancelled by you · Refund initiated' } : o)),
  })),
}));
